// Agen 5 · Distributor: upload via API resmi + antrean tayang + Smart Timing.
import fs from "node:fs";
import { spawn } from "node:child_process";
import { db, all, get, run, getSettings, log } from "./db.js";
import { freshAuth } from "./oauth.js";
import { mergeConfig } from "./stages.js";
import { notify } from "./notify.js";

db.exec(`CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id INTEGER REFERENCES runs(id) ON DELETE CASCADE, project_id INTEGER, account_id INTEGER,
  platform TEXT, scheduled_at TEXT, status TEXT DEFAULT 'scheduled', video TEXT, title TEXT, caption TEXT,
  cover_ms INTEGER DEFAULT 0, remote_id TEXT DEFAULT '', url TEXT DEFAULT '', error TEXT DEFAULT '', attempts INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP, posted_at TEXT
);
CREATE INDEX IF NOT EXISTS ix_posts_due ON posts(status, scheduled_at);`);

const gv = () => getSettings().graph_version || "v23.0";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function j(url, opt = {}) {
  const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(opt.timeout || 60000) });
  const t = await r.text();
  let d; try { d = JSON.parse(t); } catch { d = { raw: t }; }
  const err = d.error && (typeof d.error === "string" ? d.error : d.error.code !== "ok" ? d.error : null);
  if (!r.ok || err) throw new Error(err?.message || err?.code || err || `HTTP ${r.status}: ${t.slice(0, 300)}`);
  return { d, headers: r.headers };
}

// ---------- Smart Timing ----------
// Jam ramai default (WIB) dari pola umum audiens Indonesia — titik awal; ubah per proyek, nanti disetel Agen Analis dari data.
export const DEFAULT_SLOTS = {
  tiktok: ["12:00", "19:00", "21:00"],
  instagram: ["11:00", "19:30"],
  youtube: ["17:00", "20:00"],
  facebook: ["12:00", "19:00"],
};
export function nextSlot(accountId, platform, slots, from = new Date()) {
  const taken = new Set(all("SELECT scheduled_at FROM posts WHERE account_id=? AND status IN ('scheduled','approval','posting')", accountId).map((r) => r.scheduled_at.slice(0, 16)));
  const list = (slots?.length ? slots : DEFAULT_SLOTS[platform] || ["19:00"]).slice().sort();
  const earliest = new Date(from.getTime() + 15 * 60_000);
  for (let d = 0; d < 60; d++) {
    for (const hm of list) {
      const [h, m] = hm.split(":").map(Number);
      const t = new Date(from); t.setDate(t.getDate() + d); t.setHours(h, m, 0, 0);
      if (t < earliest) continue;
      const key = localISO(t).slice(0, 16);
      if (!taken.has(key)) return localISO(t);
    }
  }
  return localISO(earliest);
}
export function localISO(t) { const p = (n) => String(n).padStart(2, "0"); return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}T${p(t.getHours())}:${p(t.getMinutes())}:00`; }

// ---------- rencana posting dari hasil yang sudah disetujui ----------
export function planPosts({ project, run: r, approved, status }) {
  const cfg = mergeConfig(project.config);
  const video = approved.editing?.video_final;
  if (!video || !fs.existsSync(video)) throw new Error("Belum ada video final yang disetujui di tahap Editing.");
  const accounts = all("SELECT * FROM accounts WHERE project_id=?", project.id).filter((a) => cfg.platforms.includes(a.platform) && JSON.parse(a.auth || "{}").access_token);
  if (!accounts.length) throw new Error("Belum ada akun tersambung untuk platform tujuan proyek ini. Buka tab Akun Sosmed → Hubungkan.");
  const seo = approved.seo?.platform || {};
  const out = [];
  for (const a of accounts) {
    const p = seo[a.platform] || seo.semua || Object.values(seo)[0] || {};
    const tags = (p.hashtag || []).join(" ");
    const caption = [p.caption, tags].filter(Boolean).join("\n\n");
    const title = (p.judul || approved.naskah?.judul || r.topic || "").slice(0, 95);
    const when = cfg.post_now ? localISO(new Date(Date.now() + 60_000)) : nextSlot(a.id, a.platform, cfg.post_slots?.[a.platform]);
    const res = run("INSERT INTO posts(run_id, project_id, account_id, platform, scheduled_at, status, video, title, caption, cover_ms) VALUES(?,?,?,?,?,?,?,?,?,?)",
      r.id, project.id, a.id, a.platform, when, status, video, title, caption, Math.round((approved.editing?.cover_detik || 0) * 1000));
    out.push({ id: Number(res.lastInsertRowid), platform: a.platform, akun: "@" + a.handle, jadwal: when.replace("T", " ").slice(0, 16), status });
  }
  return out;
}

// ---------- uploader per platform ----------
async function uploadYouTube(post, auth) {
  const size = fs.statSync(post.video).size;
  const meta = {
    snippet: { title: post.title || "Video", description: post.caption, categoryId: "22", defaultLanguage: "id" },
    status: { privacyStatus: getSettings().youtube_privacy || "public", selfDeclaredMadeForKids: !!mergeConfig(get("SELECT config FROM projects WHERE id=?", post.project_id)?.config).made_for_kids },
  };
  const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST", headers: { authorization: `Bearer ${auth.access_token}`, "content-type": "application/json; charset=UTF-8", "x-upload-content-length": String(size), "x-upload-content-type": "video/mp4" },
    body: JSON.stringify(meta),
  });
  if (!init.ok) throw new Error(`YouTube init ${init.status}: ${(await init.text()).slice(0, 300)}`);
  const loc = init.headers.get("location");
  const up = await fetch(loc, { method: "PUT", headers: { "content-type": "video/mp4", "content-length": String(size) }, body: fs.readFileSync(post.video), signal: AbortSignal.timeout(30 * 60_000) });
  const d = await up.json();
  if (!up.ok) throw new Error(`YouTube upload ${up.status}: ${d.error?.message || ""}`);
  const want = getSettings().youtube_privacy || "public";
  const note = d.status?.privacyStatus !== want ? ` (status: ${d.status?.privacyStatus} — project Google yang belum diaudit dikunci privat)` : "";
  return { remote_id: d.id, url: `https://youtube.com/shorts/${d.id}`, note };
}

async function uploadInstagram(post, auth) {
  const size = fs.statSync(post.video).size;
  const base = `https://graph.facebook.com/${gv()}`;
  const { d: c } = await j(`${base}/${auth.ig_user_id}/media`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${auth.access_token}` },
    body: JSON.stringify({ media_type: "REELS", upload_type: "resumable", caption: post.caption, thumb_offset: post.cover_ms || 0 }) });
  const up = await fetch(`https://rupload.facebook.com/ig-api-upload/${gv()}/${c.id}`, { method: "POST", headers: { authorization: `OAuth ${auth.access_token}`, offset: "0", file_size: String(size) }, body: fs.readFileSync(post.video), signal: AbortSignal.timeout(30 * 60_000) });
  if (!up.ok) throw new Error(`Instagram upload ${up.status}: ${(await up.text()).slice(0, 300)}`);
  for (let i = 0; i < 60; i++) { // tunggu IG selesai memproses (maks ±10 menit)
    await sleep(10_000);
    const { d: s } = await j(`${base}/${c.id}?fields=status_code,status`, { headers: { authorization: `OAuth ${auth.access_token}` } });
    if (s.status_code === "FINISHED") break;
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`Instagram memproses gagal: ${s.status || s.status_code}`);
  }
  const { d: p } = await j(`${base}/${auth.ig_user_id}/media_publish`, { method: "POST", headers: { "content-type": "application/json", authorization: `OAuth ${auth.access_token}` }, body: JSON.stringify({ creation_id: c.id }) });
  let url = "";
  try { url = (await j(`${base}/${p.id}?fields=permalink`, { headers: { authorization: `OAuth ${auth.access_token}` } })).d.permalink; } catch {}
  return { remote_id: p.id, url };
}

async function uploadFacebook(post, auth) {
  const size = fs.statSync(post.video).size;
  const base = `https://graph.facebook.com/${gv()}/${auth.page_id}/video_reels`;
  const { d: s } = await j(`${base}?upload_phase=start&access_token=${auth.access_token}`, { method: "POST" });
  const up = await fetch(s.upload_url || `https://rupload.facebook.com/video-upload/${gv()}/${s.video_id}`, { method: "POST", headers: { authorization: `OAuth ${auth.access_token}`, offset: "0", file_size: String(size) }, body: fs.readFileSync(post.video), signal: AbortSignal.timeout(30 * 60_000) });
  if (!up.ok) throw new Error(`Facebook upload ${up.status}: ${(await up.text()).slice(0, 300)}`);
  const q = new URLSearchParams({ upload_phase: "finish", video_id: s.video_id, video_state: "PUBLISHED", description: post.caption, access_token: auth.access_token });
  await j(`${base}?${q}`, { method: "POST" });
  return { remote_id: s.video_id, url: `https://www.facebook.com/reel/${s.video_id}` };
}

async function uploadTikTok(post, auth) {
  const size = fs.statSync(post.video).size;
  const H = { authorization: `Bearer ${auth.access_token}`, "content-type": "application/json; charset=UTF-8" };
  const { d: ci } = await j("https://open.tiktokapis.com/v2/post/publish/creator_info/query/", { method: "POST", headers: H, body: "{}" });
  const opts = ci.data?.privacy_level_options || ["SELF_ONLY"];
  const privacy = opts.includes("PUBLIC_TO_EVERYONE") ? "PUBLIC_TO_EVERYONE" : opts[0];
  // aturan chunk TikTok: < 64 MB satu potong; selain itu 10 MB per potong, sisa digabung ke potongan terakhir
  const chunk = size < 64 * 1024 * 1024 ? size : 10 * 1024 * 1024;
  const count = size < 64 * 1024 * 1024 ? 1 : Math.floor(size / chunk);
  const { d } = await j("https://open.tiktokapis.com/v2/post/publish/video/init/", { method: "POST", headers: H, body: JSON.stringify({
    post_info: { title: post.caption.slice(0, 2200), privacy_level: privacy, disable_duet: false, disable_stitch: false, disable_comment: false, video_cover_timestamp_ms: post.cover_ms || 1000 },
    source_info: { source: "FILE_UPLOAD", video_size: size, chunk_size: chunk, total_chunk_count: count } }) });
  const buf = fs.readFileSync(post.video);
  for (let i = 0; i < count; i++) {
    const a = i * chunk, b = i === count - 1 ? size - 1 : a + chunk - 1;
    const r = await fetch(d.data.upload_url, { method: "PUT", headers: { "content-type": "video/mp4", "content-length": String(b - a + 1), "content-range": `bytes ${a}-${b}/${size}` }, body: buf.subarray(a, b + 1), signal: AbortSignal.timeout(20 * 60_000) });
    if (!r.ok && r.status !== 206) throw new Error(`TikTok upload potongan ${i + 1}: HTTP ${r.status}`);
  }
  let status = "";
  for (let i = 0; i < 40; i++) {
    await sleep(8000);
    const { d: s } = await j("https://open.tiktokapis.com/v2/post/publish/status/fetch/", { method: "POST", headers: H, body: JSON.stringify({ publish_id: d.data.publish_id }) });
    status = s.data?.status;
    if (status === "PUBLISH_COMPLETE") return { remote_id: s.data?.publicaly_available_post_id?.[0] || d.data.publish_id, url: "", note: privacy !== "PUBLIC_TO_EVERYONE" ? ` (privasi ${privacy} — aplikasi TikTok belum diaudit)` : "" };
    if (status === "FAILED") throw new Error(`TikTok gagal: ${s.data?.fail_reason || "tanpa alasan"}`);
  }
  return { remote_id: d.data.publish_id, url: "", note: ` (status terakhir: ${status || "diproses"})` };
}

const UPLOADERS = { youtube: uploadYouTube, instagram: uploadInstagram, facebook: uploadFacebook, tiktok: uploadTikTok };

// Instagram/Facebook menolak video ber-bitrate tinggi (>25 Mbps, "ProcessingFailedError"), file besar juga lambat diupload.
// Kalau bitrate > 16 Mbps → buat salinan siap-posting ±10 Mbps (file asli tidak diubah), disimpan di sebelahnya.
async function postReady(file, log = () => {}) {
  const st = fs.statSync(file);
  const dur = await new Promise((res) => { const p = spawn(getSettings().ffmpeg || "ffmpeg", ["-hide_banner", "-i", file], { windowsHide: true }); let e = ""; p.stderr.on("data", (d) => (e += d)); p.on("close", () => { const m = e.match(/Duration: (\d+):(\d+):([\d.]+)/); res(m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 0); }); });
  const mbps = dur ? (st.size * 8) / dur / 1e6 : 0;
  if (!dur || mbps <= 16) return file;
  const out = file.replace(/\.mp4$/i, "") + "_post.mp4";
  if (fs.existsSync(out) && fs.statSync(out).mtimeMs > st.mtimeMs) return out;
  log(`Video ${mbps.toFixed(0)} Mbps terlalu berat untuk platform — membuat salinan siap-posting ±10 Mbps…`);
  await new Promise((res, rej) => { const p = spawn(getSettings().ffmpeg || "ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", file, "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-maxrate", "10M", "-bufsize", "20M", "-pix_fmt", "yuv420p", "-profile:v", "high", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", out], { windowsHide: true }); let e = ""; p.stderr.on("data", (d) => (e += d)); p.on("close", (c) => (c ? rej(new Error("Gagal mengecilkan video: " + e.slice(-300))) : res())); });
  return out;
}

export async function publishPost(id) {
  const post = get("SELECT * FROM posts WHERE id=?", id);
  const acc = get("SELECT * FROM accounts WHERE id=?", post.account_id);
  const proj = get("SELECT * FROM projects WHERE id=?", post.project_id);
  run("UPDATE posts SET status='posting', attempts=attempts+1, error='' WHERE id=?", id);
  try {
    if (!acc) throw new Error("Akun sudah dihapus");
    if (!fs.existsSync(post.video)) throw new Error(`Video tidak ditemukan: ${post.video}`);
    post.video = await postReady(post.video, (m) => log(post.project_id, post.run_id, "info", m));
    const auth = await freshAuth(acc);
    log(post.project_id, post.run_id, "info", `Upload ${post.platform} @${acc.handle}…`);
    const res = await UPLOADERS[post.platform](post, auth);
    run("UPDATE posts SET status='posted', remote_id=?, url=?, posted_at=CURRENT_TIMESTAMP, error=? WHERE id=?", res.remote_id || "", res.url || "", (res.note || "").trim(), id);
    log(post.project_id, post.run_id, "info", `Terposting di ${post.platform} @${acc.handle} ${res.url || ""}${res.note || ""}`);
    notify(`📤 [${proj?.name}] Terposting di ${post.platform} @${acc.handle}: ${res.url || res.remote_id}${res.note || ""}`, proj);
  } catch (e) {
    const p2 = get("SELECT attempts FROM posts WHERE id=?", id);
    // terjemahkan error Meta yang membingungkan jadi langkah yang jelas
    const igProc = post.platform === "instagram" && /ProcessingFailedError|2207076|Media upload has failed/i.test(e.message);
    if (igProc && p2.attempts >= 3) e.message = `Server Instagram menolak memproses video ini (ProcessingFailedError). Akun & izin sudah benar — Instagram sering menolak Reels lewat API untuk video panjang (±30 dtk ke atas) pada akun/aplikasi tertentu. Solusi: upload video ini manual dari HP (file: ${post.video}), atau buat versi ≤ 30 detik khusus Instagram, lalu klik Coba lagi.`;
    const metaBlocked = /API access blocked|5258005/i.test(e.message);
    const metaPerm = /permission\(s\) must be granted|pages_read_engagement|pages_manage_posts|instagram_content_publish/i.test(e.message);
    if (metaBlocked) e.message = `Aplikasi Meta Developer kamu sedang DIBLOKIR/dibatasi oleh Meta, jadi semua akses API Instagram & Facebook ditolak. Buka developers.facebook.com → My Apps → aplikasimu → cek peringatan di Dasbor (Data Use Checkup / verifikasi / pelanggaran) lalu selesaikan, atau buat aplikasi baru dan isi ulang App ID & secret di Pengaturan. Setelah itu Hubungkan ulang akun.`;
    else if (metaPerm) e.message = `Izin akun ${post.platform} belum lengkap. Di developers.facebook.com → aplikasimu → Facebook Login for Business → Konfigurasi, centang izin: pages_show_list, pages_read_engagement, pages_manage_posts, business_management${post.platform === "instagram" ? ", instagram_basic, instagram_content_publish" : ""}. Lalu di tab Akun Sosmed klik "Hubungkan ulang" dan centang SEMUA halaman & akun Instagram saat diminta.`;
    const authErr = !metaBlocked && !metaPerm && /\b401\b|invalid authentication|invalid_token|access_token_invalid|OAuthException|session has expired|Error validating access token/i.test(e.message);
    if (authErr) e.message = `Login akun kedaluwarsa/tidak valid — buka tab Akun Sosmed lalu klik "Hubungkan ulang". (${e.message.slice(0, 200)})`;
    const retry = p2.attempts < 3 && !authErr && !/belum dihubungkan|tidak ditemukan|dihapus|unaudited|permission|izin/i.test(e.message);
    const later = localISO(new Date(Date.now() + p2.attempts * 10 * 60_000));
    run("UPDATE posts SET status=?, error=?, scheduled_at=CASE WHEN ? THEN ? ELSE scheduled_at END WHERE id=?", retry ? "scheduled" : "failed", e.message.slice(0, 800), retry ? 1 : 0, later, id);
    log(post.project_id, post.run_id, retry ? "warn" : "error", `Upload ${post.platform} gagal${retry ? ` (dicoba lagi ${later.slice(11, 16)})` : ""}: ${e.message}`);
    if (!retry) notify(`✖ [${proj?.name}] Upload ${post.platform} @${acc?.handle} gagal: ${e.message.slice(0, 300)}`, proj);
  }
}

// ---------- worker antrean ----------
const busy = new Set();
export function startPublisher(isRunning) {
  run("UPDATE posts SET status='scheduled' WHERE status='posting'");
  setInterval(() => {
    if (!isRunning()) return;
    const due = all("SELECT p.id, p.platform FROM posts p JOIN projects pr ON pr.id=p.project_id WHERE p.status='scheduled' AND p.scheduled_at<=? AND pr.status='active' ORDER BY p.scheduled_at LIMIT 10", localISO(new Date()));
    for (const p of due) {
      if (busy.has(p.platform)) continue; // satu upload per platform sekaligus
      busy.add(p.platform);
      publishPost(p.id).finally(() => busy.delete(p.platform));
    }
  }, 30_000);
}
