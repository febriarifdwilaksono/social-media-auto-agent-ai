// Take otomatis: buat VIDEO AI dari naskah — narasi suara AI (OpenAI TTS) + visual AI per adegan (OpenAI image,
// dari kolom "visual" naskah) + gerak kamera (Ken Burns) → video mentah 1080x1920 yang lalu masuk tahap Editing.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { getSettings, log } from "./db.js";
import { runDir } from "./exporter.js";
import { coreFor } from "./sources.js";
import { completeJSON } from "./ai.js";

export const VOICES = { onyx: "Onyx — pria, dalam & tenang", ash: "Ash — pria, hangat", echo: "Echo — pria, jernih", verse: "Verse — pria, ekspresif", ballad: "Ballad — pria, lembut bercerita", sage: "Sage — netral, kalem", alloy: "Alloy — netral", coral: "Coral — wanita, hangat", nova: "Nova — wanita, ceria", shimmer: "Shimmer — wanita, lembut", fable: "Fable — ekspresif" };
export const VISUAL_STYLES = {
  sinematik: "cinematic photorealistic film still, moody natural light, shallow depth of field, 35mm, rich shadows",
  realistis: "photorealistic, natural daylight, documentary photography, sharp detail",
  ilustrasi: "flat editorial illustration, clean shapes, soft grain, limited warm palette",
  anime: "anime key visual, cinematic lighting, detailed background",
  "3d": "3D render, soft studio lighting, Pixar-like stylized characters, depth of field",
  cat_air: "soft watercolor painting, paper texture, gentle colors",
  minimal: "minimalist composition, lots of negative space, muted pastel colors, symbolic objects",
  noir: "black and white film noir photography, hard light, high contrast",
};

const sh = (cmd, args, opt = {}) => new Promise((res, rej) => {
  const p = spawn(cmd, args, { windowsHide: true, ...opt }); let err = "";
  p.stderr.on("data", (d) => { err += d; if (err.length > 200000) err = err.slice(-100000); });
  p.on("error", rej); p.on("close", (c) => (c === 0 ? res(err) : rej(new Error(`${path.basename(cmd)} gagal: ${err.slice(-600)}`))));
});
const ff = (args, cwd) => sh(getSettings().ffmpeg || "ffmpeg", ["-hide_banner", "-y", ...args], { cwd });
async function dur(file) { const e = await sh(getSettings().ffmpeg || "ffmpeg", ["-hide_banner", "-i", file, "-f", "null", "-"]).catch((x) => x.message); const m = String(e).match(/Duration: (\d+):(\d+):([\d.]+)/); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 0; }

async function openai(pathname, body, key, binary = false) {
  const r = await fetch("https://api.openai.com/v1/" + pathname, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(180000) });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(`OpenAI ${pathname} ${r.status}: ${j.error?.message || ""}`); }
  return binary ? Buffer.from(await r.arrayBuffer()) : r.json();
}

export async function makeAiVideo(ctx) {
  const s = getSettings();
  if (!s.openai_key) throw new Error("Video AI butuh API key OpenAI (untuk suara & gambar). Isi di Pengaturan → Mesin AI.");
  const n = ctx.prev.naskah;
  const lines = (n?.baris || []).filter((b) => b.teks?.trim());
  if (!lines.length) throw new Error("Video AI butuh naskah. Nyalakan tahap Naskah, atau isi naskah manual dulu.");
  const v = { voice: "onyx", tts_model: "gpt-4o-mini-tts", image_model: "gpt-image-1-mini", image_quality: "low", visual_style: "sinematik", ...(ctx.cfg.ai_video || {}) };
  const dir = path.join(runDir(ctx.project, ctx.run), "_ai_video");
  fs.mkdirSync(dir, { recursive: true });
  const P = ctx.project.id, R = ctx.run.id;
  const dna = coreFor(P, 1500).replace(/\n+/g, " ").slice(0, 900);
  const look = VISUAL_STYLES[v.visual_style] || v.visual_style;
  const toneInstr = ctx.cfg.made_for_kids
    ? `Suara gadis kecil yang ceria dan lembut, menyanyikan lirik lagu anak dengan berirama dan bernada naik-turun seperti bernyanyi untuk balita, tempo pelan, penuh semangat dan senyum. Bahasa Indonesia. Persona: ${ctx.project.persona || "ceria"}.`
    : `Bicara dalam bahasa Indonesia santai seperti ngobrol ke teman, natural, tidak seperti membaca. Persona: ${ctx.project.persona || "hangat dan jujur"}. Jeda wajar di koma dan titik.`;

  // 1) narasi per baris (durasi tiap adegan = durasi suaranya)
  log(P, R, "info", `Video AI: membuat narasi ${lines.length} baris (suara ${v.voice})…`);
  const scenes = [];
  for (let i = 0; i < lines.length; i++) {
    const wav = path.join(dir, `vo_${i}.wav`);
    const body = { model: v.tts_model, voice: v.voice, input: lines[i].teks, response_format: "wav", ...(/gpt-4o/.test(v.tts_model) ? { instructions: toneInstr } : {}) };
    fs.writeFileSync(wav, await openai("audio/speech", body, s.openai_key, true));
    scenes.push({ i, teks: lines[i].teks, visual: lines[i].visual || "", wav, d: Math.max(1.2, await dur(wav)) });
  }

  // 2) "visual bible": tokoh & dunia yang SAMA di semua gambar + daftar shot per baris (±1 gambar tiap 4,5 dtk)
  const want = scenes.map((sc) => Math.max(1, Math.min(4, Math.round(sc.d / 4.5))));
  let bible = {};
  try {
    bible = await completeJSON({
      projectConfig: ctx.cfg,
      system: "Kamu sutradara & storyboard artist video vertikal. Tulis deskripsi visual dalam bahasa Inggris untuk generator gambar. Tokoh utama harus konsisten di semua shot (wajah, usia, etnis, rambut, pakaian). Kalau persona/niche berbahasa Indonesia, tokoh & lokasi bernuansa Indonesia.",
      user: `Proyek: ${ctx.project.name}. Persona: ${ctx.project.persona || "-"}. Niche: ${ctx.project.niche || "-"}. ${dna ? "DNA brand: " + dna : ""}
Gaya visual: ${look}
NASKAH (baris → jumlah shot yang dibutuhkan):
${scenes.map((sc, k) => `${k}. [${want[k]} shot] "${sc.teks}" (arahan visual: ${sc.visual || "-"})`).join("\n")}

Balas JSON: {"tokoh":"deskripsi tokoh utama sangat spesifik (usia, etnis, wajah, rambut, pakaian tetap)","dunia":"lokasi, era, palet warna, pencahayaan yang konsisten","shots":[["shot baris 0 ke-1","..."],["shot baris 1 ke-1"]]}  — tiap shot: komposisi + sudut kamera (wide / medium / close-up / detail tangan / over-shoulder / POV) + aksi + emosi, bervariasi antar shot.`,
    });
  } catch (e) { log(P, R, "warn", `Visual bible gagal (${e.message.slice(0, 80)}), pakai arahan visual naskah`); }
  const txt = (x) => (x && typeof x === "object" ? Object.entries(x).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`).join("; ") : String(x || ""));
  bible.tokoh = txt(bible.tokoh); bible.dunia = txt(bible.dunia);
  const total0 = want.reduce((a, b) => a + b, 0);
  log(P, R, "info", `Video AI: membuat ${total0} visual (${v.image_model}, ${v.visual_style}) untuk ${scenes.length} baris…`);
  for (const [k, sc] of scenes.entries()) {
    const shots = (Array.isArray(bible.shots?.[k]) ? bible.shots[k] : []).filter(Boolean).slice(0, want[k]);
    while (shots.length < want[k]) shots.push(`${sc.visual || sc.teks} (${["wide shot", "medium shot", "close-up", "detail shot"][shots.length % 4]})`);
    sc.imgs = [];
    for (const [m, shot] of shots.entries()) {
      const prompt = `Vertical 9:16 frame for a short social video. ${look}. ${bible.tokoh ? `Main character (keep identical in every frame): ${bible.tokoh}.` : ""} ${bible.dunia ? `World: ${bible.dunia}.` : ""} Shot: ${shot}. Context of the spoken line (do NOT render any text): "${sc.teks}". ONE single full-bleed photograph, not a collage, not a grid, no split panels, no borders. No text, no letters, no captions, no watermark, no logos.`;
      const j = await openai("images/generations", { model: v.image_model, prompt: prompt.slice(0, 3800), size: "1024x1536", quality: v.image_quality, n: 1 }, s.openai_key);
      const b64 = j.data?.[0]?.b64_json;
      if (!b64) throw new Error("OpenAI tidak mengembalikan gambar");
      const img = path.join(dir, `img_${k}_${m}.png`);
      fs.writeFileSync(img, Buffer.from(b64, "base64"));
      sc.imgs.push(img);
    }
  }

  // 3) rakit: tiap gambar bergerak (zoom/geser bergantian), durasi baris dibagi rata ke shot-nya; narasi disambung dengan jeda napas
  log(P, R, "info", "Video AI: merakit video dengan gerak kamera…");
  const moves = [
    (f) => `z='min(1+0.10*on/${f},1.10)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`,
    (f) => `z='max(1.10-0.10*on/${f},1.0)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`,
    (f) => `z='1.08':x='(iw-iw/zoom)*on/${f}':y='ih/2-(ih/zoom/2)'`,
    (f) => `z='1.08':x='(iw-iw/zoom)*(1-on/${f})':y='ih/2-(ih/zoom/2)'`,
    (f) => `z='min(1+0.08*on/${f},1.08)':x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*(1-on/${f})'`,
  ];
  const vparts = [], aparts = [];
  let mv = 0;
  for (const [k, sc] of scenes.entries()) {
    const segD = sc.d + 0.35;
    const each = segD / sc.imgs.length;
    for (const [m, img] of sc.imgs.entries()) {
      const frames = Math.round(each * 30);
      const out = `seg_${k}_${m}.mkv`;
      await ff(["-loop", "1", "-i", path.basename(img), "-filter_complex", `[0:v]scale=2160:3840,zoompan=${moves[mv++ % moves.length](frames)}:d=${frames}:s=1080x1920:fps=30,format=yuv420p[v]`,
        "-map", "[v]", "-frames:v", String(frames), "-c:v", "libx264", "-preset", "fast", "-crf", "18", out], dir);
      vparts.push(out);
    }
    const aout = `vo_pad_${k}.wav`;
    await ff(["-i", path.basename(sc.wav), "-af", `apad=whole_dur=${segD.toFixed(3)},aresample=48000`, "-ac", "1", aout], dir);
    aparts.push(aout);
  }
  fs.writeFileSync(path.join(dir, "vlist.txt"), vparts.map((p) => `file '${p}'`).join("\n"));
  fs.writeFileSync(path.join(dir, "alist.txt"), aparts.map((p) => `file '${p}'`).join("\n"));
  const final = path.join(runDir(ctx.project, ctx.run), `AI_TAKE${(ctx.versionNo || 1) > 1 ? "_v" + ctx.versionNo : ""}.mp4`);
  await ff(["-f", "concat", "-safe", "0", "-i", "vlist.txt", "-f", "concat", "-safe", "0", "-i", "alist.txt", "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", final], dir);
  const total = scenes.reduce((a, b) => a + b.d + 0.35, 0);
  for (const f of fs.readdirSync(dir)) if (/^(seg_|vo_)/.test(f) || /list\.txt$/.test(f)) fs.rmSync(path.join(dir, f), { force: true });
  log(P, R, "info", `Video AI selesai: ${scenes.length} baris, ${vparts.length} shot, ${total.toFixed(1)} dtk`);
  return {
    video_path: final, sumber: "Video AI dari naskah", ai_video: true,
    adegan: vparts.length, durasi: +total.toFixed(1), suara: `${v.voice} (${v.tts_model})`, visual: `${v.visual_style} (${v.image_model}, kualitas ${v.image_quality})`,
    tokoh: bible.tokoh || "-",
    gambar: scenes.flatMap((s) => s.imgs),
  };
}
