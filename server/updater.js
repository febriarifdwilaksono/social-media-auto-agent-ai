// Update otomatis dari GitHub.
// Aplikasi yang di-clone dari repo GitHub mengecek versi terbaru (branch main) berkala.
// Update = git pull (fast-forward) + npm install bila dependensi berubah + restart (start.bat menjalankan ulang).
// Folder data/ (database, API key, akun, hasil video) di-.gitignore → TIDAK PERNAH tersentuh update.
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { ROOT, getSettings, setSettings } from "./db.js";

const git = (args, timeout = 60000) => new Promise((res, rej) => execFile("git", args, { cwd: ROOT, windowsHide: true, timeout }, (e, out, err) => (e ? rej(new Error((err || e.message).trim().slice(0, 400))) : res(out.trim()))));
const npm = () => new Promise((res, rej) => execFile(process.platform === "win32" ? "npm.cmd" : "npm", ["install", "--omit=dev", "--no-audit", "--no-fund"], { cwd: ROOT, windowsHide: true, shell: process.platform === "win32", timeout: 600000 }, (e, o, er) => (e ? rej(new Error((er || e.message).slice(-400))) : res(o))));
export const localVersion = () => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version; } catch { return "0.0.0"; } };
const newer = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) > (y[i] || 0)) return true; if ((x[i] || 0) < (y[i] || 0)) return false; } return false; };

let state = { checked_at: null, current: localVersion(), latest: null, behind: 0, available: false, notes: [], error: null, updating: false, repo: null };

export async function checkUpdate() {
  state.current = localVersion();
  try {
    if (!fs.existsSync(path.join(ROOT, ".git"))) throw new Error("Folder aplikasi ini bukan hasil clone GitHub — update otomatis tidak aktif. Install ulang dengan git clone dari repo.");
    state.repo = (await git(["remote", "get-url", "origin"]).catch(() => "")).replace(/https:\/\/[^@]+@/, "https://");
    const branch = (await git(["rev-parse", "--abbrev-ref", "HEAD"])) || "main";
    await git(["fetch", "--quiet", "origin", branch]);
    state.behind = Number(await git(["rev-list", "--count", `HEAD..origin/${branch}`])) || 0;
    try { state.latest = JSON.parse(await git(["show", `origin/${branch}:package.json`])).version; } catch { state.latest = state.current; }
    state.notes = state.behind ? (await git(["log", "--pretty=format:%s", `HEAD..origin/${branch}`, "-n", "15"])).split("\n").filter(Boolean) : [];
    state.available = state.behind > 0;
    state.error = null;
  } catch (e) { state.error = e.message; state.available = false; }
  state.checked_at = new Date().toISOString();
  return { ...state };
}
export const updateStatus = () => ({ ...state, auto: getSettings().auto_update !== false });

export async function applyUpdate({ restart = true } = {}) {
  if (state.updating) throw new Error("Update sedang berjalan");
  state.updating = true;
  try {
    const dirty = await git(["status", "--porcelain", "--untracked-files=no"]);
    if (dirty) throw new Error("Ada file aplikasi yang diubah manual di laptop ini, update dibatalkan supaya tidak menimpa:\n" + dirty.slice(0, 300));
    const before = await git(["rev-parse", "HEAD"]);
    const lockBefore = fs.existsSync(path.join(ROOT, "package-lock.json")) ? fs.readFileSync(path.join(ROOT, "package-lock.json"), "utf8") : "";
    await git(["pull", "--ff-only", "--quiet"], 180000);
    const after = await git(["rev-parse", "HEAD"]);
    const lockAfter = fs.existsSync(path.join(ROOT, "package-lock.json")) ? fs.readFileSync(path.join(ROOT, "package-lock.json"), "utf8") : "";
    if (lockAfter !== lockBefore) await npm();
    setSettings({ last_update: { from: before.slice(0, 7), to: after.slice(0, 7), version: localVersion(), at: new Date().toISOString() } });
    state = { ...state, current: localVersion(), behind: 0, available: false, notes: [] };
    // restart: start.bat menjalankan ulang server otomatis setelah proses keluar
    if (restart && before !== after) setTimeout(() => process.exit(0), 1500);
    return { ok: true, changed: before !== after, version: localVersion() };
  } finally { state.updating = false; }
}

// cek berkala (tiap 6 jam) — kalau auto_update hidup & mesin sedang tidak mengerjakan konten → update sendiri
export function startUpdater({ isIdle = () => true, notify = null } = {}) {
  const tick = async () => {
    const s = await checkUpdate();
    if (!s.available) return;
    if (getSettings().auto_update !== false && isIdle()) {
      try { const r = await applyUpdate(); if (r.changed && notify) notify(`Social Media Auto Agent Ai diperbarui ke versi ${r.version}. Aplikasi memulai ulang otomatis.`).catch?.(() => {}); } catch (e) { state.error = e.message; }
    }
  };
  setTimeout(tick, 20000);
  setInterval(tick, 6 * 3600 * 1000);
}
