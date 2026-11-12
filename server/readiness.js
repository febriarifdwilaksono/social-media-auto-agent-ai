// Cek Kesiapan: satu daftar sederhana "apa yang sudah siap & apa yang perlu kamu lakukan".
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { all, get, getSettings } from "./db.js";
import { freshAuth } from "./oauth.js";
import { mergeConfig } from "./stages.js";

const item = (grup, nama, ok, info, aksi = "", wajib = true) => ({ grup, nama, ok, info, aksi, wajib });

export async function readiness() {
  const s = getSettings();
  const out = [];

  // Mesin AI
  let ollama = false;
  try { const r = await fetch(`${s.ollama_url.replace(/\/$/, "")}/api/tags`, { signal: AbortSignal.timeout(4000) }); const j = await r.json(); ollama = (j.models || []).some((m) => m.name === s.ollama_model || m.name.startsWith(s.ollama_model)); } catch {}
  out.push(item("Mesin AI", "Lokal (Ollama)", ollama, ollama ? `Model ${s.ollama_model} siap` : `Ollama tidak jalan atau model ${s.ollama_model} belum ada`, ollama ? "" : "Buka aplikasi Ollama di laptop", s.compute_mode === "local"));
  out.push(item("Mesin AI", "OpenAI (ChatGPT)", !!s.openai_key, s.openai_key ? `Key tersimpan · model ${s.openai_model}` : "API key belum diisi", s.openai_key ? "" : "Pengaturan → Mesin AI → API key OpenAI", s.compute_mode === "openai"));
  out.push(item("Mesin AI", "Claude (Cloud AI)", !!s.anthropic_key, s.anthropic_key ? `Key tersimpan · model ${s.anthropic_model}` : "API key belum diisi", s.anthropic_key ? "" : "Pengaturan → Mesin AI → API key Anthropic", s.compute_mode === "anthropic"));
  const usesReply = all("SELECT config FROM projects WHERE status='active'").map((p) => mergeConfig(p.config)).filter((c) => c.reply_mode !== "off");
  const replyLocal = usesReply.some((c) => { const e = c.reply_compute !== "project" ? c.reply_compute : c.compute !== "global" ? c.compute : s.compute_mode; return e === "local" || e === "cloud" && !s.anthropic_key; });
  if (replyLocal) out.push(item("Mesin AI", "Mesin untuk balas komentar", false, "Balasan komentar masih pakai AI lokal — sering tidak nyambung / mengarang", "Mode & Toggle → Mesin AI untuk balasan → OpenAI atau Claude", false));

  // Alat video
  const ff = spawnSync(s.ffmpeg || "ffmpeg", ["-version"], { encoding: "utf8", timeout: 8000 });
  out.push(item("Editing video", "ffmpeg", ff.status === 0, ff.status === 0 ? (ff.stdout.split("\n")[0] || "").slice(0, 60) : "ffmpeg tidak ditemukan", ff.status === 0 ? "" : "Pasang ffmpeg atau isi path-nya di Pengaturan"));
  const hf = path.join(process.env.HF_HOME || path.join(os.homedir(), ".cache", "huggingface"));
  const nm = path.resolve(import.meta.dirname, "..", "node_modules", "@huggingface", "transformers", ".cache");
  const whisper = [hf, nm].some((d) => { try { return JSON.stringify(fs.readdirSync(d, { recursive: true })).includes("whisper"); } catch { return false; } });
  out.push(item("Editing video", "Model subtitle (Whisper)", whisper, whisper ? "Sudah terunduh" : "Belum terunduh — otomatis diunduh (±1–3 GB) saat video pertama diedit", "", false));

  // Akun
  const accs = all("SELECT a.*, p.name pname FROM accounts a JOIN projects p ON p.id=a.project_id");
  if (!accs.length) out.push(item("Akun sosmed", "Akun", false, "Belum ada akun", "Proyek → Akun Sosmed → Tambah akun → Hubungkan"));
  for (const a of accs) {
    let ok = false, info = "Belum dihubungkan";
    if (JSON.parse(a.auth || "{}").access_token) {
      try {
        const au = await freshAuth(a);
        if (a.platform === "youtube") { const r = await fetch("https://www.googleapis.com/youtube/v3/channels?part=id&mine=true", { headers: { authorization: `Bearer ${au.access_token}` }, signal: AbortSignal.timeout(10000) }); ok = r.ok; }
        else if (a.platform === "instagram") { const r = await fetch(`https://graph.facebook.com/${s.graph_version}/${au.ig_user_id}?fields=username&access_token=${au.access_token}`, { signal: AbortSignal.timeout(10000) }); ok = r.ok; }
        else ok = true;
        info = ok ? `Tersambung: ${au.name || a.handle}` : "Token ditolak — hubungkan ulang";
      } catch (e) { info = "Token tidak valid: " + e.message.slice(0, 80); }
    }
    out.push(item("Akun sosmed", `${a.platform} @${a.handle} (${a.pname})`, ok, info, ok ? "" : "Proyek → Akun Sosmed → Hubungkan ulang"));
  }
  for (const a of accs.filter((x) => x.platform === "youtube" && JSON.parse(x.auth || "{}").connected_at)) {
    const left = 7 - (Date.now() - new Date(JSON.parse(a.auth).connected_at)) / 86400_000;
    out.push(item("Akun sosmed", `Masa login YouTube @${a.handle}`, left > 1, left > 0 ? `Sisa ±${Math.floor(left)} hari (aplikasi Google mode Testing = login berlaku 7 hari)` : "Kemungkinan sudah kedaluwarsa", left > 1 ? "" : "Proyek → Akun Sosmed → Hubungkan ulang YouTube", false));
  }
  out.push(item("Akun sosmed", "TikTok", !!s.tiktok_client_key, s.tiktok_client_key ? "Kredensial tersimpan" : "Belum disiapkan (ditunda)", "", false));

  // Notifikasi & sinkron
  out.push(item("Notifikasi", "Telegram", !!(s.telegram_token && s.telegram_chat_id), s.telegram_chat_id ? "Tersambung" : "Belum diatur", s.telegram_chat_id ? "" : "Pengaturan → Notifikasi Telegram", false));
  out.push(item("Notifikasi", "WhatsApp", s.wa_provider !== "off" && !!s.wa_phone, s.wa_provider !== "off" ? `${s.wa_provider} → ${s.wa_phone || "nomor kosong"}` : "Belum diatur", s.wa_provider !== "off" ? "" : "Pengaturan → Notifikasi WhatsApp", false));
  out.push(item("Notifikasi", "Google Sheets", !!s.sheets_webhook, s.sheets_webhook ? "Webhook tersimpan" : "Belum diatur", s.sheets_webhook ? "" : "Pengaturan → Google Sheets", false));

  // Mesin
  out.push(item("Mesin", "Status mesin", s.engine_state === "running", s.engine_state === "running" ? "Jalan — jadwal, upload, analis & komentar aktif" : `Mesin ${s.engine_state} — otomatisasi tidak berjalan`, s.engine_state === "running" ? "" : "Klik ▶ Mulai di atas"));
  const late = get("SELECT COUNT(*) n FROM posts WHERE status='failed'")?.n || 0;
  if (late) out.push(item("Mesin", "Upload gagal", false, `${late} postingan gagal`, "Proyek → Jadwal Tayang → Coba lagi"));

  const wajib = out.filter((x) => x.wajib);
  return { siap: wajib.every((x) => x.ok), total: out.length, ok: out.filter((x) => x.ok).length, items: out };
}

// Pengingat: login YouTube (mode Testing) habis tiap 7 hari — kabari sehari sebelumnya
export function startReminders(notify) {
  const sent = new Set();
  setInterval(() => {
    for (const a of all("SELECT id, handle, auth FROM accounts WHERE platform=youtube")) {
      const at = JSON.parse(a.auth || "{}").connected_at;
      if (!at) continue;
      const left = 7 - (Date.now() - new Date(at)) / 86400_000;
      const key = a.id + at;
      if (left < 1.2 && left > -1 && !sent.has(key)) { sent.add(key); notify(`Login YouTube @${a.handle} habis dalam ±${Math.max(0, Math.round(left * 24))} jam. Buka dashboard → Akun Sosmed → Hubungkan ulang (30 detik).`, { id: a.pid, name: a.name, config: a.config }); }
    }
  }, 3600_000);
}
