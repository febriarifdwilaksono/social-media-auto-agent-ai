// Transkrip per kata (Whisper, lokal). Dipanggil sebagai proses terpisah supaya server tidak macet.
//   node transcribe.mjs <audio.f32 (16k mono float32le)> <out.json> <model> [ranges.json]
// Tanpa ranges: transkrip utuh per kata.
// Dengan ranges [[s,e],...]: tiap "pulau suara" ditranskrip sendiri DENGAN penanda waktu per kata
//   (akurat karena ucapan langsung dimulai) → {islands:[{s,e,text,words:[{w,s,e}]}]}
// Encoder Whisper di GPU (DirectML: Radeon) kalau bisa, decoder di CPU; jatuh ke CPU penuh kalau GPU gagal.
import { pipeline, env } from "@huggingface/transformers";
import fs from "node:fs";

const [, , audioPath, outPath, model, rangesPath] = process.argv;
env.allowRemoteModels = true;
const buf = fs.readFileSync(audioPath);
const audio = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
const OPT = { language: "indonesian", task: "transcribe", return_timestamps: "word", chunk_length_s: 30, stride_length_s: 5 };

let asr, device = "gpu";
try {
  asr = await pipeline("automatic-speech-recognition", model, { dtype: "fp32", device: { encoder_model: "dml", decoder_model_merged: "cpu" } });
  await asr(new Float32Array(16000), OPT); // uji
} catch { device = "cpu"; asr = await pipeline("automatic-speech-recognition", model, { dtype: "fp32" }); }

const toWords = (res, offset, maxLen) => {
  const out = [];
  for (const c of res.chunks || []) {
    const w = String(c.text || "").trim();
    let [s, e] = c.timestamp || [];
    if (!w || s == null) continue;
    if (e == null || e <= s) e = s + 0.2;
    if (maxLen != null && s > maxLen + 0.3) continue;
    out.push({ w, s: +(offset + s).toFixed(3), e: +(offset + Math.min(e, maxLen ?? e)).toFixed(3) });
  }
  return out;
};

if (rangesPath) {
  const ranges = JSON.parse(fs.readFileSync(rangesPath, "utf8"));
  const out = [];
  for (const [s, e] of ranges) {
    const a = Math.max(0, Math.floor((s - 0.05) * 16000)), b = Math.min(audio.length, Math.ceil((e + 0.08) * 16000));
    const seg = Float32Array.from(audio.subarray(a, b));
    let text = "", words = [];
    if (seg.length > 1600) {
      const r = await asr(seg, OPT);
      text = String(r.text || "").trim();
      words = toWords(r, a / 16000, (b - a) / 16000);
      // penanda waktu rusak (semua kata menumpuk) → bagi rata sepanjang pulau
      const bad = words.length > 2 && new Set(words.map((x) => x.s)).size <= 1;
      if (bad || (!words.length && text)) {
        const toks = text.split(/\s+/).filter(Boolean), step = (e - s) / Math.max(1, toks.length);
        words = toks.map((w, k) => ({ w, s: +(s + k * step).toFixed(3), e: +(s + (k + 1) * step).toFixed(3), approx: true }));
      }
    }
    out.push({ s, e, text, words });
  }
  fs.writeFileSync(outPath, JSON.stringify({ islands: out, device }, null, 1));
  console.log(`OK ${out.length} pulau (${device})`);
} else {
  const res = await asr(audio, OPT);
  const words = [];
  for (const x of toWords(res, 0, null)) { if (words.length && x.s < words.at(-1).s - 0.05) continue; words.push(x); }
  fs.writeFileSync(outPath, JSON.stringify({ text: res.text, words, device }, null, 1));
  console.log(`OK ${words.length} kata (${device})`);
}
