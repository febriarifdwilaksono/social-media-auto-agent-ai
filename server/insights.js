// Agen 7 · Analis & Auditor — tarik metrik semua video akun (bukan cuma yang diupload dari sini),
// simpan snapshot, lalu AI membuat laporan: apa yang berhasil, apa yang kurang, dan ide berikutnya.
import fs from "node:fs";
import path from "node:path";
import { db, all, get, run, getSettings, log } from "./db.js";
import { freshAuth } from "./oauth.js";
import { completeJSON } from "./ai.js";
import { mergeConfig } from "./stages.js";
import { projectDir } from "./exporter.js";
import { notify } from "./notify.js";

db.exec(`
CREATE TABLE IF NOT EXISTS media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  project_id INTEGER, platform TEXT, remote_id TEXT, title TEXT DEFAULT '', url TEXT DEFAULT '',
  published_at TEXT, duration_sec REAL DEFAULT 0, privacy TEXT DEFAULT '',
  views INTEGER DEFAULT 0, likes INTEGER DEFAULT 0, comments INTEGER DEFAULT 0, shares INTEGER DEFAULT 0, saves INTEGER DEFAULT 0, reach INTEGER DEFAULT 0,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(account_id, remote_id)
);
CREATE TABLE IF NOT EXISTS media_snap (media_id INTEGER, at TEXT DEFAULT CURRENT_TIMESTAMP, views INTEGER, likes INTEGER, comments INTEGER, shares INTEGER, saves INTEGER);
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT, project_id INTEGER, content TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

const gv = () => getSettings().graph_version || "v23.0";
async function j(url, opt = {}) {
  const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(30000) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) throw new Error(d.error?.message || `HTTP ${r.status}`);
  return d;
}
const isoDur = (s = "") => { const m = s.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/) || []; return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0); };

function upsert(a, m) {
  run(`INSERT INTO media(account_id, project_id, platform, remote_id, title, url, published_at, duration_sec, privacy, views, likes, comments, shares, saves, reach, updated_at)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
       ON CONFLICT(account_id, remote_id) DO UPDATE SET title=excluded.title, url=excluded.url, privacy=excluded.privacy, views=excluded.views, likes=excluded.likes,
       comments=excluded.comments, shares=excluded.shares, saves=excluded.saves, reach=excluded.reach, updated_at=CURRENT_TIMESTAMP`,
    a.id, a.project_id, a.platform, m.remote_id, m.title || "", m.url || "", m.published_at || "", m.duration_sec || 0, m.privacy || "",
    m.views || 0, m.likes || 0, m.comments || 0, m.shares || 0, m.saves || 0, m.reach || 0);
  const id = get("SELECT id FROM media WHERE account_id=? AND remote_id=?", a.id, m.remote_id).id;
  run("INSERT INTO media_snap(media_id, views, likes, comments, shares, saves) VALUES(?,?,?,?,?,?)", id, m.views || 0, m.likes || 0, m.comments || 0, m.shares || 0, m.saves || 0);
}

async function pullYouTube(a, auth) {
  const h = { headers: { authorization: `Bearer ${auth.access_token}` } };
  const ch = await j("https://www.googleapis.com/youtube/v3/channels?part=contentDetails&mine=true", h);
  const up = ch.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!up) return 0;
  const pl = await j(`https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=${up}`, h);
  const ids = (pl.items || []).map((i) => i.contentDetails.videoId);
  if (!ids.length) return 0;
  const v = await j(`https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails,status&id=${ids.join(",")}`, h);
  for (const x of v.items || []) upsert(a, {
    remote_id: x.id, title: x.snippet.title, url: `https://youtube.com/shorts/${x.id}`, published_at: x.snippet.publishedAt,
    duration_sec: isoDur(x.contentDetails.duration), privacy: x.status.privacyStatus,
    views: +x.statistics.viewCount || 0, likes: +x.statistics.likeCount || 0, comments: +x.statistics.commentCount || 0,
  });
  return v.items?.length || 0;
}

async function pullInstagram(a, auth) {
  const base = `https://graph.facebook.com/${gv()}`;
  const list = await j(`${base}/${auth.ig_user_id}/media?fields=id,caption,media_type,media_product_type,timestamp,like_count,comments_count,permalink&limit=50&access_token=${auth.access_token}`);
  let insightsOK = true;
  for (const m of list.data || []) {
    const row = { remote_id: m.id, title: (m.caption || "").split("\n")[0].slice(0, 120), url: m.permalink, published_at: m.timestamp, likes: m.like_count || 0, comments: m.comments_count || 0 };
    if (insightsOK) {
      try {
        const metric = m.media_type === "VIDEO" || m.media_product_type === "REELS" ? "views,reach,saved,shares" : "reach,saved,shares";
        const ins = await j(`${base}/${m.id}/insights?metric=${metric}&access_token=${auth.access_token}`);
        for (const x of ins.data || []) {
          const val = x.values?.[0]?.value ?? x.total_value?.value ?? 0;
          if (x.name === "views") row.views = val; if (x.name === "reach") row.reach = val;
          if (x.name === "saved") row.saves = val; if (x.name === "shares") row.shares = val;
        }
      } catch (e) {
        if (/permission|instagram_manage_insights|\(#10\)|\(#200\)/i.test(e.message)) { insightsOK = false; log(a.project_id, null, "warn", `IG insights belum diizinkan (perlu izin instagram_manage_insights) — hanya like & komentar yang ditarik`); }
      }
    }
    upsert(a, row);
  }
  return list.data?.length || 0;
}

const PULL = { youtube: pullYouTube, instagram: pullInstagram };

export async function collect(projectId) {
  const accs = all(`SELECT * FROM accounts WHERE ${projectId ? "project_id=? AND" : ""} json_extract(auth,'$.access_token') IS NOT NULL`, ...(projectId ? [projectId] : []));
  const res = [];
  for (const a of accs) {
    if (!PULL[a.platform]) continue;
    try { const auth = await freshAuth(a); const n = await PULL[a.platform](a, auth); res.push({ platform: a.platform, akun: a.handle, video: n }); }
    catch (e) { res.push({ platform: a.platform, akun: a.handle, error: e.message }); log(a.project_id, null, "warn", `Analis: tarik metrik ${a.platform} gagal: ${e.message}`); }
  }
  return res;
}

export function mediaList(projectId) {
  return all(`SELECT m.*, a.handle, (SELECT views FROM media_snap s WHERE s.media_id=m.id AND s.at<=datetime('now','-1 day') ORDER BY s.at DESC LIMIT 1) views_kemarin
              FROM media m JOIN accounts a ON a.id=m.account_id WHERE m.project_id=? ORDER BY m.published_at DESC LIMIT 200`, projectId);
}

const txt = (x) => (typeof x === "string" ? x : Object.values(x || {}).join(" — "));
const er = (m) => (m.views ? ((m.likes + m.comments + m.shares + m.saves) / m.views) * 100 : 0);

export async function makeReport(projectId) {
  const p = get("SELECT * FROM projects WHERE id=?", projectId);
  const cfg = mergeConfig(p.config);
  const rows = mediaList(projectId);
  if (!rows.length) throw new Error("Belum ada data video. Klik 'Tarik data sekarang' dulu (akun harus tersambung).");
  const table = rows.slice(0, 40).map((m) => `- [${m.platform}] "${m.title}" | ${m.published_at?.slice(0, 10)} | ${m.duration_sec ? Math.round(m.duration_sec) + "dtk | " : ""}views ${m.views} | like ${m.likes} | komen ${m.comments} | share ${m.shares} | save ${m.saves} | ER ${er(m).toFixed(1)}%${m.privacy && m.privacy !== "public" ? " | " + m.privacy : ""}`).join("\n");
  const noViews = [...new Set(rows.map((m) => m.platform))].filter((pl) => rows.filter((m) => m.platform === pl && m.privacy !== "private").every((m) => !m.views));
  const prev = get("SELECT content FROM reports WHERE project_id=? ORDER BY id DESC LIMIT 1", projectId);
  const content = await completeJSON({
    projectConfig: cfg, engine: cfg.stage_engines?.analis,
    system: `Kamu Analis & Auditor konten video pendek untuk brand "${p.name}" (niche: ${p.niche || "-"}; penonton: ${p.audience || "-"}). Jujur, berbasis angka di data, tanpa mengarang metrik. Bahasa: ${cfg.language}. Tanpa emoji.`,
    user: `Data video terbaru:\n${table}\n${noViews.map((pl) => `CATATAN: views ${pl} belum tersedia (izin metrik belum diberikan). JANGAN simpulkan akun privat atau sepi; nilai performa ${pl} dari like & komentar.`).join("\n")}\nVideo berstatus private/unlisted adalah tes, abaikan.\n\n${prev ? "Laporan sebelumnya (cek apakah rekomendasinya berhasil):\n" + prev.content.slice(0, 1500) + "\n\n" : ""}Balas JSON:
{"ringkasan":"2-3 kalimat kondisi akun","angka":{"total_views":0,"rata_er_persen":0,"video_terbaik":"judul"},
"yang_berhasil":["pola yang terbukti, sebut judul & angkanya"],"yang_kurang":["pola yang lemah + kenapa"],
"audit":["temuan teknis: durasi, hook, jam tayang, konsistensi, caption"],
"rekomendasi":["3-5 aksi konkret minggu ini"],"ide_berikutnya":[{"judul":"","alasan":"berdasarkan data apa"}]}`,
  });
  const r = run("INSERT INTO reports(project_id, content) VALUES(?,?)", projectId, JSON.stringify(content));
  try {
    const dir = path.join(projectDir(p), "_LAPORAN");
    fs.mkdirSync(dir, { recursive: true });
    const L = (t, a) => (a?.length ? `\n## ${t}\n` + a.map((x) => `- ${txt(x)}`).join("\n") + "\n" : "");
    fs.writeFileSync(path.join(dir, `laporan_${new Date().toISOString().slice(0, 10)}.md`),
      `# Laporan Analis — ${p.name}\n${new Date().toLocaleString("id-ID")}\n\n${content.ringkasan || ""}\n` + L("Yang berhasil", content.yang_berhasil) + L("Yang kurang", content.yang_kurang) + L("Audit", content.audit) + L("Rekomendasi", content.rekomendasi) + L("Ide berikutnya", content.ide_berikutnya));
  } catch {}
  log(projectId, null, "info", "Laporan Analis dibuat");
  notify(`[${p.name}] Laporan Analis siap.\n${content.ringkasan || ""}\n\nRekomendasi:\n${(content.rekomendasi || []).slice(0, 3).map((x) => "- " + txt(x)).join("\n")}`, p);
  return { id: Number(r.lastInsertRowid), ...content };
}

export function reports(projectId) {
  return all("SELECT * FROM reports WHERE project_id=? ORDER BY id DESC LIMIT 12", projectId).map((r) => ({ ...r, content: JSON.parse(r.content) }));
}

// Dipakai Agen Riset: pelajaran terbaru dari data
export function latestLesson(projectId) {
  const r = get("SELECT content FROM reports WHERE project_id=? ORDER BY id DESC LIMIT 1", projectId);
  if (!r) return "";
  const c = JSON.parse(r.content);
  return [c.yang_berhasil?.length && "Terbukti berhasil: " + c.yang_berhasil.map(txt).join("; "), c.yang_kurang?.length && "Kurang berhasil: " + c.yang_kurang.map(txt).join("; "), c.rekomendasi?.length && "Rekomendasi analis: " + c.rekomendasi.map(txt).join("; ")].filter(Boolean).join("\n");
}

// Tarik data tiap 3 jam; laporan mingguan sesuai hari/jam di config proyek
export function startAnalyst(isRunning) {
  let lastPull = 0;
  setInterval(async () => {
    if (!isRunning()) return;
    const now = new Date();
    if (Date.now() - lastPull > 3 * 3600_000) { lastPull = Date.now(); collect().catch(() => {}); }
    const hhmm = now.toTimeString().slice(0, 5), day = now.getDay() || 7, key = now.toISOString().slice(0, 10);
    for (const p of all("SELECT id, config FROM projects WHERE status='active'")) {
      const c = mergeConfig(p.config);
      if (!c.analyst_weekly || day !== Number(c.analyst_day) || hhmm !== c.analyst_time) continue;
      if (get("SELECT 1 FROM reports WHERE project_id=? AND date(created_at,'localtime')=?", p.id, key)) continue;
      collect(p.id).then(() => makeReport(p.id)).catch((e) => log(p.id, null, "warn", `Laporan mingguan gagal: ${e.message}`));
    }
  }, 60_000);
}
