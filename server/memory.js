// Memori per proyek: pelajaran yang diingat AI untuk SATU proyek saja (preferensi, larangan, fakta, gaya).
// Terisi otomatis dari catatan "Generate ulang" / "Revisi editing" pemilik, dan bisa ditambah/diedit manual.
// Tidak pernah dibaca proyek lain.
import { db, all, get, run, log } from "./db.js";
import { completeJSON } from "./ai.js";
import { mergeConfig } from "./stages.js";

db.exec(`
CREATE TABLE IF NOT EXISTS project_memory (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  kind TEXT DEFAULT 'preferensi', stage TEXT DEFAULT 'umum', text TEXT NOT NULL,
  source TEXT DEFAULT 'manual', active INTEGER DEFAULT 1, hits INTEGER DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ix_mem_proj ON project_memory(project_id, active);
`);

export const KINDS = { preferensi: "Preferensi", larangan: "Larangan", fakta: "Fakta tentang brand/pemilik", gaya: "Gaya bahasa & visual" };
export const MEM_STAGES = { umum: "Semua tahap", riset: "Riset & Hook", naskah: "Naskah", editing: "Editing", seo: "Caption", komentar: "Balas komentar" };
const norm = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
const overlap = (a, b) => { const A = new Set(norm(a).split(" ")), B = new Set(norm(b).split(" ")); let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.max(1, Math.min(A.size, B.size)); };

export function addMemory(projectId, { text, kind = "preferensi", stage = "umum", source = "manual" }) {
  text = String(text || "").trim().slice(0, 400);
  if (!text) throw new Error("Isi memori kosong");
  // gabung kalau mirip memori yang sudah ada (hindari dobel)
  const same = all("SELECT * FROM project_memory WHERE project_id=?", projectId).find((m) => overlap(m.text, text) >= 0.8);
  if (same) { run("UPDATE project_memory SET hits=hits+1, active=1, updated_at=CURRENT_TIMESTAMP WHERE id=?", same.id); return { id: same.id, merged: true }; }
  const r = run("INSERT INTO project_memory(project_id, kind, stage, text, source) VALUES(?,?,?,?,?)", projectId, KINDS[kind] ? kind : "preferensi", MEM_STAGES[stage] ? stage : "umum", text, source);
  return { id: Number(r.lastInsertRowid) };
}
export const listMemory = (projectId) => all("SELECT * FROM project_memory WHERE project_id=? ORDER BY active DESC, hits DESC, id DESC", projectId);
export function updateMemory(id, f) {
  const keys = ["text", "kind", "stage", "active"].filter((k) => k in f);
  if (keys.length) run(`UPDATE project_memory SET ${keys.map((k) => `${k}=?`).join(",")}, updated_at=CURRENT_TIMESTAMP WHERE id=?`, ...keys.map((k) => (k === "active" ? (f[k] ? 1 : 0) : String(f[k]))), id);
}
export const deleteMemory = (id) => run("DELETE FROM project_memory WHERE id=?", id);

// Blok memori untuk prompt agen (hanya proyek ini; filter per tahap)
export function memoryBlock(projectId, stage = null) {
  const rows = stage ? all("SELECT kind, stage, text FROM project_memory WHERE project_id=? AND active=1 AND (stage='umum' OR stage=?) ORDER BY hits DESC, id DESC LIMIT 40", projectId, stage) : all("SELECT kind, stage, text FROM project_memory WHERE project_id=? AND active=1 ORDER BY hits DESC, id DESC LIMIT 40", projectId);
  if (!rows.length) return "";
  return `MEMORI PROYEK INI (pelajaran dari koreksi pemilik sebelumnya — WAJIB dipatuhi, jangan ulangi kesalahan yang sama):\n` + rows.map((m) => `- [${KINDS[m.kind] || m.kind}] ${m.text}`).join("\n");
}

// Belajar otomatis dari catatan koreksi pemilik → 0–3 pelajaran umum yang berlaku untuk konten berikutnya
export async function learnFrom(projectId, stage, feedback, context = "") {
  feedback = String(feedback || "").trim();
  if (feedback.length < 6) return [];
  const p = get("SELECT * FROM projects WHERE id=?", projectId);
  if (!p) return [];
  const cfg = mergeConfig(p.config);
  try {
    const out = await completeJSON({
      projectConfig: cfg,
      system: "Kamu mengelola memori jangka panjang untuk satu proyek konten. Dari catatan koreksi pemilik, ambil HANYA pelajaran yang berlaku umum untuk konten-konten berikutnya (selera, larangan, fakta tentang brand/pemilik, gaya). Abaikan instruksi sekali pakai yang spesifik ke satu video (mis. 'potong detik 3-5', 'ganti kata X di detik 12'). Tulis singkat, jelas, dalam bahasa Indonesia.",
      user: `Tahap: ${MEM_STAGES[stage] || stage}\n${context ? `Konteks: ${context.slice(0, 600)}\n` : ""}Catatan pemilik:\n${feedback.slice(0, 2000)}\n\nMemori yang sudah ada:\n${listMemory(projectId).filter((m) => m.active).slice(0, 30).map((m) => "- " + m.text).join("\n") || "-"}\n\nBalas JSON: {"pelajaran":[{"teks":"maks 25 kata","jenis":"preferensi|larangan|fakta|gaya","berlaku":"umum|${Object.keys(MEM_STAGES).join("|")}"}]}  (array kosong kalau tidak ada yang berlaku umum)`,
    });
    const added = [];
    for (const l of (out.pelajaran || []).slice(0, 3)) {
      if (!l?.teks) continue;
      const r = addMemory(projectId, { text: l.teks, kind: l.jenis, stage: l.berlaku === "umum" ? "umum" : l.berlaku || stage, source: `otomatis · ${MEM_STAGES[stage] || stage}` });
      added.push({ ...r, text: l.teks });
    }
    if (added.length) log(projectId, null, "info", `Memori proyek bertambah: ${added.map((a) => a.text).join(" | ").slice(0, 300)}`);
    return added;
  } catch (e) { log(projectId, null, "warn", `Gagal menyimpan memori: ${e.message.slice(0, 150)}`); return []; }
}
