// Mesin estafet: antrean, Start/Pause/Stop, gerbang persetujuan, generate ulang, dan penjadwal.
import fs from "node:fs";
import path from "node:path";
import { all, get, run, getSettings, setSettings, log } from "./db.js";
import { STAGES, nextStage, mergeConfig, activeStages, firstStage, nextActive } from "./stages.js";
import { AGENTS } from "./agents.js";
import { resolveCompute } from "./ai.js";
import { learnFrom } from "./memory.js";
import { exportStage, runDir } from "./exporter.js";
import { syncIdeas, syncRun } from "./sheets.js";
import { notify } from "./notify.js";

const WAIT_ON_ERROR = new Set(["take", "upload"]); // upload: belum ada akun tersambung → tunggu manusia // tahap yang memang butuh tangan manusia
const stageName = (id) => STAGES.find((s) => s.id === id)?.name || id;
const working = new Set();

const touch = (id, fields) => {
  const keys = Object.keys(fields);
  run(`UPDATE runs SET ${keys.map((k) => `${k}=?`).join(",")}, updated_at=CURRENT_TIMESTAMP WHERE id=?`, ...keys.map((k) => fields[k]), id);
};

export function engineState() { return getSettings().engine_state; }
export function setEngineState(state) {
  setSettings({ engine_state: state });
  if (state === "stopped") {
    // Stop = hentikan antrean. Yang sedang dikerjakan AI dibiarkan selesai, lalu tidak lanjut.
    run("UPDATE runs SET status='stopped', note='Dihentikan (Stop)' WHERE status='queued'");
  }
  log(null, null, "info", `Mesin: ${state}`);
}

function latestOutput(runId, stage, status) {
  return get(`SELECT * FROM outputs WHERE run_id=? AND stage=? ${status ? "AND status=?" : ""} ORDER BY version DESC LIMIT 1`, runId, stage, ...(status ? [status] : []));
}
function approvedMap(runId) {
  const m = {};
  for (const s of STAGES) { const o = latestOutput(runId, s.id, "approved"); if (o) m[s.id] = JSON.parse(o.content); }
  return m;
}
function nextVersion(runId, stage) { return (get("SELECT MAX(version) v FROM outputs WHERE run_id=? AND stage=?", runId, stage)?.v || 0) + 1; }

function saveOutput(r, p, stage, content, status, source = "ai") {
  const version = nextVersion(r.id, stage);
  run("INSERT INTO outputs(run_id, stage, version, content, status, source) VALUES(?,?,?,?,?,?)", r.id, stage, version, JSON.stringify(content), status, source);
  try { exportStage(p, r, stage, version, content); } catch (e) { log(p.id, r.id, "warn", `Ekspor gagal: ${e.message}`); }
  if (stage === "riset") syncIdeas(p, r, content);
  return version;
}

function onApproved(r, stage, content) {
  if (stage === "riset" && !r.topic) {
    const t = content.ideas?.[content.pilihan ?? 0]?.judul;
    if (t) { touch(r.id, { topic: t }); r.topic = t; }
  }
  if (stage === "upload") run("UPDATE posts SET status='scheduled' WHERE run_id=? AND status='approval'", r.id);
  const p = get("SELECT * FROM projects WHERE id=?", r.project_id);
  try { syncRun(p, r, stageName(stage), approvedMap(r.id), runDir(p, r)); } catch {}
}

async function advance(r, p, cfg, fromStage) {
  const n = nextActive(fromStage, activeStages(cfg, get("SELECT steps FROM runs WHERE id=?", r.id)?.steps));
  if (!n) {
    touch(r.id, { status: "done", note: "Selesai" });
    log(p.id, r.id, "info", "Konten selesai semua tahap");
    if (cfg.notify.done) notify(`✔ [${p.name}] "${r.topic || "konten #" + r.id}" selesai semua tahap.`, p);
    return;
  }
  touch(r.id, { stage: n, status: "queued", note: "" });
}

async function process(r) {
  const p = get("SELECT * FROM projects WHERE id=?", r.project_id);
  const cfg = mergeConfig(p.config);
  const stage = r.stage;
  // mesin AI per tahap: override konten ini > pengaturan proyek > mesin proyek/umum
  let runEng = {}; try { runEng = JSON.parse(r.engines || "{}"); } catch {}
  const engines = { ...(cfg.stage_engines || {}), ...Object.fromEntries(Object.entries(runEng).filter(([, v]) => v && v !== "project")) };
  if (engines[stage] && engines[stage] !== "project") cfg.compute = engines[stage];
  cfg.engines = engines;
  cfg.stage_now = stage;
  if (runEng.take_mode) cfg.take = runEng.take_mode;
  // Take dengan Video AI tidak menunggu tangan manusia (mode manual dianggap "AI + cek kamu")
  // Upload mode manual = mesin tetap menyusun jadwal per akun, tapi TIDAK tayang sebelum kamu cek & setujui (jam bisa diubah)
  const mode = (stage === "take" && ["ai_video", "avatar"].includes(cfg.take) && (cfg.modes.take || "manual") === "manual") || (stage === "upload" && (cfg.modes.upload || "manual") === "manual") ? "hybrid" : cfg.modes[stage] || "hybrid";
  if (mode === "manual" && !r.force_ai) {
    touch(r.id, { status: "waiting", note: `Menunggu kamu mengisi tahap "${stageName(stage)}" secara manual` });
    if (cfg.notify.waiting) notify(`⏸ [${p.name}] "${r.topic || "#" + r.id}" menunggu input manual: ${stageName(stage)}.`, p);
    return;
  }
  touch(r.id, { status: "working", note: `${stageName(stage)} sedang dikerjakan AI…` });
  const rejected = latestOutput(r.id, stage);
  const previous = rejected && rejected.status === "rejected" ? JSON.parse(rejected.content) : null;
  const ctx = { project: p, cfg, run: r, prev: approvedMap(r.id), previous, feedback: previous ? rejected.feedback : "", versionNo: nextVersion(r.id, stage) };
  try {
    log(p.id, r.id, "info", `Mulai ${stageName(stage)} (${mode}, mesin ${resolveCompute(cfg).mode}${cfg.engines?.guidebook && stage === "naskah" ? `, guidebook: ${cfg.engines.guidebook}` : ""})`);
    const content = await AGENTS[stage](ctx);
    // Kalau selama AI bekerja user menekan Stop untuk run ini, simpan hasil tapi jangan lanjut.
    const now = get("SELECT status FROM runs WHERE id=?", r.id);
    const autoOK = mode === "auto";
    saveOutput(r, p, stage, content, autoOK ? "approved" : "draft");
    if (now?.status === "stopped") return;
    if (autoOK) { onApproved(r, stage, content); await advance(r, p, cfg, stage); }
    else {
      touch(r.id, { status: "waiting", note: `Cek hasil "${stageName(stage)}": Setujui, Edit, atau Generate ulang` });
      if (cfg.notify.waiting) notify(`👀 [${p.name}] Hasil ${stageName(stage)} siap dicek: "${r.topic || "#" + r.id}".`, p);
    }
  } catch (e) {
    if (WAIT_ON_ERROR.has(stage)) {
      touch(r.id, { status: "waiting", note: e.message });
      if (cfg.notify.waiting) notify(`⏸ [${p.name}] ${stageName(stage)}: ${e.message}`, p);
    } else {
      touch(r.id, { status: "failed", note: e.message });
      log(p.id, r.id, "error", `${stageName(stage)} gagal: ${e.message}`);
      if (cfg.notify.failed) notify(`✖ [${p.name}] ${stageName(stage)} gagal: ${e.message}`, p);
    }
  }
}

// ---------- aksi dari dashboard ----------
export function createRun(projectId, topic = "", trigger = "manual", engines = {}, steps = {}) {
  const p = get("SELECT config FROM projects WHERE id=?", projectId);
  const start = firstStage(activeStages(mergeConfig(p?.config), steps));
  const res = run("INSERT INTO runs(project_id, topic, stage, status, trigger, engines, steps) VALUES(?,?,?,?,?,?,?)", projectId, topic, start, "queued", trigger, JSON.stringify(engines || {}), JSON.stringify(steps || {}));
  log(projectId, Number(res.lastInsertRowid), "info", `Konten baru dibuat (${trigger})${topic ? `: ${topic}` : ""}`);
  return Number(res.lastInsertRowid);
}

export function approve(runId, editedContent) {
  const r = get("SELECT * FROM runs WHERE id=?", runId);
  const p = get("SELECT * FROM projects WHERE id=?", r.project_id);
  const cfg = mergeConfig(p.config);
  const draft = latestOutput(runId, r.stage);
  let content;
  if (editedContent !== undefined) { content = editedContent; saveOutput(r, p, r.stage, content, "approved", "edit"); }
  else if (draft && draft.status === "draft") { run("UPDATE outputs SET status='approved' WHERE id=?", draft.id); content = JSON.parse(draft.content); }
  else throw new Error("Tidak ada hasil untuk disetujui di tahap ini");
  onApproved(r, r.stage, content);
  log(p.id, r.id, "info", `${stageName(r.stage)} disetujui`);
  return advance(r, p, cfg, r.stage);
}

export function submitManual(runId, content) {
  const r = get("SELECT * FROM runs WHERE id=?", runId);
  const p = get("SELECT * FROM projects WHERE id=?", r.project_id);
  saveOutput(r, p, r.stage, content, "approved", "manual");
  onApproved(r, r.stage, content);
  log(p.id, r.id, "info", `${stageName(r.stage)} diisi manual`);
  return advance(r, p, mergeConfig(p.config), r.stage);
}

export function regenerate(runId, stage, feedback = "") {
  const r = get("SELECT * FROM runs WHERE id=?", runId);
  const st = stage || r.stage;
  const last = latestOutput(runId, st);
  if (last) run("UPDATE outputs SET status='rejected', feedback=? WHERE id=?", feedback, last.id);
  touch(runId, { stage: st, status: "queued", note: "Generate ulang" + (feedback ? `: ${feedback.slice(0, 80)}` : "") });
  r.force_ai = true;
  forceAI.add(runId);
  log(r.project_id, runId, "info", `Generate ulang ${stageName(st)}${feedback ? ` — ${feedback}` : ""}`);
  if (feedback) learnFrom(r.project_id, st, feedback, r.topic || "").catch(() => {});
}
const forceAI = new Set(); // generate ulang di tahap manual = minta AI sekali

export function setRunStatus(runId, action) {
  const r = get("SELECT * FROM runs WHERE id=?", runId);
  if (action === "stop") touch(runId, { status: "stopped", note: "Dihentikan" });
  else if (action === "resume") touch(runId, { status: "queued", note: "" });
  else if (action === "retry") touch(runId, { status: "queued", note: "Coba lagi" });
  else if (action === "ai") { forceAI.add(runId); touch(runId, { status: "queued", note: "Minta AI mengerjakan" }); }
  log(r.project_id, runId, "info", `Run: ${action}`);
}

// ---------- loop ----------
async function tick() {
  if (engineState() !== "running") return;
  const max = Math.max(1, Number(getSettings().concurrency) || 1);
  const free = max - working.size;
  if (free <= 0) return;
  const ids = [...working];
  const q = all(`SELECT r.* FROM runs r JOIN projects p ON p.id=r.project_id
                 WHERE r.status='queued' AND p.status='active' ${ids.length ? `AND r.id NOT IN (${ids.join(",")})` : ""}
                 ORDER BY r.id LIMIT ?`, free);
  for (const r of q) {
    working.add(r.id);
    if (forceAI.delete(r.id)) r.force_ai = true;
    process(r).catch((e) => log(r.project_id, r.id, "error", e.message)).finally(() => working.delete(r.id));
  }
}

function scheduleTick() {
  const now = new Date();
  const hhmm = now.toTimeString().slice(0, 5);
  const day = now.getDay() || 7; // 1=Senin … 7=Minggu
  const key = `${now.toISOString().slice(0, 10)} ${hhmm}`;
  for (const p of all("SELECT id, name, schedule FROM projects WHERE status='active'")) {
    let s; try { s = JSON.parse(p.schedule || "{}"); } catch { continue; }
    if (!s.enabled || !(s.days || []).includes(day) || !(s.times || []).includes(hhmm) || s.last_fired === key) continue;
    s.last_fired = key;
    run("UPDATE projects SET schedule=? WHERE id=?", JSON.stringify(s), p.id);
    createRun(p.id, "", "jadwal");
  }
}

export function startEngine() {
  run("UPDATE runs SET status='queued', note='Dilanjutkan setelah aplikasi dibuka ulang' WHERE status='working'");
  setInterval(() => tick().catch((e) => console.error(e)), 1500);
  setInterval(() => { try { scheduleTick(); } catch (e) { console.error(e); } }, 20_000);
  scheduleTick();
}
export const workingCount = () => working.size;

// Ganti path video rekaman (mis. salah tempel path) tanpa mengulang dari awal → editing dijalankan ulang
export function changeTakeVideo(runId, p, audio) {
  const raw = String(p || "").trim().replace(/^["']|["']$/g, "");
  const au = String(audio || "").trim().replace(/^["']|["']$/g, "");
  if (!raw) throw new Error("Isi path video");
  if (!fs.existsSync(raw)) throw new Error(`File / folder tidak ditemukan: ${raw}`);
  if (au && !fs.existsSync(au)) throw new Error(`File audio VO tidak ditemukan: ${au}`);
  let vp = raw, srt = "";
  if (fs.statSync(raw).isDirectory()) {
    const files = fs.readdirSync(raw);
    const vids = files.filter((f) => /\.(mp4|mov|mkv|m4v|webm)$/i.test(f));
    if (!vids.length) throw new Error(`Folder tidak berisi file video (.mp4/.mov): ${raw}`);
    const hasAudio = au || files.some((f) => /\.(mp3|wav|m4a|aac|flac|ogg|opus)$/i.test(f));
    // konten VO: folder = kumpulan klip footage (semua dipakai). Tanpa VO: ambil video terbesar.
    if (!hasAudio) vp = vids.map((f) => path.join(raw, f)).sort((a, b) => fs.statSync(b).size - fs.statSync(a).size)[0];
    const s = files.find((f) => /\.srt$/i.test(f)); if (s) srt = path.join(raw, s);
  }
  if (srt && !(get("SELECT subtitle_ref FROM runs WHERE id=?", runId)?.subtitle_ref || "").trim()) { run("UPDATE runs SET subtitle_ref=? WHERE id=?", fs.readFileSync(srt, "utf8"), runId); log(get("SELECT project_id FROM runs WHERE id=?", runId).project_id, runId, "info", `SRT di folder dipakai sebagai subtitle acuan: ${srt}`); }
  if (!fs.existsSync(vp)) throw new Error(`File tidak ditemukan: ${vp} — cek lagi path-nya (klik kanan file → Copy as path)`);
  const r = get("SELECT * FROM runs WHERE id=?", runId);
  const o = latestOutput(runId, "take");
  if (!o) throw new Error("Tahap take belum punya hasil");
  const c = JSON.parse(o.content); const old = c.video_path; c.video_path = vp;
  if (au) c.audio_path = au; else delete c.audio_path;
  run("UPDATE outputs SET content=? WHERE id=?", JSON.stringify(c), o.id);
  log(r.project_id, runId, "info", `Path video diganti: ${old || "-"} → ${vp}${au ? ` · audio VO: ${au}` : ""}`);
  const order = STAGES.map((s) => s.id ?? s);
  if (order.indexOf(r.stage) > order.indexOf("take")) {
    if (r.stage === "editing" && r.status !== "done") touch(runId, { status: "queued", note: "Path video diganti — editing diulang" });
    else regenerate(runId, "editing", "Path video rekaman diganti");
    return { rerun: true };
  }
  return { rerun: false };
}
