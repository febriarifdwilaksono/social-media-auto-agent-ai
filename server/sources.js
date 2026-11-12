// Pustaka Sumber & Konteks per proyek: upload file (bulk), link Google Drive (file / folder / Docs / Sheets / Slides), atau URL web.
// Teks diekstrak sekali lalu disimpan; agen mengambil potongan paling relevan dengan topik (hemat token).
import fs from "node:fs";
import path from "node:path";
import { db, all, get, run, log } from "./db.js";
import { projectDir } from "./exporter.js";

db.exec(`
CREATE TABLE IF NOT EXISTS sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT, kind TEXT, origin TEXT DEFAULT '', file TEXT DEFAULT '', mime TEXT DEFAULT '',
  text TEXT DEFAULT '', chars INTEGER DEFAULT 0, active INTEGER DEFAULT 1, error TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ix_src_proj ON sources(project_id);
`);
try { db.exec("ALTER TABLE sources ADD COLUMN role TEXT DEFAULT 'ref'"); } catch {} // dna = patokan utama (selalu dipakai penuh) | ref = referensi (diambil yang relevan)

const MAX_CHARS = 400_000; // per sumber
const TEXT_EXT = new Set([".txt", ".md", ".csv", ".tsv", ".json", ".srt", ".vtt", ".html", ".htm", ".xml", ".log", ".yaml", ".yml"]);

const mainPart = (h) => { const m = String(h).match(/<(article|main)[\s>][\s\S]*?<\/\1>/i) || String(h).match(/<div[^>]+id="(?:mw-content-text|content|main)"[\s\S]*$/i); return m ? m[0] : h; };
const stripHtml = (h) => mainPart(h).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<nav[\s\S]*?<\/nav>|<header[\s\S]*?<\/header>|<footer[\s\S]*?<\/footer>|<aside[\s\S]*?<\/aside>|<form[\s\S]*?<\/form>/gi, " ").replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>|<\/h\d>/gi, "\n")
  .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n\n").trim();

async function extract(buf, name, mime = "") {
  const ext = path.extname(name).toLowerCase();
  if (ext === ".pdf" || /pdf/.test(mime)) {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text } = await extractText(pdf, { mergePages: true });
    return text;
  }
  if (ext === ".docx" || /wordprocessingml/.test(mime)) {
    const mammoth = (await import("mammoth")).default;
    return (await mammoth.extractRawText({ buffer: buf })).value;
  }
  if (ext === ".html" || ext === ".htm" || /html/.test(mime)) return stripHtml(buf.toString("utf8"));
  if (TEXT_EXT.has(ext) || /^text\/|json|csv/.test(mime)) return buf.toString("utf8");
  throw new Error(`Jenis file ${ext || mime} belum didukung (pakai PDF, DOCX, TXT, MD, CSV, JSON, SRT, HTML, Google Docs/Sheets/Slides)`);
}

function srcDir(p) { const d = path.join(projectDir(p), "_SUMBER"); fs.mkdirSync(d, { recursive: true }); return d; }
const safeName = (n) => String(n).replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").slice(0, 120) || "file";

function save(p, { name, kind, origin = "", buf, mime = "", text = "", error = "", role = "ref" }) {
  let file = "";
  if (buf) { file = path.join(srcDir(p), `${Date.now()}_${safeName(name)}`); fs.writeFileSync(file, buf); }
  const t = String(text || "").replace(/\u0000/g, "").slice(0, MAX_CHARS);
  const r = run("INSERT INTO sources(project_id, name, kind, origin, file, mime, text, chars, error, role) VALUES(?,?,?,?,?,?,?,?,?,?)", p.id, name, kind, origin, file, mime, t, t.length, error, role === "dna" ? "dna" : "ref");
  return { id: Number(r.lastInsertRowid), name, chars: t.length, error };
}

// Upload dari laptop (bulk): [{name, type, data(base64)}]
export async function addFiles(projectId, files, role = "ref") {
  const p = get("SELECT * FROM projects WHERE id=?", projectId);
  const out = [];
  for (const f of files || []) {
    const buf = Buffer.from(f.data || "", "base64");
    try { out.push(save(p, { name: f.name, kind: "file", buf, mime: f.type, role, text: await extract(buf, f.name, f.type) })); }
    catch (e) { out.push(save(p, { name: f.name, kind: "file", buf, mime: f.type, role, error: e.message })); }
  }
  log(projectId, null, "info", `Sumber: ${out.length} file diunggah`);
  return out;
}

// ---------- Google Drive & URL ----------
const UA = { "user-agent": "Mozilla/5.0 SocialMediaAutoAgent" };
async function get200(url) {
  const r = await fetch(url, { headers: UA, redirect: "follow", signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} — pastikan link dibagikan "Siapa saja yang memiliki link"`);
  return r;
}
const fileName = (r, fallback) => {
  const cd = r.headers.get("content-disposition") || "";
  const m = cd.match(/filename\*=UTF-8''([^;]+)/i) || cd.match(/filename="?([^";]+)"?/i);
  return m ? decodeURIComponent(m[1]) : fallback;
};

async function driveFile(id) {
  let r = await get200(`https://drive.google.com/uc?export=download&id=${id}`);
  let type = r.headers.get("content-type") || "";
  if (/text\/html/.test(type)) { // file besar: halaman konfirmasi virus-scan
    const h = await r.text();
    const form = h.match(/action="([^"]+)"/)?.[1];
    if (!form) throw new Error("File Drive tidak bisa diunduh — pastikan dibagikan publik (Siapa saja yang memiliki link)");
    const params = [...h.matchAll(/name="([^"]+)" value="([^"]*)"/g)].map(([, k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
    r = await get200(form.replace(/&amp;/g, "&") + (form.includes("?") ? "&" : "?") + params);
    type = r.headers.get("content-type") || "";
  }
  const buf = Buffer.from(await r.arrayBuffer());
  return { name: fileName(r, `drive_${id}`), buf, mime: type };
}

async function driveFolder(id) {
  const h = await (await get200(`https://drive.google.com/embeddedfolderview?id=${id}#list`)).text();
  const items = [...h.matchAll(/<a href="https:\/\/(?:drive|docs)\.google\.com\/([^"]+)"[^>]*>[\s\S]*?<div class="flip-entry-title">([^<]+)<\/div>/g)].map(([, href, title]) => ({ href: "https://drive.google.com/" + href.replace(/&amp;/g, "&"), title }));
  if (!items.length) throw new Error("Folder kosong atau tidak publik — bagikan folder: Siapa saja yang memiliki link → Pelihat");
  return items;
}

async function fromLink(link) {
  const u = link.trim();
  let m;
  if ((m = u.match(/docs\.google\.com\/document\/d\/([\w-]+)/))) { const r = await get200(`https://docs.google.com/document/d/${m[1]}/export?format=txt`); return [{ name: fileName(r, "Google Doc").replace(/\.txt$/, ""), kind: "gdoc", text: await r.text(), mime: "text/plain" }]; }
  if ((m = u.match(/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/))) { const gid = u.match(/gid=(\d+)/)?.[1]; const r = await get200(`https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv${gid ? "&gid=" + gid : ""}`); return [{ name: fileName(r, "Google Sheet").replace(/\.csv$/, ""), kind: "gsheet", text: await r.text(), mime: "text/csv" }]; }
  if ((m = u.match(/docs\.google\.com\/presentation\/d\/([\w-]+)/))) { const r = await get200(`https://docs.google.com/presentation/d/${m[1]}/export/txt`); return [{ name: fileName(r, "Google Slides").replace(/\.txt$/, ""), kind: "gslides", text: await r.text(), mime: "text/plain" }]; }
  if ((m = u.match(/drive\.google\.com\/(?:drive\/(?:u\/\d+\/)?)?folders\/([\w-]+)/))) {
    const out = [];
    for (const it of await driveFolder(m[1])) {
      try { out.push(...(await fromLink(it.href)).map((x) => ({ ...x, name: x.name || it.title }))); }
      catch (e) { out.push({ name: it.title, kind: "drive", error: e.message }); }
    }
    return out;
  }
  if ((m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=download&)?id=)([\w-]+)/))) {
    const f = await driveFile(m[1]);
    return [{ ...f, kind: "drive", text: await extract(f.buf, f.name, f.mime) }];
  }
  if (/^https?:\/\//.test(u)) {
    const r = await get200(u);
    const type = r.headers.get("content-type") || "";
    const buf = Buffer.from(await r.arrayBuffer());
    const name = /html/.test(type) ? (buf.toString("utf8").match(/<title[^>]*>([^<]+)/i)?.[1]?.trim() || u) : fileName(r, path.basename(new URL(u).pathname) || u);
    return [{ name, kind: "url", buf: /html/.test(type) ? null : buf, mime: type, text: await extract(buf, /html/.test(type) ? "x.html" : name, type) }];
  }
  throw new Error("Bukan link yang dikenali");
}

// Bulk link: satu per baris
export async function addLinks(projectId, text, role = "ref") {
  const p = get("SELECT * FROM projects WHERE id=?", projectId);
  const links = String(text || "").split(/\s+/).map((s) => s.trim()).filter((s) => /^https?:\/\//.test(s));
  if (!links.length) throw new Error("Tidak ada link. Tempel link Google Drive / Docs / Sheets / web, satu per baris.");
  const out = [];
  for (const l of links) {
    try { for (const x of await fromLink(l)) out.push(save(p, { ...x, origin: l, role })); }
    catch (e) { out.push(save(p, { name: l, kind: "link", origin: l, role, error: e.message })); }
  }
  log(projectId, null, "info", `Sumber: ${links.length} link diproses`);
  return out;
}

export const listSources = (projectId) => all("SELECT id, name, kind, origin, chars, active, error, role, created_at FROM sources WHERE project_id=? ORDER BY id DESC", projectId);
export function removeSource(id) {
  const s = get("SELECT file FROM sources WHERE id=?", id);
  if (s?.file) try { fs.unlinkSync(s.file); } catch {}
  run("DELETE FROM sources WHERE id=?", id);
}
export const toggleSource = (id, active) => run("UPDATE sources SET active=? WHERE id=?", active ? 1 : 0, id);
export const setRole = (id, role) => run("UPDATE sources SET role=? WHERE id=?", role === "dna" ? "dna" : "ref", id);

// DNA Brand: patokan utama, SELALU disertakan penuh di semua agen (dipotong rata kalau melebihi anggaran)
export function coreFor(projectId, budget = 24000) {
  const srcs = all("SELECT name, text FROM sources WHERE project_id=? AND active=1 AND chars>0 AND role='dna' ORDER BY id", projectId);
  if (!srcs.length) return "";
  const total = srcs.reduce((s, x) => s + x.text.length, 0);
  const ratio = Math.min(1, budget / total);
  return `DNA BRAND & PATOKAN UTAMA DARI PEMILIK (WAJIB diikuti di atas segalanya: identitas, nilai, gaya bicara, data diri, contoh yang diinginkan, larangan). Kalau ada yang bertentangan dengan instruksi lain, ikuti DNA ini:
`
    + srcs.map((x) => `[${x.name}]
${ratio < 1 ? x.text.slice(0, Math.floor(x.text.length * ratio)) + " …" : x.text}`).join("\n---\n");
}
export async function refreshSource(id) {
  const s = get("SELECT * FROM sources WHERE id=?", id);
  if (!s?.origin) throw new Error("Hanya sumber dari link yang bisa diperbarui");
  const [x] = await fromLink(s.origin);
  run("UPDATE sources SET text=?, chars=?, error='' WHERE id=?", String(x.text || "").slice(0, MAX_CHARS), String(x.text || "").length, id);
}

// ---------- pengambilan konteks untuk agen ----------
const STOP = new Set("yang dan di ke dari untuk dengan ini itu atau juga ada tidak gue lo aku kamu kita mereka dia akan sudah bisa pada dalam karena jadi saja lagi apa the of to and a in is for on it that".split(" "));
const tokens = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));

export function contextFor(projectId, query = "", budget = 12000) {
  const srcs = all("SELECT id, name, text FROM sources WHERE project_id=? AND active=1 AND chars>0 AND COALESCE(role,'ref')!='dna'", projectId);
  if (!srcs.length) return "";
  const q = new Set(tokens(query));
  const chunks = [];
  for (const s of srcs) {
    const paras = s.text.split(/\n\s*\n|(?<=[.!?])\s{2,}/);
    let buf = "";
    for (const para of paras) {
      if ((buf + para).length > 1400 && buf) { chunks.push({ src: s.name, text: buf.trim() }); buf = ""; }
      buf += para + "\n";
    }
    if (buf.trim()) chunks.push({ src: s.name, text: buf.trim() });
  }
  // skor: kata kunci topik yang muncul; tanpa topik → ambil merata dari tiap sumber
  for (const [i, c] of chunks.entries()) {
    const t = tokens(c.text);
    c.score = q.size ? t.filter((w) => q.has(w)).length / Math.sqrt(t.length + 20) : 0;
    c.i = i;
  }
  const picked = [];
  let used = 0;
  const order = q.size ? [...chunks].sort((a, b) => b.score - a.score || a.i - b.i) : roundRobin(chunks);
  for (const c of order) {
    if (used + c.text.length > budget) continue;
    picked.push(c); used += c.text.length;
    if (used > budget * 0.95) break;
  }
  picked.sort((a, b) => a.i - b.i);
  return `REFERENSI TAMBAHAN PROYEK (${srcs.length} sumber: ${srcs.map((s) => s.name).slice(0, 15).join(", ")}${srcs.length > 15 ? ", …" : ""}). Jadikan rujukan utama; jangan mengarang di luar ini bila menyangkut fakta:\n`
    + picked.map((c) => `[${c.src}]\n${c.text}`).join("\n---\n");
}
function roundRobin(chunks) {
  const by = {}; for (const c of chunks) (by[c.src] ||= []).push(c);
  const lists = Object.values(by), out = [];
  for (let i = 0; lists.some((l) => l[i]); i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
}
