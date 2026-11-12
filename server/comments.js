// Agen 8 · Balas Komentar — tarik komentar baru, AI menyusun balasan sesuai persona,
// lalu (sesuai mode) langsung dikirim, menunggu persetujuan, atau kamu tulis sendiri.
import { db, all, get, run, getSettings, log } from "./db.js";
import { freshAuth } from "./oauth.js";
import { completeJSON } from "./ai.js";
import { mergeConfig } from "./stages.js";
import { notify } from "./notify.js";
import { contextFor, coreFor } from "./sources.js";
import { memoryBlock } from "./memory.js";

db.exec(`
CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  project_id INTEGER, platform TEXT, remote_id TEXT UNIQUE, media_id TEXT, media_title TEXT DEFAULT '',
  author TEXT DEFAULT '', text TEXT DEFAULT '', at TEXT,
  kategori TEXT DEFAULT '', status TEXT DEFAULT 'new', reply TEXT DEFAULT '', error TEXT DEFAULT '',
  replied_at TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ix_cm_proj ON comments(project_id, status);
`);

const gv = () => getSettings().graph_version || "v23.0";
async function j(url, opt = {}) {
  const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(30000) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) throw new Error(d.error?.message || `HTTP ${r.status}`);
  return d;
}
const add = (a, c) => run(`INSERT INTO comments(account_id, project_id, platform, remote_id, media_id, media_title, author, text, at) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(remote_id) DO UPDATE SET author=excluded.author WHERE comments.author IS NULL OR comments.author IN ('','pengguna IG')`,
  a.id, a.project_id, a.platform, c.remote_id, c.media_id, c.media_title || "", c.author, c.text, c.at).changes;

async function fetchYouTube(a, auth) {
  const h = { headers: { authorization: `Bearer ${auth.access_token}` } };
  const cid = auth.channel_id;
  const d = await j(`https://www.googleapis.com/youtube/v3/commentThreads?part=snippet,replies&allThreadsRelatedToChannelId=${cid}&maxResults=50&order=time`, h);
  let n = 0;
  const titles = {};
  for (const t of d.items || []) {
    const top = t.snippet.topLevelComment.snippet;
    if (top.authorChannelId?.value === cid) continue;
    if ((t.replies?.comments || []).some((r) => r.snippet.authorChannelId?.value === cid)) continue; // sudah dibalas
    titles[t.snippet.videoId] ??= get("SELECT title FROM media WHERE remote_id=?", t.snippet.videoId)?.title || "";
    n += add(a, { remote_id: "yt:" + t.snippet.topLevelComment.id, media_id: t.snippet.videoId, media_title: titles[t.snippet.videoId], author: String(top.authorDisplayName || "").replace(/^@/, ""), text: top.textOriginal, at: top.publishedAt });
  }
  return n;
}

async function fetchInstagram(a, auth) {
  const base = `https://graph.facebook.com/${gv()}`;
  const me = (auth.name || "").replace(/^@/, "").toLowerCase();
  const media = await j(`${base}/${auth.ig_user_id}/media?fields=id,caption,comments_count&limit=15&access_token=${auth.access_token}`);
  let n = 0;
  for (const m of (media.data || []).filter((x) => x.comments_count > 0)) {
    const cs = await j(`${base}/${m.id}/comments?fields=id,text,username,from,timestamp,replies{username}&limit=50&access_token=${auth.access_token}`);
    for (const c of cs.data || []) {
      if (c.username?.toLowerCase() === me) continue;
      if ((c.replies?.data || []).some((r) => r.username?.toLowerCase() === me)) continue;
      n += add(a, { remote_id: "ig:" + c.id, media_id: m.id, media_title: (m.caption || "").split("\n")[0].slice(0, 100), author: c.username || c.from?.username || "pengguna IG", text: c.text, at: c.timestamp });
    }
  }
  return n;
}
const FETCH = { youtube: fetchYouTube, instagram: fetchInstagram };

async function sendReply(cm) {
  const a = get("SELECT * FROM accounts WHERE id=?", cm.account_id);
  const auth = await freshAuth(a);
  const id = cm.remote_id.slice(3);
  if (cm.platform === "youtube") {
    const r = await fetch("https://www.googleapis.com/youtube/v3/comments?part=snippet", {
      method: "POST", headers: { authorization: `Bearer ${auth.access_token}`, "content-type": "application/json" },
      body: JSON.stringify({ snippet: { parentId: id, textOriginal: cm.reply } }), signal: AbortSignal.timeout(30000),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(r.status === 403 || /insufficient/i.test(d.error?.message || "") ? "Izin balas komentar YouTube belum diberikan — buka Akun Sosmed lalu Hubungkan ulang YouTube." : d.error?.message || `HTTP ${r.status}`);
    return;
  }
  if (cm.platform === "instagram") {
    await j(`https://graph.facebook.com/${gv()}/${id}/replies`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ message: cm.reply, access_token: auth.access_token }) });
    return;
  }
  throw new Error(`Balas komentar ${cm.platform} belum didukung`);
}

export async function sendComment(id) {
  const cm = get("SELECT * FROM comments WHERE id=?", id);
  if (!cm?.reply?.trim()) throw new Error("Balasan masih kosong");
  try {
    await sendReply(cm);
    run("UPDATE comments SET status='replied', error='', replied_at=CURRENT_TIMESTAMP WHERE id=?", id);
    log(cm.project_id, null, "info", `Komentar @${cm.author} (${cm.platform}) dibalas`);
  } catch (e) {
    run("UPDATE comments SET status='failed', error=? WHERE id=?", e.message.slice(0, 500), id);
    throw e;
  }
}

// AI menyusun balasan untuk komentar berstatus 'new'
export async function draftReplies(projectId, ids) {
  const p = get("SELECT * FROM projects WHERE id=?", projectId);
  const cfg = mergeConfig(p.config);
  const list = ids?.length ? all(`SELECT * FROM comments WHERE id IN (${ids.map(Number).join(",")})`) : all("SELECT * FROM comments WHERE project_id=? AND status='new' ORDER BY at LIMIT 20", projectId);
  if (!list.length) return 0;
  const system = `Kamu admin akun "${p.name}" yang membalas komentar penonton. Persona: ${p.persona || "-"}. Penonton: ${p.audience || "-"}. Bahasa: ${cfg.language}.
Gaya balasan: ${cfg.reply_style || "hangat, singkat (1-2 kalimat), personal, sebut hal spesifik dari komentarnya, boleh tanya balik"}.
Aturan: TANPA emoji, tanpa link, jangan menjanjikan hal yang tidak pasti, jangan mengarang fakta, jangan membalas spam/promosi.${cfg.banned_words ? " Kata terlarang: " + cfg.banned_words + "." : ""}
${coreFor(p.id, 5000)}
${memoryBlock(p.id, "komentar")}
${p.instructions ? "Instruksi brand:\n" + p.instructions.slice(0, 1500) : ""}`;
  const noEmoji = (s) => String(s || "").replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "").replace(/\s{2,}/g, " ").trim();
  let n = 0;
  const forceHuman = cfg.reply_mode !== "auto";
  // Satu komentar per panggilan: jauh lebih andal untuk model lokal kecil
  for (const c of list) {
    let r;
    try {
      r = await completeJSON({ projectConfig: cfg, engine: cfg.stage_engines?.komentar && cfg.stage_engines.komentar !== "project" ? cfg.stage_engines.komentar : cfg.reply_compute, system,
        user: `${contextFor(p.id, c.media_title + " " + c.text, 3000)}
Video: "${c.media_title || "-"}"
Komentar dari @${c.author}: "${c.text}"

Tulis balasan untuk komentar INI. Balas JSON: {"kategori":"pertanyaan|pujian|curhat|kritik|negatif|spam|tag_teman","balasan":"teks balasan, kosong kalau spam atau cuma tag teman","perlu_manusia":false}
perlu_manusia=true untuk kritik keras, isu sensitif (kesehatan mental berat, hukum, uang), atau kalau ragu.` });
    } catch (e) { log(p.id, null, "warn", `Susun balasan #${c.id} gagal: ${e.message}`); continue; }
    if (process.env.CM_DEBUG) console.log(c.id, JSON.stringify(r));
    const kat = String(r.kategori || "").toLowerCase();
    const reply = noEmoji(r.balasan);
    if (kat === "spam" || (kat === "tag_teman" && !reply) || /^(@[\w.]+\s*)+$/.test(c.text.trim())) { run("UPDATE comments SET status=?, kategori=? WHERE id=?", "ignored", kat || "tag_teman", c.id); continue; }
    const human = forceHuman || r.perlu_manusia === true || ["negatif", "kritik"].includes(kat) || !reply;
    run("UPDATE comments SET reply=?, kategori=?, status=? WHERE id=?", reply, kat, human ? "approval" : "ready", c.id);
    n++;
  }
  return n;
}

export async function fetchComments(projectId) {
  const accs = all(`SELECT * FROM accounts WHERE ${projectId ? "project_id=? AND" : ""} json_extract(auth,'$.access_token') IS NOT NULL`, ...(projectId ? [projectId] : []));
  const res = [];
  for (const a of accs) {
    if (!FETCH[a.platform]) continue;
    try { const auth = await freshAuth(a); res.push({ platform: a.platform, akun: a.handle, baru: await FETCH[a.platform](a, auth) }); }
    catch (e) { res.push({ platform: a.platform, akun: a.handle, error: e.message }); log(a.project_id, null, "warn", `Komentar ${a.platform}: ${e.message}`); }
  }
  return res;
}

export function listComments(projectId, status) {
  return all(`SELECT c.*, a.handle FROM comments c JOIN accounts a ON a.id=c.account_id WHERE c.project_id=? ${status ? "AND c.status=?" : ""} ORDER BY c.at DESC LIMIT 300`, projectId, ...(status ? [status] : []));
}

// Siklus: tiap 15 menit tarik → susun → kirim yang 'ready' (mode Full AI)
export function startReplier(isRunning) {
  setInterval(async () => {
    if (!isRunning()) return;
    for (const p of all("SELECT id, name, config FROM projects WHERE status='active'")) {
      const c = mergeConfig(p.config);
      if (c.reply_mode === "off") continue;
      try {
        const got = await fetchComments(p.id);
        const baru = got.reduce((s, x) => s + (x.baru || 0), 0);
        if (c.reply_mode !== "manual") await draftReplies(p.id);
        for (const r of all("SELECT id FROM comments WHERE project_id=? AND status='ready' LIMIT 10", p.id)) { await sendComment(r.id).catch(() => {}); await new Promise((ok) => setTimeout(ok, 4000)); }
        const wait = get("SELECT COUNT(*) n FROM comments WHERE project_id=? AND status IN ('approval','new')", p.id).n;
        if (baru && wait && c.notify.waiting) notify(`[${p.name}] ${baru} komentar baru, ${wait} menunggu kamu di tab Komentar.`, p);
      } catch (e) { log(p.id, null, "warn", `Agen Balas Komentar: ${e.message}`); }
    }
  }, 15 * 60_000);
}
