// Penyimpanan lokal: SQLite bawaan Node (tanpa install). Satu file: data/omni.db
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "..");
export const DATA = path.join(ROOT, "data");
fs.mkdirSync(DATA, { recursive: true });

export const db = new DatabaseSync(path.join(DATA, "omni.db"));
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL, slug TEXT UNIQUE NOT NULL,
  niche TEXT DEFAULT '', persona TEXT DEFAULT '', audience TEXT DEFAULT '',
  instructions TEXT DEFAULT '', sources TEXT DEFAULT '',
  config TEXT DEFAULT '{}', schedule TEXT DEFAULT '{}',
  status TEXT DEFAULT 'active', created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  platform TEXT NOT NULL, handle TEXT NOT NULL, auth TEXT DEFAULT '{}',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  topic TEXT DEFAULT '', stage TEXT NOT NULL, status TEXT NOT NULL,
  note TEXT DEFAULT '', trigger TEXT DEFAULT 'manual',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS outputs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id INTEGER NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
  stage TEXT NOT NULL, version INTEGER NOT NULL,
  content TEXT NOT NULL, status TEXT DEFAULT 'draft', feedback TEXT DEFAULT '',
  source TEXT DEFAULT 'ai', created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER, run_id INTEGER, level TEXT, msg TEXT,
  at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS seen_files (
  path TEXT PRIMARY KEY, project_id INTEGER, run_id INTEGER, size INTEGER, at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ix_runs_status ON runs(status);
CREATE INDEX IF NOT EXISTS ix_runs_project ON runs(project_id);
CREATE INDEX IF NOT EXISTS ix_out_run ON outputs(run_id, stage);
CREATE INDEX IF NOT EXISTS ix_logs_proj ON logs(project_id, id);
`);

try { db.exec("ALTER TABLE runs ADD COLUMN engines TEXT DEFAULT '{}'"); } catch {} // mesin AI per tahap untuk konten ini

try { db.exec("ALTER TABLE runs ADD COLUMN steps TEXT DEFAULT '{}'"); } catch {} // tahap aktif khusus konten ini

try { db.exec("ALTER TABLE runs ADD COLUMN subtitle_ref TEXT DEFAULT ''"); } catch {} // subtitle acuan (.srt/.txt) dari pemilik
try { db.exec("ALTER TABLE runs ADD COLUMN naskah_ref TEXT DEFAULT ''"); } catch {} // naskah asli dari pemilik

export const all = (sql, ...p) => db.prepare(sql).all(...p);
export const get = (sql, ...p) => db.prepare(sql).get(...p);
export const run = (sql, ...p) => db.prepare(sql).run(...p);

const DEFAULT_SETTINGS = {
  engine_state: "stopped",
  auto_update: true,                // cek GitHub berkala, pasang versi baru saat mesin sedang tidak mengerjakan konten          // running | paused | stopped
  concurrency: "2",
  compute_mode: "local",            // local (Ollama) | cloud
  cloud_provider: "anthropic",      // anthropic | openai
  anthropic_key: "", anthropic_model: "claude-haiku-5-5", anthropic_effort: "low", // low | medium | high
  openai_key: "", openai_model: "gpt-4o-mini",
  ollama_url: "http://127.0.0.1:11434", ollama_model: "qwen3:4b",
  telegram_token: "", telegram_chat_id: "",
  export_dir: path.join(DATA, "export"),
  ffmpeg: "ffmpeg",
  whisper_model: "onnx-community/whisper-large-v3-turbo_timestamped",
  sheets_webhook: "",
  music_dir: path.join(DATA, "backsound"),
  google_client_id: "", google_client_secret: "",
  meta_app_id: "", meta_app_secret: "", meta_config_id: "", graph_version: "v23.0", youtube_privacy: "public", gpu_encode: "true",
  tiktok_client_key: "", tiktok_client_secret: "",
  wa_provider: "off", wa_phone: "", wa_apikey: "", wa_phone_id: "", wa_token: "",
};

export function getSettings() {
  const s = { ...DEFAULT_SETTINGS };
  for (const r of all("SELECT key, value FROM settings")) s[r.key] = r.value;
  return s;
}
export function setSettings(obj) {
  for (const [k, v] of Object.entries(obj)) {
    if (!(k in DEFAULT_SETTINGS)) continue;
    run("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", k, String(v ?? ""));
  }
}

export function log(project_id, run_id, level, msg) {
  run("INSERT INTO logs(project_id, run_id, level, msg) VALUES(?,?,?,?)", project_id ?? null, run_id ?? null, level, String(msg).slice(0, 2000));
  console.log(`[${level}] p${project_id ?? "-"} r${run_id ?? "-"} ${msg}`);
}
