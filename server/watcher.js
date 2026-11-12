// Sensor folder (pengganti n8n): tiap proyek punya folder "_MASUKKAN_VIDEO" di folder hasilnya
// (+ folder pantauan tambahan, mis. folder Google Drive). Video baru yang ukurannya sudah stabil
// otomatis dipasangkan ke konten yang sedang menunggu Take, atau dibuatkan konten baru mulai dari Take.
import fs from "node:fs";
import path from "node:path";
import { all, get, run, log } from "./db.js";
import { mergeConfig } from "./stages.js";
import { projectDir } from "./exporter.js";
import { createRun, submitManual } from "./engine.js";

const VIDEO = /\.(mov|mp4|m4v|mkv|webm|avi)$/i;
const sizes = new Map(); // path -> size terakhir (tunggu 2 putaran sama = file selesai disalin)

export const inboxDir = (p) => {
  const d = path.join(projectDir(p), "_MASUKKAN_VIDEO");
  fs.mkdirSync(d, { recursive: true });
  return d;
};

function scanProject(p) {
  const cfg = mergeConfig(p.config);
  if (!cfg.watch) return;
  const dirs = [inboxDir(p)];
  if (cfg.watch_dir && fs.existsSync(cfg.watch_dir)) dirs.push(cfg.watch_dir);
  for (const dir of dirs) {
    let names = [];
    try { names = fs.readdirSync(dir); } catch { continue; }
    for (const n of names) {
      if (!VIDEO.test(n)) continue;
      const f = path.join(dir, n);
      if (get("SELECT 1 FROM seen_files WHERE path=?", f)) continue;
      let st; try { st = fs.statSync(f); } catch { continue; }
      if (!st.isFile() || st.size === 0) continue;
      if (sizes.get(f) !== st.size) { sizes.set(f, st.size); continue; } // masih disalin
      sizes.delete(f);
      // pasangkan ke konten paling lama yang menunggu Take, kalau tidak ada buat baru
      let r = get("SELECT * FROM runs WHERE project_id=? AND stage='take' AND status='waiting' ORDER BY id LIMIT 1", p.id);
      let runId = r?.id;
      if (!runId) {
        runId = createRun(p.id, path.parse(n).name.replace(/[_-]+/g, " "), "folder");
        run("UPDATE runs SET stage='take', status='waiting' WHERE id=?", runId);
      }
      run("INSERT INTO seen_files(path, project_id, run_id, size) VALUES(?,?,?,?)", f, p.id, runId, st.size);
      log(p.id, runId, "info", `Sensor folder: video baru terdeteksi → ${n}`);
      submitManual(runId, { video_path: f, sumber: "sensor folder" }).catch((e) => log(p.id, runId, "error", e.message));
    }
  }
}

export function startWatcher() {
  const tick = () => {
    for (const p of all("SELECT * FROM projects WHERE status='active'")) {
      try { scanProject(p); } catch (e) { log(p.id, null, "warn", `Sensor folder: ${e.message}`); }
    }
  };
  setInterval(tick, 8000);
  setTimeout(tick, 2000);
}
