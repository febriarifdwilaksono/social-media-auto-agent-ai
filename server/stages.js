// Urutan estafet per konten. Tiap tahap punya mode: auto | hybrid | manual
//  auto   = AI kerjakan lalu langsung lanjut
//  hybrid = AI kerjakan, lalu berhenti menunggu "Setujui / Edit / Generate ulang"
//  manual = sistem berhenti, kamu isi sendiri hasilnya
export const STAGES = [
  { id: "riset",   name: "Riset & Hook",     agent: "Agen 1 · Riset",        defaultMode: "hybrid" },
  { id: "naskah",  name: "Naskah & Guidebook", agent: "Agen 2 · Content Writing", defaultMode: "hybrid" },
  { id: "take",    name: "QC & Take Video",  agent: "Produksi",              defaultMode: "manual" },
  { id: "editing", name: "Editing & Cover",  agent: "Agen 3 · Editing Video", defaultMode: "hybrid" },
  { id: "seo",     name: "Caption & Hashtag", agent: "Agen 4 · Copywriter & SEO", defaultMode: "hybrid" },
  { id: "upload",  name: "Upload & Jadwal",  agent: "Agen 5 · Distributor",  defaultMode: "manual" },
];
export const STAGE_IDS = STAGES.map((s) => s.id);
export const nextStage = (id) => STAGE_IDS[STAGE_IDS.indexOf(id) + 1] || null;

// Tahap aktif untuk satu konten: override konten > pengaturan proyek. Editing butuh video → Take ikut aktif.
export function activeStages(cfg, runSteps) {
  let o = {}; try { o = typeof runSteps === "string" ? JSON.parse(runSteps || "{}") : runSteps || {}; } catch {}
  const on = Object.fromEntries(STAGE_IDS.map((id) => [id, (o[id] ?? cfg.stages_on?.[id]) !== false]));
  if (on.editing) on.take = true;
  if (!STAGE_IDS.some((id) => on[id])) on.riset = true;
  return on;
}
export const firstStage = (on) => STAGE_IDS.find((id) => on[id]);
export function nextActive(id, on) { let n = nextStage(id); while (n && !on[n]) n = nextStage(n); return n; }

export const PLATFORMS = ["tiktok", "instagram", "youtube", "facebook", "threads", "x", "linkedin"];

export function defaultConfig() {
  return {
    modes: Object.fromEntries(STAGES.map((s) => [s.id, s.defaultMode])),
    compute: "global",          // global | local | openai | anthropic
    stage_engines: {},          // mesin per tahap: {riset, naskah, guidebook, editing, seo, komentar, analis} = project|local|openai|anthropic
    reply_compute: "project",  // mesin khusus Agen Balas Komentar: project | local | openai | anthropic
    training: "pretrained",     // pretrained | trained (pakai pedoman + contoh yang sudah disetujui)
    take: "manual",             // manual (kamera sendiri) | ai_video (narasi AI + visual AI dari naskah)
    ai_video: { voice: "onyx", tts_model: "gpt-4o-mini-tts", image_model: "gpt-image-1-mini", image_quality: "low", visual_style: "sinematik" },
    duration_sec: 50,           // target durasi video
    words_per_min: 150,         // kecepatan bicara untuk Pacing Limiter
    language: "Indonesia santai (gue-lo)",
    platforms: ["tiktok", "instagram", "youtube"],
    hashtags_max: { tiktok: 5, instagram: 5, youtube: 3, facebook: 3 },
    banned_words: "",
    notify: { done: true, waiting: true, failed: true },
    edit_style: "sinematik",
    style_preset: "auto",     // auto = AI pilih gaya sesuai konten | id preset (lihat styles.js)
    style_custom: {},          // override per proyek: font, subtitle, kinetic, grading, kamera, motion, warna
    smart_cut: true,           // potong berbasis transkrip (batas kata, buang false start/dobel/filler)
    hide_jumpcuts: true,       // framing berganti di tiap sambungan potongan
    kinetic_hook: true,        // judul pembuka beranimasi
    edit_source: "studio",     // studio = Studio gaya editing | guidebook = ikuti guidebook dari naskah    // dasar | sinematik (suara + grading + subtitle + cover teks)
    mic: "lav",                 // lav (clip-on) | phone (mic HP)
    grade: true,                // grading moody
    subtitles: true,
    behind_text: true,          // teks 3D di belakang kepala (matte MODNet)
    cards: true,
    backsound: true,            // backsound instrumental sesuai guidebook
    music_mood: "auto",         // auto | sedih | harapan | tenang
    music_hook_pct: 4,          // volume di hook (0–5%)
    music_body_pct: 11,         // volume di badan (10–12%)                // kartu & pill grafis sinkron ke kata            // subtitle per kata, kata aktif amber
    watch: true,                // sensor folder: video baru otomatis diproses
    watch_dir: "",
    post_slots: {},             // jam tayang per platform, kosong = Smart Timing default
    post_now: false,
    made_for_kids: false,      // konten untuk anak (YouTube "Made for Kids" / COPPA): komentar & iklan personal otomatis mati di YouTube
    stages_on: {},             // tahap yang dipakai: {riset,naskah,take,editing,seo,upload} = true/false (kosong = semua aktif)
    sheets_webhook: "",
    notif_tg_chat: "", notif_tg_token: "",   // Telegram khusus proyek (kosong = umum)
    notif_wa_provider: "off", notif_wa_phone: "", notif_wa_apikey: "", // WhatsApp khusus proyek
    notif_owner_copy: false,  // tetap kirim salinan ke penerima umum (pengelola)        // Spreadsheet khusus proyek ini (kosong = Spreadsheet umum di Pengaturan)
    reply_mode: "hybrid",       // off | manual | hybrid (AI susun, kamu setujui) | auto (AI langsung kirim, kecuali komentar sensitif)
    reply_style: "",           // gaya balasan komentar
    analyst_weekly: true,       // laporan Analis mingguan otomatis
    analyst_day: 1,             // 1=Senin … 7=Minggu
    analyst_time: "08:00",            // true = langsung posting setelah disetujui              // folder pantauan tambahan (mis. folder Google Drive)
  };
}

export function mergeConfig(raw) {
  const d = defaultConfig();
  let c = {};
  try { c = typeof raw === "string" ? JSON.parse(raw || "{}") : raw || {}; } catch {}
  return { ...d, ...c, modes: { ...d.modes, ...(c.modes || {}) }, notify: { ...d.notify, ...(c.notify || {}) }, hashtags_max: { ...d.hashtags_max, ...(c.hashtags_max || {}) } };
}

export function defaultSchedule() {
  return { enabled: false, days: [1, 2, 3, 4, 5], times: ["09:00"], last_fired: "" };
}
