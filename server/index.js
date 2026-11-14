// Server lokal + API dashboard. Buka http://localhost:4317
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { all, get, run, getSettings, setSettings, ROOT } from "./db.js";
import { STAGES, PLATFORMS, defaultConfig, defaultSchedule, mergeConfig } from "./stages.js";
import * as engine from "./engine.js";
import { testAI, listModels } from "./ai.js";
import { VOICES, VISUAL_STYLES } from "./aivideo.js";
import { notify, detectChatId, whatsapp, telegram, targetsFor } from "./notify.js";
import { collect, mediaList, makeReport, reports, startAnalyst } from "./insights.js";
import { readiness, startReminders } from "./readiness.js";
import { listMemory, addMemory, updateMemory, deleteMemory, learnFrom, KINDS as MEM_KINDS, MEM_STAGES } from "./memory.js";
import { catalog as styleCatalog } from "./styles.js";
import { parseSubtitle, parseSrtCues, judgeCues } from "./subref.js";
import { addFiles, addLinks, listSources, removeSource, toggleSource, refreshSource, setRole } from "./sources.js";
import { fetchComments, draftReplies, sendComment, listComments, startReplier } from "./comments.js";
import { projectDir } from "./exporter.js";
import { startWatcher, inboxDir } from "./watcher.js";
import { APPS_SCRIPT, pushSheet } from "./sheets.js";
import { musicDir, listTracks } from "./music.js";
import { authUrl, handleCallback, redirectUri } from "./oauth.js";
import { startPublisher, publishPost, DEFAULT_SLOTS, localISO } from "./publisher.js";
import { checkUpdate, applyUpdate, updateStatus, startUpdater, localVersion } from "./updater.js";

const PORT = Number(process.env.PORT || 4317);
const PUB = path.join(ROOT, "public");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".mp4": "video/mp4", ".mov": "video/quicktime", ".m4v": "video/mp4", ".webm": "video/webm", ".webp": "image/webp", ".jpeg": "image/jpeg" };
const SECRET = ["anthropic_key", "openai_key", "telegram_token", "google_client_secret", "meta_app_secret", "tiktok_client_secret", "wa_apikey", "wa_token"];

const slugify = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "proyek";
function uniqueSlug(name) {
  const base = slugify(name); let s = base, i = 2;
  while (get("SELECT 1 FROM projects WHERE slug=?", s)) s = `${base}-${i++}`;
  return s;
}
const projOut = (p) => p && { ...p, config: mergeConfig(p.config), schedule: { ...defaultSchedule(), ...JSON.parse(p.schedule || "{}") } };

const routes = [];
const on = (method, pattern, fn) => routes.push({ method, re: new RegExp("^" + pattern.replace(/:(\w+)/g, "(?<$1>[^/]+)") + "$"), fn });

// --- sistem ---
on("GET", "/api/meta", () => ({ stages: STAGES, platforms: PLATFORMS, defaultConfig: defaultConfig() }));
on("GET", "/api/status", () => {
  const c = Object.fromEntries(all("SELECT status, COUNT(*) n FROM runs GROUP BY status").map((r) => [r.status, r.n]));
  const stuck = all("SELECT p.id, p.name, COUNT(*) n FROM runs r JOIN projects p ON p.id=r.project_id WHERE r.status='queued' AND p.status!='active' GROUP BY p.id");
  return { engine: engine.engineState(), working: engine.workingCount(), counts: c, projects: get("SELECT COUNT(*) n FROM projects").n, stuck };
});
on("POST", "/api/engine", (b) => { if (!["running", "paused", "stopped"].includes(b.state)) throw new Error("state salah"); engine.setEngineState(b.state); return { ok: true }; });
on("GET", "/api/settings", () => { const s = getSettings(); for (const k of SECRET) s[k] = s[k] ? "••••" + s[k].slice(-4) : ""; return s; });
on("POST", "/api/settings", (b) => { for (const k of SECRET) if (String(b[k] || "").startsWith("••••")) delete b[k];
  for (const [k, re, nm, ex] of [["openai_key", /^sk-/, "OpenAI", "sk-"], ["anthropic_key", /^sk-ant-/, "Claude", "sk-ant-"]]) {
    const v = String(b[k] ?? "").trim(); if (k in b) b[k] = v;
    if (v && !re.test(v)) throw new Error(`Isi kolom API key ${nm} salah: yang ditempel adalah ID key, bukan key rahasianya. Key ${nm} selalu diawali "${ex}" dan hanya tampil sekali saat dibuat.`);
  } setSettings(b); return { ok: true }; });
on("POST", "/api/test-ai", async (b) => testAI(b.compute ? { compute: b.compute } : undefined, b.engine));
on("POST", "/api/test-telegram", async () => ({ ok: await notify("Tes dari Social Media Auto Agent Ai: notifikasi tersambung.") }));
on("POST", "/api/telegram-chatid", async (b) => {
  const token = b.token && !b.token.startsWith("••••") ? b.token : getSettings().telegram_token;
  const r = await detectChatId(token); setSettings({ telegram_token: token, telegram_chat_id: r.chat_id }); return r;
});
// --- Pustaka sumber per proyek ---
on("GET", "/api/projects/:id/sources", (_, q, { id }) => listSources(Number(id)));
on("POST", "/api/projects/:id/sources/files", async (b, q, { id }) => addFiles(Number(id), b.files, b.role));
on("POST", "/api/projects/:id/sources/links", async (b, q, { id }) => addLinks(Number(id), b.links, b.role));
on("POST", "/api/sources/:id", async (b, q, { id }) => { if (b.action === "delete") removeSource(Number(id)); else if (b.action === "toggle") toggleSource(Number(id), !!b.active); else if (b.action === "role") setRole(Number(id), b.role); else if (b.action === "refresh") await refreshSource(Number(id)); return { ok: true }; });
on("GET", "/api/models/:provider", async (_, q, { provider }) => listModels(provider));
on("GET", "/api/ai-video/options", () => ({ voices: VOICES, visual_styles: Object.keys(VISUAL_STYLES) }));
// contoh suara (sekali bikin, disimpan di data/voice_samples)
on("GET", "/api/voice-sample/:voice", async (_, q, { voice }, res) => {
  if (!VOICES[voice]) throw new Error("Suara tidak dikenal");
  const dir = path.join(ROOT, "data", "voice_samples"); fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, voice + ".mp3");
  if (!fs.existsSync(f)) {
    const key = getSettings().openai_key; if (!key) throw new Error("Isi API key OpenAI dulu");
    const r = await fetch("https://api.openai.com/v1/audio/speech", { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ model: "gpt-4o-mini-tts", voice, input: "Gue pernah gagal total. Tapi dari situ gue belajar, ternyata mulai lagi itu nggak seberat yang gue bayangin.", instructions: "Bahasa Indonesia santai, natural, seperti ngobrol ke teman." }) });
    if (!r.ok) throw new Error("Gagal membuat contoh suara: " + r.status);
    fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  }
  res.writeHead(200, { "content-type": "audio/mpeg" }); fs.createReadStream(f).pipe(res); return undefined;
});
on("GET", "/api/styles", () => styleCatalog());
// --- Memori per proyek ---
on("GET", "/api/projects/:id/memory", (_, q, { id }) => ({ items: listMemory(Number(id)), kinds: MEM_KINDS, stages: MEM_STAGES }));
on("POST", "/api/projects/:id/memory", (b, q, { id }) => addMemory(Number(id), { text: b.text, kind: b.kind, stage: b.stage, source: "manual" }));
on("POST", "/api/projects/:id/memory/learn", async (b, q, { id }) => ({ added: await learnFrom(Number(id), b.stage || "umum", b.text || "") }));
on("POST", "/api/memory/:id", (b, q, { id }) => { if (b.action === "delete") deleteMemory(Number(id)); else updateMemory(Number(id), b); return { ok: true }; });
// subtitle acuan per konten (.srt / .vtt / .txt / teks tempel)
on("POST", "/api/runs/:id/subtitle", (b, q, { id }) => {
  const raw = b.clear ? "" : String(b.text || "").trim();
  const naskah = b.clear ? "" : String(b.naskah || "").trim();
  const text = parseSubtitle(raw);
  if (!b.clear && text.split(" ").length < 3 && naskah.split(/s+/).length < 3) throw new Error("Isi subtitle / naskah kosong atau tidak terbaca");
  run("UPDATE runs SET subtitle_ref=?, naskah_ref=? WHERE id=?", raw, naskah, id);
  const cues = parseSrtCues(raw);
  const judged = cues ? judgeCues(cues, naskah) : null;
  return { ok: true, words: text ? text.split(" ").length : 0, cues: judged };
});
on("POST", "/api/subtitle/check", (b) => { const cues = parseSrtCues(b.text || ""); return { cues: cues ? judgeCues(cues, b.naskah || "") : null }; });
on("GET", "/api/readiness", () => readiness());
on("POST", "/api/projects/:id/test-notify", async (b, q, { id }) => {
  const p = get("SELECT * FROM projects WHERE id=?", id); const out = [];
  for (const t of targetsFor(p)) {
    if (t.tg?.chat) out.push("Telegram: " + await telegram(`Tes notifikasi proyek "${p.name}" dari Social Media Auto Agent Ai.`, t.tg, true).then(() => "terkirim").catch((e) => "gagal — " + e.message));
    if (t.wa?.phone && t.wa.provider !== "off") out.push("WhatsApp: " + await whatsapp(`Tes notifikasi proyek "${p.name}" dari Social Media Auto Agent Ai.`, true, t.wa).then(() => "terkirim").catch((e) => "gagal — " + e.message));
  }
  if (!out.length) throw new Error("Belum ada penerima notifikasi (proyek & umum kosong)");
  return { hasil: out };
});
on("POST", "/api/projects/:id/telegram-chatid", async (b, q, { id }) => {
  const p = get("SELECT * FROM projects WHERE id=?", id); const c = mergeConfig(p.config);
  const token = (b.token || c.notif_tg_token || getSettings().telegram_token || "").trim(); if (!token) throw new Error("Isi token bot Telegram dulu (di Pengaturan atau khusus proyek)");
  const r = await detectChatId(token); return r;
});
on("POST", "/api/test-whatsapp", async () => ({ ok: await whatsapp("Tes dari Social Media Auto Agent Ai: notifikasi WhatsApp tersambung.", true) }));
// --- Fase 4: Analis & Balas Komentar ---
on("GET", "/api/projects/:id/analytics", (_, q, { id }) => ({ media: mediaList(Number(id)), reports: reports(Number(id)) }));
on("POST", "/api/projects/:id/analytics/pull", async (_, q, { id }) => ({ hasil: await collect(Number(id)) }));
on("POST", "/api/projects/:id/analytics/report", async (_, q, { id }) => makeReport(Number(id)));
on("GET", "/api/projects/:id/comments", (_, q, { id }) => listComments(Number(id), q.get("status") || ""));
on("POST", "/api/projects/:id/comments/pull", async (b, q, { id }) => { const hasil = await fetchComments(Number(id)); const p = get("SELECT config FROM projects WHERE id=?", id); const draf = mergeConfig(p.config).reply_mode === "manual" ? 0 : await draftReplies(Number(id)); return { hasil, draf }; });
on("POST", "/api/comments/:id", async (b, q, { id }) => {
  const c = get("SELECT * FROM comments WHERE id=?", id); if (!c) throw new Error("Komentar tidak ada");
  if (b.action === "send" && b.reply !== undefined && c.reply && String(b.reply).trim() !== c.reply.trim()) learnFrom(c.project_id, "komentar", `Komentar penonton: "${c.text}"
AI menulis balasan: "${c.reply}"
Pemilik menggantinya jadi: "${b.reply}"
Pelajari selera gaya balasan pemilik.`).catch(() => {});
  if (b.reply !== undefined) run("UPDATE comments SET reply=? WHERE id=?", String(b.reply).slice(0, 2000), id);
  if (b.action === "send") await sendComment(Number(id));
  else if (b.action === "ignore") run("UPDATE comments SET status='ignored' WHERE id=?", id);
  else if (b.action === "redraft") { run("UPDATE comments SET status='new' WHERE id=?", id); await draftReplies(c.project_id, [Number(id)]); }
  return { ok: true };
});
on("GET", "/api/music", () => listTracks());
// --- distribusi ---
// Impor kredensial Google dari file client_secret_*.json (hasil tombol Download JSON di Google Cloud) — tanpa salin-tempel
on("POST", "/api/import-google", async () => {
  const os = await import("node:os");
  const dirs = [path.join(os.homedir(), "Downloads"), path.join(os.homedir(), "Desktop"), path.join(os.homedir(), "OneDrive", "Downloads")];
  const files = dirs.flatMap((d) => { try { return fs.readdirSync(d).filter((f) => /^client_secret.*.json$/i.test(f)).map((f) => path.join(d, f)); } catch { return []; } })
    .sort((x, y) => fs.statSync(y).mtimeMs - fs.statSync(x).mtimeMs);
  if (!files.length) throw new Error("File client_secret_….json belum ditemukan di folder Downloads. Klik tombol Download JSON di Google Cloud dulu.");
  const j = JSON.parse(fs.readFileSync(files[0], "utf8"));
  const c = j.web || j.installed;
  if (!c?.client_id || !c?.client_secret) throw new Error("Isi file tidak dikenali sebagai kredensial OAuth Google.");
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code: "uji-kredensial", client_id: c.client_id, client_secret: c.client_secret, redirect_uri: redirectUri("google"), grant_type: "authorization_code" }) });
  const t = await r.json();
  if (t.error === "invalid_client") throw new Error("Google menolak kredensial di file ini (invalid_client). Coba buat secret baru lalu Download JSON lagi.");
  setSettings({ google_client_id: c.client_id, google_client_secret: c.client_secret });
  const redirOk = (c.redirect_uris || []).includes(redirectUri("google"));
  return { ok: true, file: path.basename(files[0]), redirect_ok: redirOk };
});
// Ambil Client secret Google dari clipboard Windows (setelah user klik ikon salin di Google Cloud). Secret tidak dikembalikan ke browser; clipboard dikosongkan.
on("POST", "/api/import-google-clipboard", async () => {
  const { execFileSync } = await import("node:child_process");
  const clip = execFileSync("powershell.exe", ["-NoProfile", "-Command", "Get-Clipboard -Raw"], { encoding: "utf8", windowsHide: true }).trim();
  const m = clip.match(/GOCSPX-[A-Za-z0-9_-]{20,}/);
  if (!m) throw new Error("Clipboard tidak berisi Client secret Google (diawali GOCSPX-). Klik ikon salin di sebelah secret baru, lalu coba lagi.");
  const id = getSettings().google_client_id;
  if (!id) throw new Error("Client ID belum tersimpan.");
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code: "uji-kredensial", client_id: id, client_secret: m[0], redirect_uri: redirectUri("google"), grant_type: "authorization_code" }) });
  const t = await r.json();
  if (t.error === "invalid_client") throw new Error("Google menolak secret ini (invalid_client). Pastikan yang disalin adalah secret milik client OAuth tipe Desktop yang kamu buat.");
  setSettings({ google_client_secret: m[0] });
  execFileSync("powershell.exe", ["-NoProfile", "-Command", "Set-Clipboard -Value ' '"], { windowsHide: true });
  return { ok: true, google_check: t.error || "ok", tail: m[0].slice(-4) };
});
// Ambil App secret Meta dari clipboard (32 karakter heksadesimal), cek ke Meta, simpan, kosongkan clipboard
on("POST", "/api/import-meta-clipboard", async () => {
  const { execFileSync } = await import("node:child_process");
  const clip = execFileSync("powershell.exe", ["-NoProfile", "-Command", "Get-Clipboard -Raw"], { encoding: "utf8", windowsHide: true }).trim();
  const m = clip.match(/\b[a-f0-9]{32}\b/i);
  if (!m) throw new Error("Clipboard tidak berisi App secret Meta (32 karakter huruf a-f dan angka). Klik Tampilkan di Pengaturan aplikasi → Dasar, blok secret-nya, Ctrl+C, lalu coba lagi.");
  const id = getSettings().meta_app_id;
  const r = await fetch(`https://graph.facebook.com/oauth/access_token?client_id=${id}&client_secret=${m[0]}&grant_type=client_credentials`);
  const t = await r.json();
  if (!t.access_token) throw new Error("Meta menolak App secret ini: " + (t.error?.message || "tidak valid"));
  setSettings({ meta_app_secret: m[0] });
  execFileSync("powershell.exe", ["-NoProfile", "-Command", "Set-Clipboard -Value ' '"], { windowsHide: true });
  return { ok: true, tail: m[0].slice(-4) };
});
// API key OpenAI (sk-…) / Claude (sk-ant-…) dari clipboard: dicek ke penyedia, disimpan, clipboard dikosongkan — tanpa ditampilkan
on("POST", "/api/import-ai-clipboard", async () => {
  const { execFileSync } = await import("node:child_process");
  const clip = execFileSync("powershell.exe", ["-NoProfile", "-Command", "Get-Clipboard -Raw"], { encoding: "utf8", windowsHide: true }).trim();
  const ant = clip.match(/sk-ant-[A-Za-z0-9_\-]{20,}/);
  const oai = !ant && clip.match(/sk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_\-]{20,}/);
  if (!ant && !oai) throw new Error("Clipboard tidak berisi API key. Key OpenAI diawali 'sk-' dan key Claude diawali 'sk-ant-'. Klik tombol salin di halaman pembuatan key, lalu coba lagi.");
  const key = (ant || oai)[0];
  let r;
  if (ant) r = await fetch("https://api.anthropic.com/v1/models?limit=1", { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" }, signal: AbortSignal.timeout(20000) });
  else r = await fetch("https://api.openai.com/v1/models", { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(`${ant ? "Anthropic" : "OpenAI"} menolak key ini: ${j.error?.message || r.status}`); }
  setSettings(ant ? { anthropic_key: key } : { openai_key: key });
  execFileSync("powershell.exe", ["-NoProfile", "-Command", "Set-Clipboard -Value ' '"], { windowsHide: true });
  return { ok: true, provider: ant ? "Claude" : "OpenAI", tail: key.slice(-4) };
});
// Terima key langsung dari halaman resmi pembuatan key (bila clipboard diblokir). Hanya dari origin penyedia + harus lolos cek ke penyedia.
on("POST", "/api/receive-ai-key", async (b, q, _p, res, req) => {
  const origin = req?.headers?.origin || "";
  if (!/^https:\/\/(platform\.claude\.com|console\.anthropic\.com|platform\.openai\.com)$/.test(origin)) throw new Error("origin ditolak");
  const key = String(b.key || "").trim();
  const ant = /^sk-ant-[A-Za-z0-9_\-]{20,}$/.test(key), oai = !ant && /^sk-[A-Za-z0-9_\-]{20,}$/.test(key);
  if (!ant && !oai) throw new Error("format key salah");
  const r = ant ? await fetch("https://api.anthropic.com/v1/models?limit=1", { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" } })
    : await fetch("https://api.openai.com/v1/models", { headers: { authorization: `Bearer ${key}` } });
  if (!r.ok) throw new Error("key ditolak penyedia");
  setSettings(ant ? { anthropic_key: key } : { openai_key: key });
  return { ok: true };
});
on("GET", "/api/oauth-info", () => ({ redirect: { google: redirectUri("google"), meta: redirectUri("meta"), tiktok: redirectUri("tiktok") }, slots: DEFAULT_SLOTS }));
on("POST", "/api/accounts/:id/connect", (b, q, { id }) => ({ url: authUrl(Number(id)) }));
on("POST", "/api/accounts/:id/disconnect", (b, q, { id }) => { run("UPDATE accounts SET auth='{}' WHERE id=?", id); return { ok: true }; });
on("GET", "/api/projects/:id/posts", (_, q, { id }) => all(`SELECT po.*, a.handle FROM posts po LEFT JOIN accounts a ON a.id=po.account_id LEFT JOIN runs r ON r.id=po.run_id WHERE po.project_id=? ORDER BY po.scheduled_at DESC LIMIT 300`, id).map((p) => ({ ...p, topic: get("SELECT topic FROM runs WHERE id=?", p.run_id)?.topic || "" })));
on("POST", "/api/posts/:id", (b, q, { id }) => {
  const p = get("SELECT * FROM posts WHERE id=?", id); if (!p) throw new Error("Post tidak ada");
  if (b.action === "now") { run("UPDATE posts SET status='scheduled', scheduled_at=?, attempts=0 WHERE id=?", localISO(new Date()), id); publishPost(Number(id)); }
  else if (b.action === "cancel") run("UPDATE posts SET status='cancelled' WHERE id=?", id);
  else if (b.action === "retry") run("UPDATE posts SET status='scheduled', attempts=0, error='' WHERE id=?", id);
  else if (b.action === "time") { if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(b.at || "")) throw new Error("Format waktu salah"); run("UPDATE posts SET scheduled_at=?, status=CASE WHEN status IN ('failed','cancelled') THEN 'scheduled' ELSE status END WHERE id=?", b.at.slice(0, 16) + ":00", id); }
  else if (b.action === "caption") run("UPDATE posts SET caption=?, title=? WHERE id=?", String(b.caption ?? p.caption), String(b.title ?? p.title).slice(0, 95), id);
  return { ok: true };
});
on("POST", "/api/open-music", () => { const d = musicDir(); openInExplorer(d); return { ok: true, dir: d }; });
on("GET", "/api/apps-script", () => ({ code: APPS_SCRIPT }));
on("POST", "/api/test-sheets", async () => ({ ok: await pushSheet({ sheet: "Tes", header: ["Waktu", "Pesan"], rows: [[new Date().toLocaleString("id-ID"), "Social Media Auto Agent Ai tersambung"]] }) }));
on("POST", "/api/open-inbox", (b) => { const p = get("SELECT * FROM projects WHERE id=?", b.project_id); const d = inboxDir(p); openInExplorer(d); return { ok: true, dir: d }; });
on("GET", "/api/projects/:id/inbox", (_, q, { id }) => ({ dir: inboxDir(get("SELECT * FROM projects WHERE id=?", id)) }));
on("POST", "/api/open-folder", (b) => {
  const p = b.project_id ? get("SELECT * FROM projects WHERE id=?", b.project_id) : null;
  const dir = p ? projectDir(p) : getSettings().export_dir;
  fs.mkdirSync(dir, { recursive: true });
  openInExplorer(dir); return { ok: true, dir };
});

// --- proyek ---
on("GET", "/api/projects", (_, q) => {
  const s = `%${q.get("q") || ""}%`;
  return all(`SELECT p.id, p.name, p.niche, p.status,
      (SELECT COUNT(*) FROM runs r WHERE r.project_id=p.id AND r.status='waiting') waiting,
      (SELECT COUNT(*) FROM runs r WHERE r.project_id=p.id AND r.status IN ('queued','working')) active,
      (SELECT COUNT(*) FROM accounts a WHERE a.project_id=p.id) accounts
    FROM projects p WHERE p.name LIKE ? OR p.niche LIKE ? ORDER BY p.id DESC LIMIT 2000`, s, s);
});
on("POST", "/api/projects", (b) => {
  if (!b.name?.trim()) throw new Error("Nama proyek wajib diisi");
  const res = run("INSERT INTO projects(name, slug, niche, persona, audience, config, schedule) VALUES(?,?,?,?,?,?,?)",
    b.name.trim(), uniqueSlug(b.name), b.niche || "", b.persona || "", b.audience || "", JSON.stringify(defaultConfig()), JSON.stringify(defaultSchedule()));
  return { id: Number(res.lastInsertRowid) };
});
on("POST", "/api/projects/:id/duplicate", (b, q, { id }) => {
  const p = get("SELECT * FROM projects WHERE id=?", id); if (!p) throw new Error("Proyek tidak ada");
  // Duplikat = salin PENGATURAN saja (mode, editing, jadwal). Identitas, DNA, sumber, akun & konten TIDAK ikut — proyek baru bisa milik orang lain.
  const name = b.name || `${p.name} (salinan)`;
  const cfg = JSON.parse(p.config || "{}"); delete cfg.sheets_webhook; delete cfg.watch_dir; delete cfg.reply_style;
  const res = run("INSERT INTO projects(name, slug, niche, persona, audience, instructions, sources, config, schedule) VALUES(?,?,?,?,?,?,?,?,?)",
    name, uniqueSlug(name), "", "", "", "", "", JSON.stringify(cfg), JSON.stringify({ ...JSON.parse(p.schedule || "{}"), enabled: false, last_fired: "" }));
  return { id: Number(res.lastInsertRowid) };
});
on("GET", "/api/projects/:id", (_, q, { id }) => projOut(get("SELECT * FROM projects WHERE id=?", id)) || Promise.reject(new Error("Proyek tidak ada")));
on("PUT", "/api/projects/:id", (b, q, { id }) => {
  const p = get("SELECT * FROM projects WHERE id=?", id); if (!p) throw new Error("Proyek tidak ada");
  const f = {};
  for (const k of ["name", "niche", "persona", "audience", "instructions", "sources", "status"]) if (k in b) f[k] = String(b[k] ?? "");
  if (b.config) f.config = JSON.stringify(mergeConfig({ ...mergeConfig(p.config), ...b.config }));
  if (b.schedule) f.schedule = JSON.stringify({ ...defaultSchedule(), ...JSON.parse(p.schedule || "{}"), ...b.schedule });
  const keys = Object.keys(f);
  if (keys.length) run(`UPDATE projects SET ${keys.map((k) => `${k}=?`).join(",")} WHERE id=?`, ...keys.map((k) => f[k]), id);
  return { ok: true };
});
on("DELETE", "/api/projects/:id", (_, q, { id }) => { run("DELETE FROM projects WHERE id=?", id); return { ok: true }; });

// --- akun sosmed per proyek ---
on("GET", "/api/projects/:id/accounts", (_, q, { id }) => all("SELECT id, platform, handle, created_at, CASE WHEN json_extract(auth,'$.access_token') IS NOT NULL THEN 1 ELSE 0 END connected, json_extract(auth,'$.name') name FROM accounts WHERE project_id=?", id));
on("POST", "/api/projects/:id/accounts", (b, q, { id }) => {
  if (!PLATFORMS.includes(b.platform) || !b.handle?.trim()) throw new Error("Pilih platform & isi username");
  run("INSERT INTO accounts(project_id, platform, handle) VALUES(?,?,?)", id, b.platform, b.handle.trim().replace(/^@/, "")); return { ok: true };
});
on("DELETE", "/api/accounts/:id", (_, q, { id }) => { run("DELETE FROM accounts WHERE id=?", id); return { ok: true }; });

// --- konten (run) ---
on("GET", "/api/projects/:id/runs", (_, q, { id }) => all("SELECT * FROM runs WHERE project_id=? ORDER BY id DESC LIMIT 200", id));
on("POST", "/api/projects/:id/runs", (b, q, { id }) => {
  const n = Math.min(50, Math.max(1, Number(b.count) || 1));
  const topics = String(b.topics || "").split("\n").map((s) => s.trim()).filter(Boolean);
  const ids = [];
  for (let i = 0; i < Math.max(n, topics.length); i++) ids.push(engine.createRun(Number(id), topics[i] || "", "manual", b.engines || {}, b.steps || {}));
  return { ids };
});
on("GET", "/api/runs/waiting", () => all(`SELECT r.*, p.name project_name FROM runs r JOIN projects p ON p.id=r.project_id WHERE r.status IN ('waiting','failed') ORDER BY r.updated_at DESC LIMIT 200`));
on("GET", "/api/runs/:id", (_, q, { id }) => {
  const r = get("SELECT * FROM runs WHERE id=?", id); if (!r) throw new Error("Konten tidak ada");
  const outputs = all("SELECT * FROM outputs WHERE run_id=? ORDER BY stage, version", id).map((o) => ({ ...o, content: JSON.parse(o.content) }));
  const logs = all("SELECT * FROM logs WHERE run_id=? ORDER BY id DESC LIMIT 60", id);
  return { run: r, outputs, logs };
});
on("POST", "/api/runs/:id/approve", (b, q, { id }) => engine.approve(Number(id), b.content).then(() => ({ ok: true })));
on("POST", "/api/runs/:id/video", (b, q, { id }) => engine.changeTakeVideo(Number(id), b.path, b.audio));
on("POST", "/api/runs/:id/manual", (b, q, { id }) => engine.submitManual(Number(id), b.content).then(() => ({ ok: true })));
on("POST", "/api/runs/:id/regenerate", (b, q, { id }) => { engine.regenerate(Number(id), b.stage, b.feedback || ""); return { ok: true }; });
on("POST", "/api/runs/:id/action", (b, q, { id }) => { engine.setRunStatus(Number(id), b.action); return { ok: true }; });
on("DELETE", "/api/runs/:id", (_, q, { id }) => { run("DELETE FROM runs WHERE id=?", id); return { ok: true }; });
on("GET", "/api/logs", (_, q) => all("SELECT l.*, p.name project_name FROM logs l LEFT JOIN projects p ON p.id=l.project_id ORDER BY l.id DESC LIMIT 150"));

// Pratinjau file hasil (video/cover) — hanya dari folder ekspor
on("GET", "/api/file", (_, q, __, res, req) => {
  const f = path.resolve(q.get("path") || "");
  const base = path.resolve(getSettings().export_dir);
  // boleh: file di folder export, atau file media yang memang dipakai sebuah konten (mis. video rekaman take)
  const known = () => /\.(mp4|mov|m4v|mkv|webm|png|jpe?g|webp|srt)$/i.test(f) && !!get("SELECT 1 FROM outputs WHERE content LIKE ? LIMIT 1", "%" + JSON.stringify(f).slice(1, -1) + "%");
  if (!fs.existsSync(f) || !fs.statSync(f).isFile() || !(f.startsWith(base) || known())) throw new Error("File tidak boleh diakses");
  const size = fs.statSync(f).size, type = MIME[path.extname(f).toLowerCase()] || "application/octet-stream";
  const m = /bytes=(\d*)-(\d*)/.exec(req?.headers?.range || "");
  if (m) {
    const start = m[1] ? +m[1] : size - +m[2], end = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
    res.writeHead(206, { "content-type": type, "accept-ranges": "bytes", "content-range": `bytes ${start}-${end}/${size}`, "content-length": end - start + 1 });
    fs.createReadStream(f, { start, end }).pipe(res);
  } else {
    res.writeHead(200, { "content-type": type, "accept-ranges": "bytes", "content-length": size });
    fs.createReadStream(f).pipe(res);
  }
  return undefined;
});

// Penjaga API lokal: hanya dashboard ini sendiri (same-origin) atau program lokal (tanpa header browser) yang boleh memanggil /api.
// Mencegah website lain yang sedang dibuka di browser mengirim perintah ke localhost (CSRF / DNS rebinding).
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
function apiGuard(req, pathname) {
  if (!LOCAL_HOST.test(req.headers.host || "")) return "host ditolak";
  if (pathname === "/api/receive-ai-key") return null; // origin penyedia dicek di handler-nya sendiri
  const site = req.headers["sec-fetch-site"];
  if (site && site !== "same-origin" && site !== "none") return "permintaan lintas situs ditolak";
  const origin = req.headers.origin;
  if (origin && !LOCAL_ORIGIN.test(origin)) return "origin ditolak";
  if (req.method !== "GET" && req.method !== "HEAD") {
    const ct = String(req.headers["content-type"] || "");
    if (ct && !/^application\/json\b/i.test(ct)) return "content-type harus application/json";
  }
  return null;
}
function openInExplorer(dir) { execFile("explorer.exe", [String(dir)], { windowsHide: true }, () => {}); }

async function body(req) {
  const chunks = []; for await (const c of req) chunks.push(c);
  const s = Buffer.concat(chunks).toString();
  return s ? JSON.parse(s) : {};
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (req.method === "OPTIONS" && url.pathname === "/api/receive-ai-key") {
    res.writeHead(204, { "access-control-allow-origin": req.headers.origin || "*", "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type", "access-control-allow-private-network": "true" });
    return res.end();
  }
  if (url.pathname.startsWith("/api/")) {
    const deny = apiGuard(req, url.pathname);
    if (deny) { res.writeHead(403, { "content-type": "application/json" }); return res.end(JSON.stringify({ error: deny })); }
    const r = routes.find((r) => r.method === req.method && r.re.test(url.pathname));
    if (!r) { res.writeHead(404); return res.end("{}"); }
    try {
      const out = await r.fn(await body(req), url.searchParams, url.pathname.match(r.re).groups || {}, res, req);
      if (out === undefined) return;
      res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify(out));
    } catch (e) {
      res.writeHead(400, { "content-type": "application/json" }); res.end(JSON.stringify({ error: e.message }));
    }
    return;
  }
  const oa = url.pathname.match(/^\/oauth\/(google|meta|tiktok)\/callback\/?$/);
  if (oa) {
    let msg, ok = true;
    try { msg = await handleCallback(oa[1], url.searchParams); } catch (e) { msg = e.message; ok = false; }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    return res.end(`<!doctype html><meta charset="utf-8"><body style="background:#070A12;color:#F2E8DC;font:16px Segoe UI;display:grid;place-items:center;height:90vh"><div style="text-align:center"><h2 style="color:${ok ? "#F5B537" : "#E5636B"}">${ok ? "Berhasil" : "Gagal"}</h2><p>${msg.replace(/</g, "&lt;")}</p><p><a style="color:#F5B537" href="/#/inbox">Kembali ke dashboard</a></p></div>`);
  }
  const f = path.join(PUB, url.pathname === "/" ? "index.html" : path.normalize(url.pathname).replace(/^([/\\])+/, ""));
  if (!f.startsWith(PUB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end("404"); }
  res.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream", "cache-control": "no-cache" });
  fs.createReadStream(f).pipe(res);
});

engine.startEngine();
startWatcher();
startPublisher(() => engine.engineState() === "running");
startUpdater({ isIdle: () => engine.workingCount() === 0, notify: (t) => notify(t) });
on("GET", "/api/update", () => updateStatus());
on("POST", "/api/update/check", () => checkUpdate());
on("POST", "/api/update/apply", () => applyUpdate());
on("GET", "/api/version", () => ({ version: localVersion() }));
startAnalyst(() => engine.engineState() === "running");
startReplier(() => engine.engineState() === "running");
startReminders(notify);
server.listen(PORT, "127.0.0.1", () => console.log(`\n  Social Media Auto Agent Ai jalan → http://localhost:${PORT}\n`));
