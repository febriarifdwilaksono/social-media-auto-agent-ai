// Satu pintu untuk semua AI: Ollama (lokal: RAM/CPU/VGA laptop) atau Cloud (Anthropic / OpenAI).
import { getSettings } from "./db.js";

// Mesin: local (Ollama) | openai | anthropic. "cloud" (lama) = ikut provider cloud di Pengaturan.
export function resolveCompute(projectConfig, override) {
  const s = getSettings();
  const pick = (v) => (v && v !== "global" && v !== "project" ? v : null);
  let mode = pick(override) || pick(projectConfig?.compute) || s.compute_mode || "local";
  if (mode === "cloud") mode = s.cloud_provider === "openai" ? "openai" : "anthropic";
  return { mode, s };
}

async function callOllama(s, system, user, json) {
  const r = await fetch(`${s.ollama_url.replace(/\/$/, "")}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: s.ollama_model, stream: false, think: false,
      ...(json ? { format: "json" } : {}),
      options: { temperature: 0.8, num_ctx: 8192 },
      messages: [{ role: "system", content: system }, { role: "user", content: /qwen3/i.test(s.ollama_model) ? user + " /no_think" : user }],
    }),
    signal: AbortSignal.timeout(600_000),
  });
  if (!r.ok) throw new Error(`Ollama ${r.status}: ${(await r.text()).slice(0, 300)} — pastikan aplikasi Ollama jalan & model "${s.ollama_model}" sudah di-pull`);
  const j = await r.json();
  return j.message?.content || "";
}

async function callAnthropic(s, system, user) {
  if (!s.anthropic_key) throw new Error("API key Anthropic belum diisi (Pengaturan → AI)");
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": s.anthropic_key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: s.anthropic_model, max_tokens: 16000, ...(s.anthropic_effort && !/haiku-4|sonnet-4-5|3-/.test(s.anthropic_model) ? { output_config: { effort: s.anthropic_effort } } : {}), system, messages: [{ role: "user", content: user }] }),
    signal: AbortSignal.timeout(300_000),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Anthropic ${r.status}: ${j.error?.message || JSON.stringify(j).slice(0, 300)}`);
  return (j.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
}

async function callOpenAI(s, system, user, json) {
  if (!s.openai_key) throw new Error("API key OpenAI belum diisi (Pengaturan → AI)");
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${s.openai_key}` },
    body: JSON.stringify({
      model: s.openai_model,
      ...(json ? { response_format: { type: "json_object" } } : {}),
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
    }),
    signal: AbortSignal.timeout(300_000),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${j.error?.message || JSON.stringify(j).slice(0, 300)}`);
  return j.choices?.[0]?.message?.content || "";
}

export async function complete({ system, user, json = false, projectConfig, engine }) {
  const { mode, s } = resolveCompute(projectConfig, engine);
  if (mode === "openai") return callOpenAI(s, system, user, json);
  if (mode === "anthropic") return callAnthropic(s, system, user);
  return callOllama(s, system, user, json);
}

// Ambil objek JSON dari jawaban AI, walau dibungkus ```json atau ada teks lain.
export function parseJSON(text) {
  const t = String(text).replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  try { return JSON.parse(t); } catch {}
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) { try { return JSON.parse(fence[1]); } catch {} }
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch {} }
  throw new Error("AI tidak mengembalikan JSON yang valid. Coba Generate ulang atau ganti model.");
}

export async function completeJSON(opts) {
  let last;
  for (let i = 0; i < 2; i++) {
    const out = await complete({ ...opts, json: true, user: i ? opts.user + "\n\nPENTING: balas HANYA dengan satu objek JSON valid." : opts.user });
    try { return parseJSON(out); } catch (e) { last = e; }
  }
  throw last;
}

export async function testAI(projectConfig, engine) {
  const t0 = Date.now();
  const out = await complete({ system: "Jawab singkat.", user: "Balas dengan kata: siap", projectConfig, engine });
  return { ok: true, ms: Date.now() - t0, reply: out.trim().slice(0, 80), mode: resolveCompute(projectConfig, engine).mode };
}

// Daftar model dari penyedia (pakai API key tersimpan)
export async function listModels(provider) {
  const s = getSettings();
  if (provider === "anthropic") {
    if (!s.anthropic_key) throw new Error("Isi API key Claude dulu");
    const out = []; let after = "";
    for (let i = 0; i < 5; i++) {
      const r = await fetch("https://api.anthropic.com/v1/models?limit=100" + (after ? "&after_id=" + after : ""), { headers: { "x-api-key": s.anthropic_key, "anthropic-version": "2023-06-01" }, signal: AbortSignal.timeout(20000) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.status);
      out.push(...(j.data || []).map((m) => ({ id: m.id, name: m.display_name || m.id, created: m.created_at })));
      if (!j.has_more) break; after = j.last_id;
    }
    return out;
  }
  if (provider === "openai") {
    if (!s.openai_key) throw new Error("Isi API key OpenAI dulu");
    const r = await fetch("https://api.openai.com/v1/models", { headers: { authorization: `Bearer ${s.openai_key}` }, signal: AbortSignal.timeout(20000) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.status);
    const skip = /embedding|whisper|tts|audio|realtime|transcribe|dall-e|image|moderation|search|davinci|babbage|instruct|codex|computer-use|sora/i;
    return (j.data || []).filter((m) => /^(gpt|o\d|chatgpt)/i.test(m.id) && !skip.test(m.id)).map((m) => ({ id: m.id, name: m.id, created: m.created })).sort((x, y) => (y.created || 0) - (x.created || 0));
  }
  if (provider === "ollama") {
    const r = await fetch(`${s.ollama_url.replace(/\/$/, "")}/api/tags`, { signal: AbortSignal.timeout(5000) });
    const j = await r.json();
    return (j.models || []).map((m) => ({ id: m.name, name: m.name }));
  }
  throw new Error("Penyedia tidak dikenal");
}
