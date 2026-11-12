// Grafis Agen 3: teks 3D di belakang kepala (matte MODNet) + kartu & pill yang sinkron ke kata yang diucapkan.
// Aturan dari Guidebook Jurnal Ebi: teks 3D 2–4 per video, 2–4 dtk, rambut menutup ±25% bawah huruf,
// tidak naik di atas y 270, maks 220 px (kata panjang ≤180). Kartu hanya untuk yang diucapkan, pill dada y±1075,
// kartu besar pakai dim. Tanpa emoji, partikel, glitch.
import fs from "node:fs";
import path from "node:path";
import { completeJSON } from "./ai.js";
import { memoryBlock } from "./memory.js";
import { dictIllus } from "./illustrations.js";

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const CREAM = "&H00DCE8F2", AMBER = "&H0037B5F5";

// ---------- 1) rencana: AI memilih dari transkrip ----------
export async function planGraphics(ctx, words, kept, want) {
  const maxB = want.behind || want.emphasis ? clamp(Math.round(kept / (want.behind ? 15 : 9)), 1, want.behind ? 4 : 6) : 0;
  const maxC = want.cards ? clamp(Math.round(kept / 12), 1, 5) : 0;
  const maxI = want.illus && want.illus !== "off" ? clamp(Math.round(kept / ({ sedikit: 9, normal: 5, banyak: 3.2 }[want.illus] || 5)), 1, 22) : 0;
  if (!maxB && !maxC && !maxI && !want.music && !want.presets) return { behind: [], cards: [], illus: [] };
  const list = words.map((w, i) => `${i}:${w.w}`).join(" ");
  let plan = {};
  try {
    plan = await completeJSON({
      projectConfig: ctx.cfg,
      system: `Kamu motion designer video vertikal${want.styleLabel ? ` dengan gaya "${want.styleLabel}"` : ""}. Kamu memilih momen grafis dari transkrip.
Aturan: hanya kata/isi yang BENAR-BENAR diucapkan. Teks 3D / kata penekanan = 1-2 kata paling bermakna/emosional (bukan kata sambung), tampil besar beranimasi.
Pill = ringkasan 2-5 kata di dada. Kartu = info penting (tanggal, angka, daftar, kutipan) maks 12 kata + label 1-2 kata.
HP = mockup layar HP, HANYA kalau pembicara menyebut chat/pesan, notifikasi, catatan, atau mencari sesuatu di HP. Isi layar sesuai ucapannya, maks 4 baris, tanpa nama brand/aplikasi asli.
Jangan menumpuk: teks 3D dan kartu tidak boleh di waktu yang sama. Sebar merata, jangan di 1 detik pertama. Teks kartu/pill/teks 3D tanpa emoji (emoji HANYA di field "ilustrasi").
DILARANG TULISAN DOBEL: subtitle sudah menampilkan ucapan di bawah, jadi pill/kartu/teks besar TIDAK BOLEH menyalin kalimat yang sama (atas-bawah sama itu jelek). Pill & kartu harus RINGKASAN/angka/inti dengan kata berbeda, bukan salinan kalimat yang diucapkan.
Kamu juga music supervisor: pilih mood backsound (sedih = curhat/cerita jatuh, harapan = bangkit/pesan ke penonton, tenang = edukasi netral)
dan satu kata awal kalimat PALING NYAKIT/emosional (di situ musik dibuat hening).
Kamu juga ilustrator: untuk benda, makanan, minuman, uang, tempat, kendaraan, emosi, atau aksi yang DIUCAPKAN, pilih SATU emoji yang paling harfiah menggambarkannya
(ngomong "apel" → 🍎, "air mineral" → 💧, "gaji" → 💸, "bayi" → 👶, "rumah sakit" → 🏥, "nangis" → 😭, "meninggal" → 🕊️). Emoji ini dirender jadi ilustrasi animasi di layar. Sebar merata, jarak minimal 2,5 detik.
HANYA untuk kata benda/emosi/aksi yang bisa DIGAMBAR dan jelas artinya. JANGAN untuk kata umum/sambung/negasi (nggak, tidak, lebih, ada, jadi, belum, udah, itu, yang, bisa) — lebih baik sedikit tapi tepat.`,
      user: `${memoryBlock(ctx.project.id, "editing")}\nTopik: ${ctx.run.topic || "-"}\nDurasi video: ${kept.toFixed(1)} detik\nTRANSKRIP (indeks:kata):\n${list}\n` +
        (ctx.feedback ? `\nCatatan pemilik untuk versi ini: ${ctx.feedback}\n` : "") +
        `\nPilih maksimal ${maxB} teks 3D, maksimal ${maxC} kartu/pill, dan maksimal ${maxI} ilustrasi.\n` +
        (want.presets ? `
Pilih juga GAYA EDITING paling cocok untuk konten ini (lihat isi, emosi, niche, DNA brand). Pilihan: ${want.presets}
` : "") + `Balas JSON: {${want.presets ? "\"gaya\":\"id_gaya\"," : ""}"teks_3d":[{"kata":"...","dari":indeks_kata_awal,"sampai":indeks_kata_akhir,"ikon":"star|heart|bolt|check|cross|arrow|sparkle|bulb|money|warn|quote"}],` +
        `"kartu":[{"tipe":"pill|kartu","label":"(kartu saja)","teks":"...","dari":indeks_kata_pemicu},{"tipe":"hp","layar":"chat|catatan|notifikasi|cari","judul":"nama kontak / judul","baris":[{"dari":"dia|aku","teks":"..."}],"dari":indeks_kata_pemicu}],"ilustrasi":[{"kata":"kata yang diucapkan","dari":indeks_kata,"emoji":"🍎"}],"mood":"sedih|harapan|tenang","momen_nyakit":indeks_kata}` +
        (want.moodHint ? `
Arahan audio dari guidebook naskah: ${want.moodHint}` : ""),
    });
  } catch (e) { plan = {}; }
  const out = validate(plan, words, kept, maxB, maxC);
  out.mood = ["sedih", "harapan", "tenang"].includes(plan.mood) ? plan.mood : null;
  // ilustrasi animasi sesuai arti kata (AI → cadangan kamus)
  out.illus = [];
  if (maxI) {
    let last = -9;
    const items = (Array.isArray(plan.ilustrasi) ? plan.ilustrasi : []).slice().sort((a, b) => (a.dari | 0) - (b.dari | 0));
    for (const it of items) {
      if (out.illus.length >= maxI) break;
      const i = clamp(Number(it.dari) | 0, 0, words.length - 1), e = String(it.emoji || "").trim();
      const kw = String(words[i].w).toLowerCase().replace(/[^\p{L}]/gu, "");
      if (/^(nggak|ngga|gak|enggak|tidak|bukan|lebih|ada|jadi|belum|udah|sudah|itu|ini|yang|bisa|dan|atau|tapi|kalau|kalo|juga|aja|lagi|sama|buat|untuk)$/.test(kw)) continue;
      if (!/\p{Extended_Pictographic}/u.test(e) || words[i].s < 0.6 || words[i].s - last < 2.4) continue;
      out.illus.push({ emoji: [...e].slice(0, 8).join(""), kata: words[i].w, s: +(words[i].s - 0.05).toFixed(2), e: +Math.min(kept - 0.1, words[i].s + 1.9).toFixed(2) });
      last = words[i].s;
    }
    if (!out.illus.length) out.illus = dictIllus(words, kept, maxI);
  }
  out.gaya = typeof plan.gaya === "string" ? plan.gaya.trim() : null;
  const icons = new Map((plan.teks_3d || []).map((b) => [String(b.kata || "").toLowerCase(), b.ikon]));
  for (const b of out.behind) b.icon = icons.get(String(b.kata).toLowerCase()) || null;
  const qi = Number(plan.momen_nyakit);
  if (Number.isFinite(qi) && words[qi]) {
    // hening dari awal kalimat itu sampai akhir kalimat (tanda baca / jeda > 0,6 dtk), maks 6 dtk
    let j = qi;
    while (j < words.length - 1 && !/[.?!]$/.test(words[j].w) && words[j + 1].s - words[j].e < 0.6 && words[j + 1].e - words[qi].s < 6) j++;
    out.quiet = [+(words[qi].s - 0.4).toFixed(2), +(words[j].e + 0.3).toFixed(2)];
    out.quiet_text = words.slice(qi, j + 1).map((w) => w.w).join(" ");
  }
  return out;
}

export function validate(plan, words, kept, maxB, maxC) {
  const busy = [];
  const free = (s, e) => busy.every(([a, b]) => e <= a - 0.3 || s >= b + 0.3);
  const behind = [];
  const W = words.length;
  for (const b of (plan.teks_3d || []).slice(0, maxB * 2)) {
    if (behind.length >= maxB) break;
    const i = clamp(Number(b.dari) | 0, 0, W - 1), j = clamp(Number(b.sampai ?? b.dari) | 0, i, W - 1);
    let s = words[i].s - 0.15, e = Math.max(words[j].e + 0.6, s + 2);
    e = Math.min(e, s + 4, kept - 0.1);
    s = Math.max(0.6, s);
    const kata = String(b.kata || words.slice(i, j + 1).map((w) => w.w).join(" ")).replace(/[^\p{L}\p{N} ]/gu, "").trim().split(/\s+/).slice(0, 2).join(" ");
    if (!kata || e - s < 1.2 || !free(s, e)) continue;
    behind.push({ id: `b${behind.length + 1}`, kata: kata.toUpperCase(), s: +s.toFixed(2), e: +e.toFixed(2) });
    busy.push([s, e]);
  }
  // cadangan kalau AI tidak memilih apa pun: kata berangka / kata terpanjang yang bukan kata sambung
  if (maxB && !behind.length && W) {
    const stop = /^(yang|dan|atau|tapi|karena|dengan|untuk|dari|gue|lo|aku|kamu|itu|ini|ada|jadi|udah|lagi|bukan|emang)$/i;
    const cand = words.map((w, i) => ({ w, i, sc: (/\d/.test(w.w) ? 20 : 0) + w.w.replace(/\W/g, "").length })).filter((x) => !stop.test(x.w.w.replace(/\W/g, "")) && x.w.s > 0.8);
    const best = cand.sort((a, b) => b.sc - a.sc)[0];
    if (best) { const s = Math.max(0.6, best.w.s - 0.15), e = Math.min(kept - 0.1, s + 2.4); if (e - s > 1.2) { behind.push({ id: "b1", kata: best.w.w.replace(/[^\p{L}\p{N}]/gu, "").toUpperCase(), s: +s.toFixed(2), e: +e.toFixed(2) }); busy.push([s, e]); } }
  }
  const cards = [];
  const variants = ["slide", "rise", "focus"];
  for (const c of plan.kartu || []) {
    if (cards.length >= maxC) break;
    const i = clamp(Number(c.dari) | 0, 0, W - 1);
    const tipe = ["kartu", "hp"].includes(c.tipe) ? c.tipe : "pill";
    const noEmoji = (x) => String(x || "").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "").trim();
    if (tipe === "hp") {
      if (cards.some((x) => x.tipe === "hp")) continue; // maks 1 mockup HP per video
      const layar = ["chat", "catatan", "notifikasi", "cari"].includes(c.layar) ? c.layar : "chat";
      const baris = (Array.isArray(c.baris) ? c.baris : [c.teks]).map((b) => typeof b === "string" ? { dari: "aku", teks: noEmoji(b) } : { dari: b?.dari === "dia" ? "dia" : "aku", teks: noEmoji(b?.teks) })
        .filter((b) => b.teks).slice(0, 4).map((b) => ({ ...b, teks: b.teks.slice(0, 70) }));
      if (!baris.length) continue;
      const s = Math.max(0.6, words[i].s - 0.2), e = Math.min(kept - 0.1, s + Math.max(2.8, 1.4 + baris.length * 0.8));
      if (e - s < 2 || !free(s, e)) continue;
      cards.push({ tipe, layar, judul: noEmoji(c.judul || { chat: "Pesan", catatan: "Catatan", notifikasi: "", cari: "Cari" }[layar]).slice(0, 22), baris, s: +s.toFixed(2), e: +e.toFixed(2) });
      busy.push([s, e]);
      continue;
    }
    const teks = noEmoji(c.teks);
    if (!teks) continue;
    const s = Math.max(0.6, words[i].s - 0.1), e = Math.min(kept - 0.1, s + (tipe === "kartu" ? 3.4 : 2.6));
    if (e - s < 1.2 || !free(s, e)) continue;
    cards.push({ tipe, label: String(c.label || "").slice(0, 24), teks: tipe === "pill" ? teks.split(/\s+/).slice(0, 5).join(" ") : teks.split(/\s+/).slice(0, 12).join(" "), s: +s.toFixed(2), e: +e.toFixed(2), varian: variants[cards.length % 3] });
    busy.push([s, e]);
  }
  return { behind, cards };
}

// ---------- 2) teks 3D: filter komposit ----------
// drawtext di atas video dasar → orang (video dasar + matte) ditimpa di atasnya → huruf tampak di belakang kepala
export function behindFilter(behind, matte, fontEsc, dir) {
  if (!behind.length) return { pre: "[0:v]null[t0];", last: "t0" };
  let f = `[0:v]split=${behind.length + 1}[t0]${behind.map((_, i) => `[c${i}]`).join("")};`;
  let cur = "t0";
  behind.forEach((b, i) => {
    const len = b.kata.length;
    const size = Math.min(len > 7 ? 180 : 220, Math.floor(920 / (len * 0.8)));
    const head = matte[b.id]?.headTop ?? 700;
    fs.writeFileSync(path.join(dir, `b_${b.id}.txt`), b.kata);
    const S = b.s, E = b.e;
    const alpha = `if(lt(t\\,${S + 0.35})\\,(t-${S})/0.35\\,if(gt(t\\,${E - 0.35})\\,(${E}-t)/0.35\\,1))`;
    const y = `max(270\\,${head}-0.75*text_h)+26*max(0\\,1-(t-${S})/0.5)`;
    const color = i === behind.length - 1 || i % 2 === 1 ? "0xF5B537" : "0xF2E8DC";
    f += `[${cur}]drawtext=fontfile='${fontEsc}':textfile='b_${b.id}.txt':fontsize=${size}:fontcolor=${color}:x=(w-text_w)/2:y='${y}':alpha='${alpha}':shadowcolor=black@0.35:shadowy=8:enable='between(t\\,${S}\\,${E})'[d${i}];`;
    f += `[c${i}]trim=start=${S}:end=${E},setpts=PTS-STARTPTS[cc${i}];[${i + 1}:v]scale=1080:1920,format=gray[m${i}];[cc${i}][m${i}]alphamerge,setpts=PTS+${S}/TB[fg${i}];`;
    f += `[d${i}][fg${i}]overlay=eof_action=pass:enable='between(t\\,${S}\\,${E})'[o${i}];`;
    cur = `o${i}`;
    b.ukuran = size; b.puncak_kepala = head;
  });
  return { pre: f, last: cur };
}

// ---------- 3) kartu & pill: ASS ----------
const at = (t) => { t = Math.max(0, t); const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60); return `${h}:${String(m).padStart(2, "0")}:${(t % 60).toFixed(2).padStart(5, "0")}`; };
const clean = (s) => String(s).replace(/[{}\\]/g, "");
function wrapN(s, max) { const out = []; let c = ""; for (const w of s.split(/\s+/)) { if (c && (c + " " + w).length > max) { out.push(c); c = w; } else c = c ? c + " " + w : w; } if (c) out.push(c); return out.join("\\N"); }
function anim(v, x, y) {
  if (v === "slide") return `\\move(${x - 70},${y},${x},${y},0,320)`;
  if (v === "rise") return `\\move(${x},${y + 46},${x},${y},0,320)`;
  return `\\pos(${x},${y})\\blur10\\t(0,320,\\blur0)`;
}
export function cardsASS(cards, font = "Arial Black", bodyFont = "Segoe UI Semibold") {
  const ev = [];
  for (const c of cards) {
    const S = at(c.s), E = at(c.e);
    if (c.tipe === "hp") {
      ev.push(...phoneEvents(c, bodyFont, font));
    } else if (c.tipe === "pill") {
      ev.push(`Dialogue: 3,${S},${E},Pill,,0,0,0,,{\\an5${anim(c.varian, 540, 1075)}\\fad(220,220)}${clean(c.teks)}`);
    } else {
      const lines = wrapN(clean(c.teks), 24), nLines = lines.split("\\N").length;
      const h = 150 + nLines * 70, top = Math.round(1080 - h / 2);
      ev.push(`Dialogue: 1,${S},${E},Box,,0,0,0,,{\\an7\\pos(0,0)\\p1\\1c&H000000&\\1a&H8C&\\bord0\\shad0\\fad(250,250)}m 0 0 l 1080 0 1080 1920 0 1920{\\p0}`);
      ev.push(`Dialogue: 2,${S},${E},Box,,0,0,0,,{\\an7\\pos(150,${top})\\p1\\1c&H1A1210&\\1a&H28&\\3c${AMBER}&\\3a&H40&\\bord2\\shad0\\fad(250,250)}m 24 0 l 756 0 b 769 0 780 11 780 24 l 780 ${h - 24} b 780 ${h - 11} 769 ${h} 756 ${h} l 24 ${h} b 11 ${h} 0 ${h - 11} 0 ${h - 24} l 0 24 b 0 11 11 0 24 0{\\p0}`);
      if (c.label) ev.push(`Dialogue: 3,${S},${E},Label,,0,0,0,,{\\an5${anim(c.varian, 540, top + 52)}\\fad(250,250)}${clean(c.label).toUpperCase()}`);
      ev.push(`Dialogue: 3,${S},${E},Body,,0,0,0,,{\\an5${anim(c.varian, 540, top + 96 + (nLines * 70) / 2)}\\fad(250,250)}${lines}`);
    }
  }
  return `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Pill,${bodyFont},52,${CREAM},${CREAM},&H58120A07,&H00000000,1,0,0,0,100,100,0.5,0,3,16,0,5,0,0,0,1
Style: Box,${bodyFont},40,${CREAM},${CREAM},&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1
Style: Label,${font},34,${AMBER},${AMBER},&H00000000,&H00000000,0,0,0,0,100,100,3,0,1,0,0,5,0,0,0,1
Style: Body,${bodyFont},58,${CREAM},${CREAM},&H00000000,&H64000000,1,0,0,0,100,100,0,0,1,0,2,5,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${ev.join("\n")}
`;
}

// ---------- 4) mockup HP (Guidebook: Phone 84%) — digambar dengan vektor ASS, tanpa brand ----------
const rr = (w, h, r) => `m ${r} 0 l ${w - r} 0 b ${w - r * 0.45} 0 ${w} ${r * 0.45} ${w} ${r} l ${w} ${h - r} b ${w} ${h - r * 0.45} ${w - r * 0.45} ${h} ${w - r} ${h} l ${r} ${h} b ${r * 0.45} ${h} 0 ${h - r * 0.45} 0 ${h - r} l 0 ${r} b 0 ${r * 0.45} ${r * 0.45} 0 ${r} 0`;
function phoneEvents(c, bodyFont) {
  const W = 470, H = 960, X = 540 - W / 2, Y = 300, IN = 16;
  const S = at(c.s), E = at(c.e), ms = Math.round((c.e - c.s) * 1000);
  const mv = (x, y) => `\\move(${x},${y + 160},${x},${y},0,420)`;
  const fade = "\\fad(260,260)";
  const ev = [];
  const D = (layer, x, y, extra, p) => ev.push(`Dialogue: ${layer},${S},${E},Box,,0,0,0,,{\\an7${mv(x, y)}${fade}\\p1${extra}}${p}{\\p0}`);
  // redupkan latar
  ev.push(`Dialogue: 4,${S},${E},Box,,0,0,0,,{\\an7\\pos(0,0)\\p1\\1c&H000000&\\1a&H80&\\bord0\\shad0${fade}}m 0 0 l 1080 0 1080 1920 0 1920{\\p0}`);
  D(5, X, Y, "\\1c&H0A0807&\\3c&H4A4846&\\bord5\\shad0\\blur0.6", rr(W, H, 64)); // badan
  D(6, X + IN, Y + IN, "\\1c&H1C1612&\\bord0\\shad0", rr(W - IN * 2, H - IN * 2, 48)); // layar
  D(7, 540 - 66, Y + IN + 14, "\\1c&H000000&\\bord0\\shad0", rr(132, 34, 17)); // notch
  const T = (layer, x, y, an, size, color, text, extra = "", start = 0) => {
    const st = at(c.s + start);
    const place = start ? `\\pos(${x},${y})\\fad(220,260)` : mv(x, y) + fade;
    ev.push(`Dialogue: ${layer},${st},${E},Box,,0,0,0,,{\\an${an}${place}\\fn${bodyFont}\\fs${size}\\1c${color}\\bord0\\shad0${extra}}${text}`);
  };
  T(8, X + 54, Y + 34, 7, 26, CREAM, "21:47");
  const top = Y + 92;
  if (c.judul) {
    T(8, 540, top + 30, 5, 34, CREAM, clean(c.judul), "\\b1");
    D(8, X + IN, top + 66, "\\1c&H3A3330&\\bord0\\shad0", `m 0 0 l ${W - IN * 2} 0 ${W - IN * 2} 2 0 2`);
  }
  let y = top + (c.judul ? 96 : 30);
  const step = Math.min(700, Math.max(380, (ms - 1400) / Math.max(1, c.baris.length)));
  c.baris.forEach((b, i) => {
    const delay = 0.45 + (i * step) / 1000;
    const lines = wrapN(clean(b.teks), c.layar === "chat" ? 20 : 24), n = lines.split("\\N").length;
    const st = at(c.s + delay);
    const box = (bx, by, bw, bh, col, r = 22) => ev.push(`Dialogue: 8,${st},${E},Box,,0,0,0,,{\\an7\\pos(${bx},${by})\\fad(220,260)\\p1\\1c${col}\\bord0\\shad0}${rr(bw, bh, r)}{\\p0}`);
    if (c.layar === "chat") {
      const longest = Math.max(...lines.split("\\N").map((l) => l.length));
      const bw = Math.min(360, longest * 17 + 44), bh = n * 44 + 26, me = b.dari === "aku";
      const bx = me ? X + W - IN - 22 - bw : X + IN + 22;
      box(bx, y, bw, bh, me ? AMBER : "&H3A322E&");
      T(9, bx + 22, y + 13, 7, 34, me ? "&H120A07&" : CREAM, lines, "", delay);
      y += bh + 16;
    } else if (c.layar === "notifikasi") {
      const bh = n * 42 + 76;
      box(X + IN + 14, y, W - IN * 2 - 28, bh, "&H35302C&", 26);
      T(9, X + IN + 38, y + 16, 7, 24, AMBER, "SEKARANG", "\\b1", delay);
      T(9, X + IN + 38, y + 50, 7, 33, CREAM, lines, "", delay);
      y += bh + 14;
    } else if (c.layar === "cari") {
      if (i === 0) {
        box(X + IN + 20, y, W - IN * 2 - 40, 64, "&H3A322E&", 32);
        T(9, X + IN + 50, y + 16, 7, 30, CREAM, lines.replace(/\\N/g, " ").slice(0, 26), "", delay);
        y += 96;
      } else {
        T(9, X + IN + 34, y, 7, 30, CREAM, lines, "", delay);
        y += n * 38 + 34;
      }
    } else { // catatan
      T(9, X + IN + 34, y, 7, 36, CREAM, "– " + lines, "", delay);
      y += n * 46 + 24;
    }
  });
  return ev;
}
