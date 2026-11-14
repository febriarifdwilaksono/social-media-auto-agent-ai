// Isi otak tiap agen. Setiap agen menerima konteks proyek dan mengembalikan objek hasil (disimpan sebagai versi).
import { completeJSON, complete } from "./ai.js";
import { all, log } from "./db.js";
import { editVideo, finalToRaw, baseSegments, buildVoSource, autoAudioInFolder } from "./editor.js";
import { makeAiVideo } from "./aivideo.js";
import { classicPresets, PRESETS, SUB_STYLES, KINETIC, GRADES, CAMERAS, MOTIONS, FONTS, ICON_LIST } from "./styles.js";
import fsR from "node:fs";
import pathR from "node:path";
import { runDir as runDirR } from "./exporter.js";
import { planPosts } from "./publisher.js";
import { run } from "./db.js";
import { latestLesson } from "./insights.js";
import { contextFor, coreFor } from "./sources.js";
import { memoryBlock } from "./memory.js";
const libraryBlock = (p, q, budget) => { const c = contextFor(p.id, q, budget); return c ? "\n" + c + "\n" : ""; };

// ---------- konteks bersama ----------
function projectBrief(p, cfg) {
  return [
    coreFor(p.id),
    memoryBlock(p.id, cfg.stage_now || null),
    `NAMA PROYEK: ${p.name}`,
    `NICHE: ${p.niche || "-"}`,
    `TARGET PENONTON: ${p.audience || "-"}`,
    `PERSONA / GAYA BICARA: ${p.persona || "-"}`,
    `BAHASA: ${cfg.language}`,
    p.instructions ? `INSTRUKSI KHUSUS DARI PEMILIK:\n${p.instructions}` : "",
    cfg.banned_words ? `KATA YANG DILARANG: ${cfg.banned_words}` : "",
  ].filter(Boolean).join("\n");
}

// Mode "AI dilatih": suntikkan contoh hasil yang sudah DISETUJUI di proyek ini (few-shot) + sumber/pedoman.
function trainingBlock(p, cfg, stage) {
  if (cfg.training !== "trained") return "";
  const ex = all(
    `SELECT o.content FROM outputs o JOIN runs r ON r.id=o.run_id
     WHERE r.project_id=? AND o.stage=? AND o.status='approved' ORDER BY o.id DESC LIMIT 3`, p.id, stage);
  const parts = [];
  if (p.sources) parts.push(`PEDOMAN & SUMBER MILIK PEMILIK (wajib diikuti):\n${p.sources.slice(0, 12000)}`);
  if (ex.length) parts.push(`CONTOH HASIL YANG SUDAH DISETUJUI PEMILIK (tiru gaya & kualitasnya, jangan menyalin isinya):\n` + ex.map((e, i) => `#${i + 1} ${e.content.slice(0, 2500)}`).join("\n"));
  return parts.join("\n\n");
}

function regenBlock(ctx) {
  if (!ctx.previous) return "";
  return `\n\nINI GENERATE ULANG. Versi sebelumnya:\n${JSON.stringify(ctx.previous).slice(0, 4000)}\n` +
    (ctx.feedback ? `Kekurangan yang ditandai pemilik (perbaiki HANYA ini, pertahankan yang sudah bagus):\n${ctx.feedback}` : "Buat sudut pandang yang benar-benar baru.");
}

const FILLER = [
  /\b(di era digital (ini|saat ini)|di zaman sekarang ini|tidak dapat dipungkiri|perlu diingat bahwa|pada dasarnya|dalam dunia yang serba cepat)\b,?\s*/gi,
  /\b(mari kita|yuk kita) (bahas|simak|selami)[^.!?]*[.!?]\s*/gi,
  /\b(semoga bermanfaat|jangan lupa like,? (share|komen)[^.!?]*)[.!?]?\s*/gi,
  /\b(in today's (fast-paced )?world|let's dive in|it's important to note that)\b,?\s*/gi,
];
export function cleanFiller(s) {
  let t = String(s || "");
  for (const re of FILLER) t = t.replace(re, "");
  return t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "").replace(/\s{2,}/g, " ").trim();
}
const countWords = (s) => String(s || "").trim().split(/\s+/).filter(Boolean).length;

// ---------- Agen 1 · Riset ----------
async function riset(ctx) {
  const { project: p, cfg } = ctx;
  const system = `Kamu adalah Agen Riset konten video pendek (TikTok/Reels/Shorts) kelas dunia.
Tugasmu: (1) Penyedot Tren — rangkum pola konten FYP & pesaing dari SUMBER yang diberikan (kalau tidak ada sumber, pakai pengetahuanmu dan tandai "asumsi"),
(2) Content Gap & Angle Strategist — cari celah yang belum dibahas pesaing & sudut pandang unik,
(3) Deep Hook Matrix — bagian PALING PENTING: hook 3 detik pertama (maks 12 kata), uji dengan berbagai pemicu psikologis
(curiosity gap, pain point, kontrarian, cerita personal, angka spesifik, pattern interrupt), beri skor retensi 1-10 yang jujur.
Jangan mengarang data/statistik. Tanpa emoji.`;
  const user = `${projectBrief(p, cfg)}
${p.sources && cfg.training !== "trained" ? `\nSUMBER / TREN / PESAING YANG DITEMPEL PEMILIK:\n${p.sources.slice(0, 12000)}` : ""}
${trainingBlock(p, cfg, "riset")}
${libraryBlock(p, [ctx.run.topic, p.niche, p.audience].join(" "), 14000)}
${(() => { const l = latestLesson(p.id); return l ? `
PELAJARAN DARI DATA PERFORMA AKUN (Agen Analis) — prioritaskan pola yang terbukti:
${l}` : ""; })()}
${ctx.run.topic ? `\nTOPIK YANG DIMINTA PEMILIK: ${ctx.run.topic}` : ""}
${regenBlock(ctx)}

Balas JSON dengan bentuk:
{"tren":["pola konten yang sedang jalan (3-5)"],
 "pesaing":["apa yang dilakukan pesaing & kelemahannya (2-4)"],
 "ideas":[{"judul":"...","angle":"sudut pandang unik","gap":"celah yang diisi","emosi":"emosi utama",
   "hooks":[{"teks":"hook maks 12 kata","pemicu":"curiosity gap|pain point|kontrarian|cerita|angka|pattern interrupt","alasan":"kenapa bikin berhenti scroll","skor":8}]}],
 "pilihan":0, "alasan_pilihan":"..."}
Buat 4 ide, tiap ide 3 hook dengan pemicu berbeda. "pilihan" = indeks ide terkuat.`;
  const out = await completeJSON({ system, user, projectConfig: cfg });
  out.ideas = (out.ideas || []).map((i) => ({ ...i, hooks: (i.hooks || []).sort((a, b) => (b.skor || 0) - (a.skor || 0)) }));
  if (!out.ideas.length) throw new Error("Agen Riset tidak menghasilkan ide");
  out.pilihan = Math.min(Math.max(0, Number(out.pilihan) || 0), out.ideas.length - 1);
  // Deep Hook Matrix: langkah terpisah yang fokus HANYA ke hook ide terpilih (bagian terpenting)
  const idea = out.ideas[out.pilihan];
  const hm = await completeJSON({
    projectConfig: cfg,
    system: `Kamu spesialis hook video pendek. Satu-satunya tugasmu: 3 detik pertama yang membuat orang berhenti scroll.
Hook maks 12 kata, bahasa lisan, spesifik, tanpa emoji, tanpa clickbait bohong. Beri skor retensi 1-10 yang jujur (jarang 10).`,
    user: `${projectBrief(p, cfg)}\n\nIDE: ${idea.judul}\nANGLE: ${idea.angle}\nEMOSI: ${idea.emosi}\n` +
      `${ctx.feedback ? `Catatan pemilik: ${ctx.feedback}\n` : ""}` +
      `Buat 6 hook, masing-masing dengan pemicu BERBEDA: curiosity gap, pain point, kontrarian, cerita personal, angka spesifik, pattern interrupt.\n` +
      `Balas JSON: {"hooks":[{"teks":"...","pemicu":"...","alasan":"kenapa bikin berhenti scroll","skor":7}]}`,
  });
  const merged = [...(hm.hooks || []), ...(idea.hooks || [])].filter((h) => h?.teks).map((h) => ({ ...h, skor: Number(h.skor) || 0 }));
  idea.hooks = merged.sort((a, b) => b.skor - a.skor).slice(0, 6);
  if (!idea.hooks.length) throw new Error("Deep Hook Matrix gagal menghasilkan hook — Generate ulang atau pakai model lebih besar");
  return out;
}

// Aturan gaya "manusia banget" — dipakai Agen Naskah (anti bahasa AI)
export const HUMAN_STYLE = `GAYA BAHASA (WAJIB, ini yang membedakan naskah manusia dari AI):
- Tulis seperti orang ngomong ke temen deket sambil duduk, bukan presentasi. Pakai bahasa lisan sehari-hari sesuai persona (gue-lo kalau itu gayanya).
- Panjang kalimat harus bervariasi: ada yang 2-3 kata ("Gue diem."), ada yang agak panjang. Jangan semua kalimat seragam.
- Boleh kalimat tidak lengkap, boleh mulai dengan "Dan", "Tapi", "Terus". Boleh ngeralat diri ("eh, bukan, maksud gue...") sesekali.
- Pakai detail konkret dan spesifik (jam, tempat, benda, angka kecil, apa yang dilihat/didengar), bukan kata abstrak seperti "perjalanan", "momen berharga", "makna hidup".
- Tunjukkan perasaan lewat kejadian, jangan sebut nama emosinya ("tangan gue gemeteran" lebih baik dari "gue sangat sedih").
- DILARANG frasa khas AI: "Tahukah kamu", "Pernahkah kamu", "Di era", "Mari kita", "Yuk simak", "Bayangkan jika", "Percayalah", "Ingatlah", "Pada akhirnya", "Bukan hanya X, tapi juga Y", "Inilah", "Kunci utamanya", "Hal ini", "tentunya", "sangatlah", "merupakan", "sebuah", "tak hanya", "perlu diingat".
- DILARANG pola AI: tiga kata berderet yang berirama ("jujur, tulus, dan hangat"), kalimat motivasi umum, ceramah, kesimpulan yang menggurui, pertanyaan retoris berturut-turut, tanda pisah panjang (—).
- Penutup jangan "Semoga bermanfaat" atau "Jangan lupa like & share". Tutup dengan satu kalimat jujur yang nempel, atau pertanyaan personal ke penonton.
- Sebelum menjawab, baca ulang tiap kalimat: kalau kedengarannya seperti caption motivasi atau artikel, tulis ulang jadi omongan biasa.`;

// Aturan konten anak balita: lirik lagu orisinal, bukan obrolan
export const KIDS_STYLE = `ATURAN LIRIK BALITA (WAJIB):
- Bentuk LAGU: pembuka singkat → bait 1 → REFF → bait 2 → REFF diulang → penutup. Bagian "baris" pakai bagian: hook (pembuka), cerita (bait), pesan (reff), penutup.
- Kata sangat sederhana (1–3 suku kata), kalimat 3–6 kata, ritmis & berima, banyak pengulangan (reff diulang persis sama).
- SATU konsep saja per lagu, disebut berulang (mis. "merah" muncul minimal 6 kali).
- Ada ajakan gerak yang aman: tepuk tangan, tunjuk, goyang kepala, lompat kecil, peluk.
- Sudut pandang Kak Lala (pakai "aku" dan "kamu"/"kita"). DILARANG kata gaul/remaja: gue, lo, banget, kayak, bikin, ngeliat, seger, dll.
- Lirik ORISINAL — jangan meniru lagu anak yang sudah ada.
- Aman: tanpa kata menakutkan/negatif, tanpa ajakan membeli, klik, subscribe, atau komentar.
- Kolom "visual": adegan animasi 3D Kak Lala yang sesuai lirik, warna cerah, tanpa teks.`;

// ---------- Agen 2 · Content Writing ----------
async function naskah(ctx) {
  const { project: p, cfg } = ctx;
  const r = ctx.prev.riset || {};
  const idea = r.ideas?.[r.pilihan ?? 0] || { judul: ctx.run.topic || `topik bebas yang paling relevan untuk niche "${p.niche || p.name}"` };
  const maxWords = Math.round((cfg.duration_sec * cfg.words_per_min) / 60);
  const kids = cfg.made_for_kids || /balita|anak-anak|anak anak|lagu anak|toddler|preschool/i.test(`${p.niche} ${p.audience}`);
  const system = kids
    ? `Kamu penulis LIRIK LAGU ANAK BALITA (1–3 tahun) untuk video vertikal. Bahasa: ${cfg.language}.
${KIDS_STYLE}
Kamu juga Art Director: buat GUIDEBOOK EDITING yang spesifik untuk lagu ini (ceria, aman untuk anak).`
    : `Kamu Agen Content Writing untuk video vertikal. Kamu menulis naskah yang terdengar seperti manusia ngomong, bukan AI.
Aturan: hook di kalimat pertama, satu ide per kalimat, tanpa basa-basi, tanpa emoji.
${HUMAN_STYLE}
Kamu juga Art Director: buat GUIDEBOOK EDITING yang spesifik untuk naskah ini.`;
  const user = `${projectBrief(p, cfg)}
${trainingBlock(p, cfg, "naskah")}
${libraryBlock(p, [idea.judul, idea.angle, idea.gap, ctx.run.topic].join(" "), 12000)}

BRIEF DARI AGEN RISET:
Judul: ${idea.judul}
Angle: ${idea.angle || "-"}
Gap: ${idea.gap || "-"}
Emosi: ${idea.emosi || "-"}
Hook terbaik: ${idea.hooks?.[0]?.teks || "-"}

BATAS: durasi ${cfg.duration_sec} detik = MAKSIMAL ${maxWords} kata untuk seluruh "baris".
${regenBlock(ctx)}

ATURAN GRAFIS: popup_grafis & teks di layar TIDAK BOLEH menyalin kalimat yang sedang diucapkan (subtitle sudah menampilkannya) — tulisan dobel atas-bawah dengan kalimat sama itu jelek. Popup harus ringkasan/angka/inti dengan kata berbeda. Masukkan aturan ini juga ke "dilarang".

Balas JSON:
{"judul":"...","hook":"kalimat pembuka",
 "baris":[{"bagian":"hook|cerita|pesan|penutup","teks":"yang diucapkan","visual":"shot/b-roll/grafis saat kalimat ini","jeda":false}],
 "cta":"ajakan penutup yang natural", "teks_cover":"maks 5 kata untuk sampul, kata kunci yang bikin penasaran",
 "guidebook":{
   "mood":"...", "audio":"jenis backsound + volume per bagian (persen)", "sfx":"boleh/tidak & yang mana",
   "visual_broll":["..."], "filter_grading":"...", "font":{"jenis":"...","warna":"hex","ukuran":"..."},
   "subtitle":"gaya subtitle (kata per baris, highlight)", "motion_animasi":["..."], "transisi":"...",
   "popup_grafis":[{"detik_kira":0,"isi":"..."}], "safe_zone":"area aman teks (atas 15%, bawah 20%, kanan 15%)",
   "potong_raw":"jeda/kesalahan yang harus dipotong dari rekaman mentah",
   "boleh":["..."], "dilarang":["..."] }}`;
  let out = await completeJSON({ system, user, projectConfig: cfg });
  const gEng = cfg.engines?.guidebook;
  if (gEng && gEng !== "project" && gEng !== cfg.compute) {
    try {
      const gb = await completeJSON({
        projectConfig: cfg, engine: gEng,
        system: `Kamu Art Director & editor video vertikal. Buat GUIDEBOOK EDITING yang spesifik untuk naskah ini (bukan generik). Tanpa emoji.`,
        user: `${projectBrief(p, cfg)}\n\nNASKAH: ${out.judul || idea.judul}\nHook: ${out.hook}\n${(out.baris || []).map((b) => `[${b.bagian}] ${b.teks} (visual: ${b.visual || "-"})`).join("\n")}\n\nBalas JSON: {"guidebook":{"mood":"...","audio":"jenis backsound + volume per bagian (persen)","sfx":"...","visual_broll":["..."],"filter_grading":"...","font":{"jenis":"...","warna":"hex","ukuran":"..."},"subtitle":"gaya subtitle","motion_animasi":["..."],"transisi":"...","popup_grafis":[{"detik_kira":0,"isi":"..."}],"safe_zone":"...","potong_raw":"...","boleh":["..."],"dilarang":["..."]}}`,
      });
      if (gb.guidebook) { out.guidebook = gb.guidebook; out.guidebook_mesin = gEng; }
    } catch (e) { out.guidebook_mesin = `gagal (${e.message.slice(0, 80)}), pakai guidebook dari mesin naskah`; }
  }
  // Output Formatter (pembersih filler) + Duration Pacing Limiter
  const tidy = (o) => { o.baris = (o.baris || []).map((b) => ({ ...b, teks: cleanFiller(b.teks) })).filter((b) => b.teks); o.hook = cleanFiller(o.hook); return o; };
  out = tidy(out);
  let words = countWords(out.baris.map((b) => b.teks).join(" "));
  const tooLong = words > maxWords * 1.12, tooShort = words < maxWords * 0.65;
  if (tooLong || tooShort) {
    const short = await completeJSON({
      system, projectConfig: cfg,
      user: tooLong
        ? `Naskah ini ${words} kata, batasnya ${maxWords}. Padatkan TANPA mengubah hook & pesan inti. Kembalikan JSON dengan bentuk yang SAMA persis.\n${JSON.stringify(out)}`
        : `Naskah ini cuma ${words} kata, targetnya ${Math.round(maxWords * 0.85)}-${maxWords} kata. Kembangkan bagian cerita dengan detail konkret & emosi (bukan basa-basi), hook tetap. Kembalikan JSON dengan bentuk yang SAMA persis.\n${JSON.stringify(out)}`,
    });
    out = tidy({ ...out, ...short, guidebook: short.guidebook || out.guidebook });
    words = countWords(out.baris.map((b) => b.teks).join(" "));
  }
  out.jumlah_kata = words;
  out.perkiraan_durasi = Math.round((words / cfg.words_per_min) * 60);
  out.batas_kata = maxWords;
  out.teleprompter = out.baris.map((b) => b.teks).join("\n");
  return out;
}

// ---------- Produksi: QC & Take ----------
async function take(ctx) {
  if (ctx.cfg.take === "ai_video" || ctx.cfg.take === "avatar") return makeAiVideo(ctx);
  throw new Error("Tahap ini butuh video dari kamu — isi path file rekaman di tombol 'Isi manual'.");
}

// ---------- Agen 3 · Editing ----------
async function editing(ctx) {
  let src = ctx.prev.take?.video_path;
  if (!src) throw new Error("Belum ada video mentah di tahap Take.");
  // Konten VO: footage (file / folder banyak klip) + audio voice-over terpisah → digabung jadi satu sumber dulu
  const vo = ctx.prev.take?.audio_path || autoAudioInFolder(src);
  if (vo) { src = await buildVoSource({ videoPath: src, audioPath: vo, dir: runDirR(ctx.project, ctx.run), log: (m) => log(ctx.project.id, ctx.run.id, "info", m) }); ctx.voMode = true; }
  ctx.revision = ctx.previous && ctx.feedback ? await parseRevision(ctx) : ctx.previous?._revisi || null;
  if (ctx.cfg.edit_source === "guidebook") {
    const gbk = ctx.prev.naskah?.guidebook;
    if (gbk && Object.keys(gbk).length) ctx.guideStyle = ctx.previous?._guide_style || await guidebookToStyle(ctx, gbk);
  }
  return editVideo({ ctx, src });
}

// Guidebook naskah (teks bebas: mood, font, warna, subtitle, grading, motion) → pengaturan gaya mesin editing
async function guidebookToStyle(ctx, gbk) {
  const ids = (o) => Object.entries(o).map(([k, v]) => `${k}=${v.label}`).join("; ");
  try {
    const o = await completeJSON({
      projectConfig: ctx.cfg,
      system: "Kamu editor video. Terjemahkan GUIDEBOOK EDITING menjadi pengaturan mesin editing. Pilih id yang paling mendekati isi guidebook. Tanpa penjelasan.",
      user: `GUIDEBOOK:\n${JSON.stringify(gbk).slice(0, 5000)}\n\nPILIHAN:\npreset: ${ids(classicPresets())}\nfont: ${FONTS.map((f) => `${f.id}=${f.label} (${f.kat})`).join("; ")}\nsub_style: ${ids(SUB_STYLES)}\nkinetic: ${ids(KINETIC)}\ngrade: ${ids(GRADES)}\ncamera: ${ids(CAMERAS)}\nmotion: ${ids(MOTIONS)}\n\nBalas JSON: {"preset":"","font_title":"","font_sub":"","sub_style":"","sub_pos":"bawah|tengah","sub_case":"asli|kapital|kecil","kinetic":"","grade":"","camera":"","text":"#RRGGBB","accent":"#RRGGBB","outline":"#RRGGBB","motions":[],"music":"sedih|harapan|tenang"}`,
    });
    const g = {};
    if (PRESETS[o.preset]) g.preset = o.preset;
    for (const k of ["font_title", "font_sub"]) if (FONTS.some((f) => f.id === o[k])) g[k] = o[k];
    if (SUB_STYLES[o.sub_style]) g.sub_style = o.sub_style;
    if (KINETIC[o.kinetic]) g.kinetic = o.kinetic;
    if (GRADES[o.grade]) g.grade = o.grade;
    if (CAMERAS[o.camera]) g.camera = o.camera;
    if (["bawah", "tengah"].includes(o.sub_pos)) g.sub_pos = o.sub_pos;
    if (["asli", "kapital", "kecil"].includes(o.sub_case)) g.sub_case = o.sub_case;
    for (const k of ["text", "accent", "outline"]) if (/^#[0-9a-f]{6}$/i.test(o[k] || "")) g[k] = o[k];
    if (Array.isArray(o.motions)) g.motions = o.motions.filter((m) => MOTIONS[m]);
    if (["sedih", "harapan", "tenang"].includes(o.music)) g.music = o.music;
    return g;
  } catch { return null; }
}

// Revisi editing: catatan bebas pemilik ("detik 12-15 buang", "subtitle lebih besar", "ganti font tulisan tangan") → perintah edit terstruktur.
// Waktu yang ditulis pemilik = waktu di versi sebelumnya; dikonversi ke waktu rekaman mentah supaya tetap benar walau potongan berubah.
async function parseRevision(ctx) {
  const prev = ctx.previous || {}, old = prev._revisi || {};
  let segs = prev._segs;
  if (!segs && ctx.prev.take?.video_path) try { segs = await baseSegments(ctx.prev.take.video_path, old.raw_cuts); } catch {}
  let words = [];
  try { words = JSON.parse(fsR.readFileSync(pathR.join(runDirR(ctx.project, ctx.run), "transkrip.json"), "utf8")).words || []; } catch {}
  const ids = (o) => Object.entries(o).map(([k, v]) => `${k}=${v.label}`).join("; ");
  const out = await completeJSON({
    projectConfig: ctx.cfg,
    system: `Kamu editor video senior. Ubah catatan revisi pemilik menjadi perintah edit JSON yang tepat. Waktu dalam DETIK pada video versi sebelumnya.
Hanya ubah yang diminta; jangan menambah perubahan lain. Tapi kalau pemilik mengeluh, perubahannya harus TERASA BEDA jelas:
- "membosankan / garing / tidak ada motion / kurang efek": sub_style dinamis (pop, elastic_word, grow_active, velocity, bounce, stroke_color), kinetic bertenaga (elastic, bounce_in, slam, velocity), tambah motions (circle_mark, highlight_bar, icons, arrow, flash, sticker_tag), "ilustrasi":"banyak", "subtitle_hidup":true, accent warna KONTRAS (jangan sama dengan warna teks).
- "transisi kasar / pusing / jump cut": "transisi":{"jenis":"dissolve","durasi":0.2}, kamera tenang (breathing / slow_push / static) — JANGAN crash_zoom / shake / whip_zoom.
- Warna accent TIDAK BOLEH sama dengan warna text (kata aktif harus menyala).
Volume backsound sekarang: hook ${ctx.cfg.music_hook_pct ?? 4}%, badan ${ctx.cfg.music_body_pct ?? 11}% — "lebih pelan" = kira-kira setengahnya, "lebih keras" = kira-kira 1,5×; isi angka body_pct/hook_pct. Kalau ada permintaan yang tidak bisa dilakukan mesin ini, masukkan ke "tidak_bisa".`,
    user: `VIDEO VERSI SEBELUMNYA: durasi ${prev.durasi_akhir}s, gaya: ${prev.gaya} (${prev.detail_gaya || "-"}), teks cover: "${prev.teks_cover || ""}", backsound: ${prev.backsound || "-"}
TRANSKRIP (detik:kata): ${words.map((w) => `${w.s.toFixed(1)}:${w.w}`).join(" ").slice(0, 9000)}
REVISI SEBELUMNYA YANG SUDAH DITERAPKAN: ${old.ringkasan || "-"}

CATATAN REVISI DARI PEMILIK:
${ctx.feedback}

PILIHAN YANG TERSEDIA:
preset: ${ids(classicPresets())}
font (font_title / font_sub): ${FONTS.map((f) => `${f.id}=${f.label}`).join("; ")}
sub_style: ${ids(SUB_STYLES)}
kinetic (animasi judul & teks): ${ids(KINETIC)}
grade: ${ids(GRADES)}
camera: ${ids(CAMERAS)}
motion: ${ids(MOTIONS)}
sub_pos: bawah|tengah · sub_case: asli|kapital|kecil · warna hex #RRGGBB · ikon: ${ICON_LIST.join(",")}

Balas JSON (isi hanya yang perlu):
{"ringkasan":"1 kalimat apa saja yang diubah",
 "potong":[{"dari":detik,"sampai":detik}],
 "kembalikan_potongan":false,
 "subtitle_fix":[{"dari":"kata salah","ke":"kata benar"}],
 "teks_tambahan":[{"dari":detik,"sampai":detik,"teks":"...","anim":"id kinetic","posisi":"atas|tengah|bawah"}],
 "hapus_teks_tambahan":false,
 "gaya":{"preset":"","font_title":"","font_sub":"","sub_style":"","sub_pos":"","sub_case":"","sub_size":0,"kinetic":"","grade":"","camera":"","text":"#","accent":"#","motions_add":[],"motions_remove":[]},
 "transisi":{"jenis":"dissolve|zoom|blur|none","durasi":0.1-0.4},
 "ilustrasi":"off|sedikit|normal|banyak (animasi benda/emosi sesuai kata yang diucapkan, mis. ngomong apel → apel animasi)",
 "subtitle_hidup":true,
 "hook_text":null, "teks_3d":null,
 "cover":{"teks":"","detik":null},
 "musik":{"off":false,"mood":"","body_pct":null,"hook_pct":null},
 "tidak_bisa":["..."]}`,
  });
  const toR = (x) => (segs && Number.isFinite(+x) ? +finalToRaw(segs, +x).toFixed(2) : null);
  const clean = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v !== "" && v != null && !(Array.isArray(v) && !v.length) && v !== 0));
  const g = clean(out.gaya);
  for (const k of ["preset"]) if (g[k] && !PRESETS[g[k]]) delete g[k];
  if (g.sub_style && !SUB_STYLES[g.sub_style]) delete g.sub_style;
  if (g.kinetic && !KINETIC[g.kinetic]) delete g.kinetic;
  if (g.grade && !GRADES[g.grade]) delete g.grade;
  if (g.camera && !CAMERAS[g.camera]) delete g.camera;
  for (const k of ["font_title", "font_sub"]) if (g[k] && !FONTS.some((f) => f.id === g[k])) delete g[k];
  for (const k of ["text", "accent", "outline"]) if (g[k] && !/^#[0-9a-f]{6}$/i.test(g[k])) delete g[k];
  if (g.sub_pos && !["bawah", "tengah"].includes(g.sub_pos)) delete g.sub_pos;
  if (g.sub_case && !["asli", "kapital", "kecil"].includes(g.sub_case)) delete g.sub_case;
  for (const k of ["motions_add", "motions_remove"]) if (g[k]) g[k] = g[k].filter((m) => MOTIONS[m]);
  if (g.accent && g.text && g.accent.toLowerCase() === g.text.toLowerCase()) delete g.accent; // kata aktif harus tetap menyala
  if (out.transisi && typeof out.transisi === "object") { if (["dissolve", "zoom", "blur", "none"].includes(out.transisi.jenis)) g.cut_fx = out.transisi.jenis; const d = Number(out.transisi.durasi); if (d > 0 && d <= 0.5) g.cut_dur = d; }
  if (["off", "sedikit", "normal", "banyak"].includes(out.ilustrasi)) g.illus = out.ilustrasi;
  if (out.subtitle_hidup === true) g.sub_pop = true;
  const newCuts = (out.potong || []).map((c) => [toR(c.dari), toR(c.sampai)]).filter(([a, b]) => a != null && b != null && b > a);
  const newTexts = (out.teks_tambahan || []).map((x) => ({ teks: x.teks, anim: x.anim, posisi: x.posisi, raw_s: toR(x.dari), raw_e: toR(x.sampai) })).filter((x) => x.teks && x.raw_s != null && x.raw_e != null);
  const style = { ...(old.style || {}), ...g };
  if (g.motions_add || g.motions_remove) { style.motions_add = [...new Set([...(old.style?.motions_add || []), ...(g.motions_add || [])])].filter((m) => !(g.motions_remove || []).includes(m)); style.motions_remove = [...new Set([...(old.style?.motions_remove || []), ...(g.motions_remove || [])])].filter((m) => !(g.motions_add || []).includes(m)); }
  const rev = {
    ringkasan: [old.ringkasan && old.ringkasan !== "-" ? old.ringkasan : "", out.ringkasan].filter(Boolean).join(" · ") + (out.tidak_bisa?.length ? ` (tidak bisa: ${out.tidak_bisa.join("; ")})` : ""),
    raw_cuts: out.kembalikan_potongan ? newCuts : [...(old.raw_cuts || []), ...newCuts],
    subtitle_fix: [...(old.subtitle_fix || []), ...(out.subtitle_fix || []).filter((f) => f.dari)],
    texts: out.hapus_teks_tambahan ? newTexts : [...(old.texts || []), ...newTexts],
    style,
    hook_text: out.hook_text != null ? out.hook_text : old.hook_text,
    behind_text: out.teks_3d != null ? !!out.teks_3d : old.behind_text,
    cover: { ...(old.cover || {}), ...(out.cover?.teks ? { teks: out.cover.teks } : {}), ...(out.cover?.detik != null ? { raw_t: toR(out.cover.detik) } : {}) },
    music: { ...(old.music || {}), ...clean(out.musik) },
  };
  return rev;
}

// ---------- Agen 4 · Copywriter & SEO ----------
async function seo(ctx) {
  const { project: p, cfg } = ctx;
  const n = ctx.prev.naskah || {};
  const platforms = cfg.platforms.length ? cfg.platforms : ["tiktok", "instagram"];
  const system = `Kamu Agen Copywriter & SEO untuk video pendek. Context Analyzer: pahami isi video FINAL dari naskah/transkrip.
Platform-Specific Formatter: tiap platform beda gaya. TikTok: kata kunci pencarian di 100 karakter pertama. Instagram: hook → cerita → pesan → pertanyaan, jarak baris rapi.
YouTube Shorts: judul ≤ 70 karakter berisi kata kunci + deskripsi singkat. Facebook: santai, ajak diskusi.
Jangan mengarang fakta/angka yang tidak ada di naskah. Tanpa emoji. Hashtag spesifik niche, bukan #fyp generik.`;
  const user = `${projectBrief(p, cfg)}
${trainingBlock(p, cfg, "seo")}
${libraryBlock(p, [n.judul, ctx.run.topic].join(" "), 5000)}
NASKAH FINAL:
Judul: ${n.judul || ctx.run.topic}
${n.teleprompter || (n.baris || []).map((b) => b.teks).join("\n") || ctx.prev.editing?.transkrip || "(belum ada naskah — tulis berdasarkan topik)"}
${ctx.prev.editing?.transkrip ? `TRANSKRIP VIDEO: ${ctx.prev.editing.transkrip}` : ""}
Platform: ${platforms.join(", ")}. Batas hashtag: ${JSON.stringify(cfg.hashtags_max)}.
${regenBlock(ctx)}

Balas JSON: {"kata_kunci":["..."],"platform":{"<nama platform>":{"judul":"(youtube saja)","caption":"...","hashtag":["#..."]}},"pinned_comment":"...","jam_posting_saran":"..."}`;
  const out = await completeJSON({ system, user, projectConfig: cfg });
  for (const [pl, v] of Object.entries(out.platform || {})) {
    const max = cfg.hashtags_max[pl] || 5;
    // hashtag yang nyasar di badan caption dipindah ke daftar hashtag
    const inline = String(v.caption || "").match(/#[\p{L}\p{N}_]+/gu) || [];
    v.caption = cleanFiller(String(v.caption || "").replace(/#[\p{L}\p{N}_]+/gu, "")).replace(/\s+([.,!?])/g, "$1");
    const tags = [...(v.hashtag || []), ...inline].map((h) => "#" + String(h).replace(/^#+/, "").replace(/\s+/g, "").toLowerCase());
    v.hashtag = [...new Set(tags)].filter((h) => h.length > 1).slice(0, max);
  }
  out.pinned_comment = cleanFiller(out.pinned_comment);
  return out;
}

// ---------- Agen 5 · Distributor ----------
async function upload(ctx) {
  // rencana posting: satu post per akun tersambung, jam dari Smart Timing. Mode "AI + cek" → menunggu persetujuan dulu.
  run("DELETE FROM posts WHERE run_id=? AND status='approval'", ctx.run.id);
  const posts = planPosts({ project: ctx.project, run: ctx.run, approved: ctx.prev, status: ctx.cfg.modes.upload === "auto" ? "scheduled" : "approval" });
  return { posts, catatan: ctx.cfg.modes.upload === "auto" ? "Sudah masuk antrean tayang." : "Setujui untuk memasukkan ke antrean tayang. Jam bisa diubah di tab Jadwal Tayang." };
}

export const AGENTS = { riset, naskah, take, editing, seo, upload };

// Ringkasan teks sederhana untuk notifikasi & ekspor
export async function quickAsk(cfg, q) { return complete({ system: "Jawab singkat dalam bahasa Indonesia.", user: q, projectConfig: cfg }); }
