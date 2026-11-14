// Agen 3 · Editing.
//  dasar     : potong dead-air, 9:16, -14 LUFS, cover frame.
//  sinematik : + rantai suara Jurnal Ebi (HPF, noise reduction dari room-tone, EQ lav/phone, kompresi, de-esser),
//              grading Moody (HLG iPhone → tonemap hable; SDR → kurva moody), subtitle per kata (kata aktif amber),
//              cover dari momen jeda + teks, loudness 2-pass -14 LUFS / TP -1.6.
import { spawn, spawnSync as require_spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { getSettings, log, ROOT } from "./db.js";
import { runDir } from "./exporter.js";
import { planGraphics, behindFilter, cardsASS } from "./graphics.js";
import { pickTrack, padGraph, volumeExpr, normMood } from "./music.js";
import { islandCut, checkCut } from "./smartcut.js";
import { alignToReference, parseSubtitle, parseSrtCues, judgeCues } from "./subref.js";
import { get as dbget } from "./db.js";
import { resolveStyle, buildFX, cameraFilter, extraVf, groupLines, GRADES, PRESETS, presetKey, fontsDirFilter, fontFileFor } from "./styles.js";
import { THEMES, subOf } from "./themes.js";
import { illusPass } from "./illustrations.js";
// daftar pilihan gaya untuk AI: mode "auto" → semua sub tema; mode "sub:<id>" → gaya di dalam sub itu
function stylePicks(pref) {
  if (pref && String(pref).startsWith("sub:")) { const x = subOf(String(pref).slice(4)); if (x) return x.sub.styles.map((a) => `${x.sub.id}.${a} (${PRESETS[`${x.sub.id}.${a}`].label}: ${PRESETS[`${x.sub.id}.${a}`].desc})`).join("; "); }
  return THEMES.flatMap((t) => t.subs.map((sb) => `${sb.id} (${t.label} › ${sb.label}: ${sb.desc})`)).join("; ");
}
function pickToPreset(gaya) {
  if (!gaya) return null; if (PRESETS[gaya]) return gaya;
  const x = subOf(gaya); return x ? `${x.sub.id}.${x.sub.styles[0]}` : null;
}
const presetLabel = (id) => { const p = PRESETS[id]; return p ? (p.theme_label ? `${p.theme_label} › ${p.sub_label} › ${p.label}` : p.label) : ""; };

// ---------- util ----------
function sh(cmd, args, opt = {}) {
  return new Promise((res, rej) => {
    const p = spawn(cmd, args, { windowsHide: true, ...opt });
    let out = "", err = "";
    p.stdout?.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => { err += d; if (err.length > 600_000) err = err.slice(-300_000); });
    p.on("error", (e) => rej(new Error(`${path.basename(cmd)} tidak bisa dijalankan: ${e.message}`)));
    p.on("close", (code) => (code === 0 ? res({ out, err }) : rej(new Error(`${path.basename(cmd)} gagal: ${err.slice(-700)}`))));
  });
}
const ffmpeg = () => getSettings().ffmpeg || "ffmpeg";
const ff = (args, opt) => sh(ffmpeg(), ["-hide_banner", ...args], opt).then((r) => r.err);
const t3 = (x) => Number(x).toFixed(3);
// encoder video: GPU AMD (h264_amf) kalau jalan di laptop ini, kalau tidak libx264 (CPU)
let GPU_ENC = null;
function vEnc(q) {
  if (GPU_ENC === null) {
    try { const r = require_spawnSync(ffmpeg(), ["-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", "color=s=256x256:d=0.2", "-c:v", "h264_amf", "-f", "null", "-"]); GPU_ENC = r.status === 0 && getSettings().gpu_encode !== "false"; } catch { GPU_ENC = false; }
  }
  // GPU AMD: bitrate dibatasi (VBR) — mode CQP tanpa batas bikin file 500 MB+/menit, berat diputar & ditolak platform.
  // Tahap antara (q ≤ 14) dijaga lebih tinggi supaya tidak turun kualitas; hasil akhir ±12 Mbps (standar 1080x1920 sosmed).
  const [b, mx] = q <= 14 ? ["30M", "45M"] : ["12M", "18M"];
  return GPU_ENC ? ["-c:v", "h264_amf", "-quality", "quality", "-rc", "vbr_peak", "-b:v", b, "-maxrate", mx, "-bufsize", mx] : ["-c:v", "libx264", "-preset", "medium", "-crf", String(q), "-maxrate", mx, "-bufsize", mx];
}

// Grading Moody (sama dengan scripts/moody_grade_vf.txt Jurnal Ebi)
const GRADE_HLG = "zscale=tin=arib-std-b67:pin=bt2020:min=bt2020nc:rin=tv:t=linear:npl=380,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0:peak=4,zscale=t=bt709:m=bt709:r=tv,format=yuv420p";
const GRADE_LOOK = "curves=master='0/0 0.08/0.03 0.3/0.21 0.55/0.44 0.8/0.67 1/0.88',colorbalance=rs=-0.05:gs=-0.015:bs=0.06:rm=0.01:bm=-0.005:rh=-0.015:gh=-0.005:bh=0.015,eq=saturation=0.9:contrast=1.04";
const FRAME = "fps=30,scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,setsar=1";

// ---------- analisis ----------
async function analyze(src, noiseDb = -45, minDur = 0.45) {
  const out = await ff(["-nostats", "-i", src, "-vn", "-af", `highpass=f=90,silencedetect=noise=${noiseDb}dB:d=${minDur}`, "-f", "null", "-"]);
  const dm = out.match(/Duration: (\d+):(\d+):([\d.]+)/);
  const duration = dm ? +dm[1] * 3600 + +dm[2] * 60 + +dm[3] : 0;
  const sil = [];
  let start = null;
  for (const line of out.split(/\r?\n/)) {
    const a = line.match(/silence_start: ([\d.]+)/); if (a) start = +a[1];
    const b = line.match(/silence_end: ([\d.]+)/); if (b && start !== null) { sil.push([start, +b[1]]); start = null; }
  }
  if (start !== null) sil.push([start, duration]);
  return { duration, sil, hlg: /arib-std-b67/.test(out), hasVideo: /Stream #.*Video:/.test(out) };
}

function keepSegments(duration, sil, pad = 0.1) {
  const keep = [];
  let t = 0;
  for (const [s, e] of sil) {
    const a = t, b = Math.min(duration, s + pad);
    if (b - a > 0.25) keep.push([a, b]);
    t = Math.max(0, e - pad);
  }
  if (duration - t > 0.25) keep.push([t, duration]);
  const merged = [];
  for (const k of keep) { const last = merged.at(-1); if (last && k[0] - last[1] < 0.15) last[1] = k[1]; else merged.push([...k]); }
  return merged;
}

async function roomTone(src, sil) {
  const s = sil.find(([a, b]) => b - a >= 1.0);
  if (!s) return null;
  const t = s[0] + 0.1;
  const out = await ff(["-nostats", "-ss", t3(t), "-t", "1", "-i", src, "-vn", "-af", "pan=mono|c0=c0,highpass=f=90,astats=measure_overall=RMS_level:measure_perchannel=none", "-f", "null", "-"]);
  const m = out.match(/RMS level dB:\s*(-?[\d.]+|-inf)/);
  const nf = m && m[1] !== "-inf" ? Math.round(+m[1]) : null;
  return nf == null ? null : { t, nf: Math.max(-80, Math.min(-20, nf)) };
}

// Rantai suara (port dari scripts/voice.mjs Jurnal Ebi)
function voiceGraph(preset, rt) {
  const EQ = {
    phone: ["equalizer=f=120:t=q:w=0.9:g=1.5", "equalizer=f=190:t=q:w=1.2:g=-2.5", "equalizer=f=380:t=q:w=1.0:g=-4.5", "equalizer=f=800:t=q:w=1.4:g=-1", "equalizer=f=3000:t=q:w=0.7:g=5", "equalizer=f=5500:t=q:w=0.8:g=4", "highshelf=f=8500:g=4"],
    lav: ["equalizer=f=120:t=q:w=0.9:g=1", "equalizer=f=300:t=q:w=1.2:g=-1.5", "equalizer=f=3200:t=q:w=0.9:g=2", "highshelf=f=9000:g=1.5"],
  }[preset === "phone" ? "phone" : "lav"];
  const DYN = ["deesser=i=0.2:m=0.5:f=0.5", "acompressor=threshold=-24dB:ratio=2.2:attack=15:release=220:knee=8:makeup=4",
    "alimiter=limit=0.89:attack=5:release=80:level=disabled"];
  const tail = [...EQ, ...DYN, "aresample=48000", "aformat=channel_layouts=stereo"].join(",");
  if (!rt || rt.nf < -60) return `[0:a]pan=mono|c0=c0,highpass=f=80:p=2,${tail}[out]`;
  const nr = preset === "phone" ? 10 : 6;
  return `[0:a]pan=mono|c0=c0,atrim=start=${t3(rt.t)}:duration=1,asetpts=PTS-STARTPTS[tone];[0:a]pan=mono|c0=c0,asetpts=PTS-STARTPTS[full];` +
    `[tone][full]concat=n=2:v=0:a=1,highpass=f=80:p=2,highpass=f=80:p=2,` +
    `asendcmd=c='0.0 afftdn sn start\\; 1.0 afftdn sn stop',afftdn=nr=${nr}:nf=${rt.nf},atrim=start=1.0,asetpts=PTS-STARTPTS,${tail}[out]`;
}

// Video potongan → satu aliran. XD > 0: dissolve halus di tiap sambungan TANPA mengubah durasi:
// potongan i diperpanjang XD dtk (gambar setelah titik potong), lalu dilebur ke awal potongan berikutnya tepat di titik potong.
// Audio tetap potongan asli, jadi subtitle & efek tidak bergeser.
function cutVideoGraph(segs, srcDur, XD, trans = "fade") {
  const n = segs.length, len = segs.map(([s, e]) => e - s);
  const d = segs.map(([, e], i) => { if (!XD || i === n - 1) return 0; const v = Math.min(XD, len[i] / 3, len[i + 1] / 3, Math.max(0, srcDur - e - 0.05)); return v >= 0.04 ? +v.toFixed(3) : 0; });
  let g = segs.map(([s, e], i) => `[0:v]trim=${t3(s)}:${t3(e + d[i])},setpts=PTS-STARTPTS,${FRAME},settb=AVTB[v${i}];`).join("");
  if (n === 1) return g + `[v0]null[cv];`;
  if (!XD) return g + segs.map((_, i) => `[v${i}]`).join("") + `concat=n=${n}:v=1:a=0[cv];`;
  let cur = "v0", L = len[0] + d[0];
  for (let i = 1; i < n; i++) {
    const out = i === n - 1 ? "cv" : `x${i}`;
    if (d[i - 1]) g += `[${cur}][v${i}]xfade=transition=${trans}:duration=${d[i - 1]}:offset=${t3(L - d[i - 1])}[${out}];`;
    else g += `[${cur}][v${i}]concat=n=2:v=1:a=0[${out}];`;
    L = L - d[i - 1] + len[i] + d[i]; cur = out;
  }
  return g;
}

function cutAudioGraph(segs) {
  return segs.map(([s, e], i) => `[0:a]atrim=${t3(s)}:${t3(e)},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st=${t3(Math.max(0, e - s - 0.025))}:d=0.025[a${i}];`).join("") +
    segs.map((_, i) => `[a${i}]`).join("") + `concat=n=${segs.length}:v=0:a=1[ao]`;
}

// ---------- transkrip ----------
async function transcribe(wav, dir, ctx, name = "transkrip.json") {
  const f32 = path.join(dir, "cut16.f32"), json = path.join(dir, name);
  await ff(["-y", "-i", wav, "-ac", "1", "-ar", "16000", "-f", "f32le", f32]);
  log(ctx.project.id, ctx.run.id, "info", "Editing: transkrip per kata (Whisper lokal — pertama kali download model, bisa lama)…");
  await sh(process.execPath, [path.join(ROOT, "server", "tools", "transcribe.mjs"), f32, json, getSettings().whisper_model], { cwd: ROOT });
  fs.rmSync(f32, { force: true });
  return JSON.parse(fs.readFileSync(json, "utf8"));
}

// ---------- subtitle ASS: maks 5 kata/baris, kata aktif amber ----------
const assTime = (t) => { t = Math.max(0, t); const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = (t % 60).toFixed(2).padStart(5, "0"); return `${h}:${String(m).padStart(2, "0")}:${s}`; };
const assEsc = (s) => s.replace(/[{}\\]/g, "");
function buildASS(words, font = "Arial Black") {
  const lines = [];
  let cur = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const gap = cur.length ? w.s - cur.at(-1).e : 0;
    if (cur.length && (cur.length >= 5 || gap > 0.6 || /[.?!,]$/.test(cur.at(-1).w))) { lines.push(cur); cur = []; }
    cur.push(w);
  }
  if (cur.length) lines.push(cur);
  const ev = [];
  lines.forEach((ln, li) => {
    const lineEnd = Math.min(ln.at(-1).e + 0.25, lines[li + 1]?.[0].s ?? Infinity);
    ln.forEach((w, wi) => {
      const st = wi === 0 ? w.s : w.s, en = wi < ln.length - 1 ? ln[wi + 1].s : lineEnd;
      const txt = ln.map((x, k) => (k === wi ? `{\\c&H0037B5F5&}${assEsc(x.w)}{\\c&H00DCE8F2&}` : assEsc(x.w))).join(" ");
      ev.push(`Dialogue: 0,${assTime(st)},${assTime(Math.max(en, st + 0.05))},Sub,,0,0,0,,${txt}`);
    });
  });
  return `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,${font},66,&H00DCE8F2,&H00DCE8F2,&H00120A07,&H96000000,0,0,0,0,100,100,0,0,1,2,4,2,120,160,520,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${ev.join("\n")}
`;
}

// waktu di video final → waktu di rekaman mentah
function toRaw(segs, t) {
  let acc = 0;
  for (const [s, e] of segs) { if (t <= acc + (e - s)) return s + (t - acc); acc += e - s; }
  return segs.at(-1)[1] - 0.1;
}
// waktu di rekaman mentah → waktu di video final (null kalau bagian itu dibuang)
export function rawToFinal(segs, r) {
  let acc = 0;
  for (const [s, e] of segs) { if (r >= s && r <= e) return acc + (r - s); acc += e - s; }
  return null;
}
export function finalToRaw(segs, t) { return toRaw(segs, t); }
// potongan versi lama (untuk hasil editing lama yang belum menyimpan _segs)
export async function baseSegments(src, rawCuts) { const a = await analyze(src); return subtractCuts(keepSegments(a.duration, a.sil), rawCuts); }
function subtractCuts(segs, cuts) {
  let out = segs.map((x) => [...x]);
  for (const [cs, ce] of cuts || []) out = out.flatMap(([s, e]) => (ce <= s || cs >= e ? [[s, e]] : [[s, Math.max(s, cs)], [Math.min(e, ce), e]].filter(([a, b]) => b - a > 0.05)));
  return out;
}
// Momen jeda terpanjang di tengah video (mulut biasanya tertutup) untuk cover
function pauseMoment(words, kept) {
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const a = words[i - 1].e, b = words[i].s, mid = (a + b) / 2;
    if (mid < kept * 0.15 || mid > kept * 0.9) continue;
    if (!best || b - a > best.gap) best = { gap: b - a, t: mid };
  }
  return best && best.gap > 0.12 ? best.t : kept * 0.35;
}

function fontFile() {
  for (const f of ["C:/Windows/Fonts/ariblk.ttf", "C:/Windows/Fonts/seguibl.ttf", "C:/Windows/Fonts/arialbd.ttf"]) if (fs.existsSync(f)) return f;
  return null;
}
function wrap(text, max = 12) {
  const out = []; let cur = "";
  for (const w of text.split(/\s+/)) { if (cur && (cur + " " + w).length > max) { out.push(cur); cur = w; } else cur = cur ? cur + " " + w : w; }
  if (cur) out.push(cur);
  return out.slice(0, 3);
}

async function makeCover({ src, rawT, gradeVf, dir, v, text, brand, fontPath, textColor = "0xF2E8DC", accent = "0xF5B537" }) {
  const bg = path.join(dir, `cover_bg${v}.png`);
  await ff(["-y", "-ss", t3(rawT), "-i", src, "-vf", `${FRAME}${gradeVf ? "," + gradeVf : ""}`, "-frames:v", "1", bg]);
  const font = fontPath || fontFile();
  const png = path.join(dir, `COVER${v}.png`), jpg = path.join(dir, `COVER${v}.jpg`);
  if (!font || !text) { fs.copyFileSync(bg, png); await ff(["-y", "-i", png, "-q:v", "2", jpg]); return { png, jpg }; }
  const ffont = font.replace(/:/g, "\\:");
  const lines = wrap(text.toUpperCase());
  // ukuran huruf menyesuaikan baris terpanjang supaya tetap di dalam ±86% lebar (tidak mepet pinggir)
  const size = Math.min(118, Math.floor(900 / (Math.max(...lines.map((l) => l.length)) * 0.8)));
  const parts = [];
  lines.forEach((ln, i) => {
    const tf = path.join(dir, `cover_l${i}.txt`); fs.writeFileSync(tf, ln);
    parts.push(`drawtext=fontfile='${ffont}':textfile='cover_l${i}.txt':fontsize=${size}:fontcolor=${textColor}:x=(w-text_w)/2:y=${300 + i * Math.round(size * 1.12)}:shadowcolor=black@0.6:shadowx=0:shadowy=6`);
  });
  const bf = path.join(dir, "cover_brand.txt"); fs.writeFileSync(bf, brand.toUpperCase());
  parts.push(`drawtext=fontfile='${ffont}':textfile='cover_brand.txt':fontsize=34:fontcolor=${accent}:x=(w-text_w)/2:y=240`);
  const fpath = path.join(dir, "cover_filter.txt");
  fs.writeFileSync(fpath, `color=c=black:s=1080x980,format=rgba,geq=r=0:g=0:b=0:a='170*pow(1-Y/H,1.6)'[g];[0:v][g]overlay=0:0:format=auto,${parts.join(",")}[o]`);
  await ff(["-y", "-i", path.basename(bg), "-/filter_complex", "cover_filter.txt", "-map", "[o]", "-frames:v", "1", "-update", "1", path.basename(png)], { cwd: dir });
  await ff(["-y", "-i", png, "-q:v", "2", jpg]);
  for (const f of [fpath, bf, ...lines.map((_, i) => path.join(dir, `cover_l${i}.txt`))]) fs.rmSync(f, { force: true });
  return { png, jpg };
}

async function finishLoudness(input, output) {
  const T = "I=-14:TP=-1.6:LRA=7";
  const e = await ff(["-i", input, "-vn", "-af", `loudnorm=${T}:print_format=json`, "-f", "null", "-"]);
  const m = JSON.parse(e.slice(e.lastIndexOf("{"), e.lastIndexOf("}") + 1));
  const af = `loudnorm=${T}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000`;
  await ff(["-y", "-i", input, "-map", "0:v", "-map", "0:a", "-c:v", "copy", "-af", af, "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", output]);
  const q = await ff(["-nostats", "-i", output, "-af", "ebur128=peak=true", "-f", "null", "-"]);
  const I = q.match(/I:\s+(-?[\d.]+) LUFS/g)?.at(-1)?.match(/-?[\d.]+/)?.[0];
  const P = q.match(/Peak:\s+(-?[\d.]+) dBFS/g)?.at(-1)?.match(/-?[\d.]+/)?.[0];
  return { lufs: I ? +I : null, peak: P ? +P : null };
}

// ---------- utama ----------
// Path boleh folder: ambil video terbesar di dalamnya
// ---------- konten VO: footage + audio voice-over terpisah ----------
const VID_RE = /\.(mp4|mov|mkv|m4v|webm)$/i, AUD_RE = /\.(mp3|wav|m4a|aac|flac|ogg|opus)$/i;
// folder footage yang berisi satu file audio → dianggap VO otomatis
export function autoAudioInFolder(p) {
  const s = String(p || "").trim().replace(/^["']|["']$/g, "");
  try { if (fs.statSync(s).isDirectory()) { const a = fs.readdirSync(s).filter((f) => AUD_RE.test(f)).sort(); if (a.length) return path.join(s, a[0]); } } catch {}
  return null;
}
// Gabung semua klip footage (urut nama file) → 1080x1920 30fps, diulang kalau lebih pendek dari VO, lalu pasang audio VO.
export async function buildVoSource({ videoPath, audioPath, dir, log = () => {} }) {
  const vp = path.resolve(String(videoPath).trim().replace(/^["']|["']$/g, "")), ap = path.resolve(String(audioPath).trim().replace(/^["']|["']$/g, ""));
  if (!fs.existsSync(ap)) throw new Error(`File audio VO tidak ditemukan: ${ap}`);
  const clips = fs.statSync(vp).isDirectory() ? fs.readdirSync(vp).filter((f) => VID_RE.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map((f) => path.join(vp, f)) : [vp];
  if (!clips.length) throw new Error(`Tidak ada file video footage di: ${vp}`);
  const out = path.join(dir, "_vo_source.mkv"), foot = path.join(dir, "_footage.mp4");
  const key = JSON.stringify([clips.map((c) => [c, fs.statSync(c).mtimeMs]), ap, fs.statSync(ap).mtimeMs]);
  const keyF = path.join(dir, "_vo_source.key");
  if (fs.existsSync(out) && fs.existsSync(keyF) && fs.readFileSync(keyF, "utf8") === key) return out;
  log(`Editing: konten VO — menggabungkan ${clips.length} klip footage + audio VO (${path.basename(ap)})…`);
  const norm = clips.map((_, i) => `[${i}:v]fps=30,scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,setsar=1,format=yuv420p[c${i}];`).join("");
  fs.writeFileSync(path.join(dir, "_foot.txt"), norm + clips.map((_, i) => `[c${i}]`).join("") + `concat=n=${clips.length}:v=1:a=0[v]`);
  await ff(["-y", ...clips.flatMap((c) => ["-i", c]), "-/filter_complex", "_foot.txt", "-map", "[v]", "-an", ...vEnc(14), "-g", "30", "_footage.mp4"], { cwd: dir });
  // footage diulang sampai sepanjang VO; suara diambil dari file VO (stereo 48 kHz)
  await ff(["-y", "-stream_loop", "-1", "-i", "_footage.mp4", "-i", ap, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "pcm_s16le", "-ar", "48000", "-ac", "2", "-shortest", "_vo_source.mkv"], { cwd: dir });
  fs.writeFileSync(keyF, key); fs.rmSync(foot, { force: true }); fs.rmSync(path.join(dir, "_foot.txt"), { force: true });
  return out;
}

export function resolveVideoPath(p) {
  const s = String(p || "").trim().replace(/^["']|["']$/g, "");
  if (fs.existsSync(s) && fs.statSync(s).isDirectory()) {
    const v = fs.readdirSync(s).filter((f) => /.(mp4|mov|mkv|m4v|webm)$/i.test(f)).map((f) => path.join(s, f)).sort((a, b) => fs.statSync(b).size - fs.statSync(a).size)[0];
    if (!v) throw new Error(`Folder tidak berisi file video (.mp4/.mov): ${s}`);
    return v;
  }
  return s;
}
export async function editVideo({ ctx, src }) {
  src = resolveVideoPath(src);
  if (!fs.existsSync(src)) throw new Error(`File video tidak ditemukan: ${src}`);
  const cfg = ctx.cfg, P = ctx.project.id, R = ctx.run.id;
  const cine = cfg.edit_style !== "dasar";
  const dir = runDir(ctx.project, ctx.run);
  const v = (ctx.versionNo || 1) > 1 ? `_v${ctx.versionNo}` : "";
  const out = path.join(dir, `FINAL${v}.mp4`);
  const tmp = (n) => path.join(dir, `_${n}`);

  const cleanup = () => {
    for (const f of ["voice.wav", "cut.wav", "acut.txt", "vcut.txt", "render.mkv", "base.mkv", "comp.txt", "ranges.json", "mixed.mkv", "music.txt"]) fs.rmSync(tmp(f), { force: true });
    for (const f of ["cover_filter.txt", "cover_brand.txt", "cover_l0.txt", "cover_l1.txt", "cover_l2.txt"]) fs.rmSync(path.join(dir, f), { force: true });
  };
  try {
  return await editCore();
  } finally { cleanup(); }
  async function editCore() {
  log(P, R, "info", "Editing: analisis dead-air & format video…");
  const a = await analyze(src);
  if (!a.hasVideo) throw new Error("File ini tidak punya gambar video.");
  const rev = ctx.revision || {};
  const isAiTake = !!ctx.prev.take?.ai_video;
  // subtitle acuan dari pemilik (.srt/.txt) = teks yang pasti benar → dipakai untuk potong & ejaan subtitle
  const refRow = dbget("SELECT subtitle_ref, naskah_ref FROM runs WHERE id=?", R) || {};
  const naskahAsli = (refRow.naskah_ref || "").trim();
  const srtCues = parseSrtCues(refRow.subtitle_ref || "");
  const judged = srtCues ? judgeCues(srtCues, naskahAsli) : null;
  const srtCuts = [];
  if (judged) {
    judged.forEach((c, i) => { if (c.keep) return;
      const prev = judged.slice(0, i).reverse().find((x) => x.keep), next = judged.slice(i + 1).find((x) => x.keep);
      srtCuts.push([Math.max(c.s - 0.05, prev ? prev.e + 0.12 : 0), Math.min(c.e + 0.15, next ? next.s - 0.08 : 1e9)]); });
    log(P, R, "info", `Editing: SRT ${judged.length} baris → dipakai ${judged.filter((c) => c.keep).length}, dibuang ${srtCuts.length}: ${judged.filter((c) => !c.keep).map((c) => `"${c.text}" (${c.why})`).join("; ") || "-"}`);
  }
  const refText = naskahAsli || (judged ? judged.filter((c) => c.keep).map((c) => c.text).join(" ") : parseSubtitle(refRow.subtitle_ref || "")) || ctx.prev.take?.subtitle_text || "";
  const naskahText = refText || (ctx.prev.naskah?.baris || []).map((b) => b.teks).join(" ");
  let smart = null;
  if (cine && cfg.smart_cut !== false && !isAiTake) {
    try {
      log(P, R, "info", "Editing: audit pulau suara (pemotongan cerdas)…");
      const f32 = path.join(dir, "_raw16.f32"), rj = path.join(dir, "_ranges.json"), oj = path.join(dir, "pulau_suara.json");
      await ff(["-y", "-i", src, "-vn", "-ac", "1", "-ar", "16000", "-af", "highpass=f=90", "-f", "f32le", f32]);
      smart = await islandCut({ ctx, f32Path: f32, naskah: naskahText, isRef: !!refText, transcribeRanges: async (ranges) => {
        fs.writeFileSync(rj, JSON.stringify(ranges));
        await sh(process.execPath, [path.join(ROOT, "server", "tools", "transcribe.mjs"), f32, oj, getSettings().whisper_model, rj], { cwd: ROOT });
        return JSON.parse(fs.readFileSync(oj, "utf8")).islands;
      } });
      fs.rmSync(f32, { force: true }); fs.rmSync(rj, { force: true });
      if (smart) log(P, R, "info", `Editing: ${smart.units.length} pulau suara (ambang ${smart.thr} dB, ruangan ${smart.nf} dB) → ${smart.segs.length} segmen, dibuang ${smart.removed.length}: ${[...new Set(smart.removed.map((x) => x.r))].join(", ") || "-"}`);
    } catch (e) { log(P, R, "warn", `Pemotongan cerdas gagal (${e.message.slice(0, 160)}) — pakai deteksi hening`); smart = null; }
  }
  const segs = subtractCuts(subtractCuts(smart?.segs?.length ? smart.segs : keepSegments(a.duration, a.sil), srtCuts), rev.raw_cuts);
  if (!segs.length) throw new Error("Seluruh video terdeteksi hening — cek audio rekaman.");
  const kept = segs.reduce((x, [s, e]) => x + (e - s), 0);
  const fromGuide = cfg.edit_source === "guidebook" && ctx.guideStyle;
  const ov = { ...(fromGuide ? ctx.guideStyle : {}), ...(rev.style || {}) };
  let style = resolveStyle(cfg, ov);
  const MOODY_SDR = "curves=master='0/0 0.1/0.075 0.5/0.48 0.85/0.82 1/0.96',colorbalance=bs=0.035:bm=-0.005:rh=0.01,eq=saturation=0.94:contrast=1.03";
  const gradeOf = (st) => { let gv = cine && cfg.grade ? GRADES[st.grade]?.vf || "" : ""; if (!a.hlg && st.grade === "moody") gv = MOODY_SDR; return [a.hlg ? GRADE_HLG : "", gv, cine ? "unsharp=5:5:0.35:5:5:0" : ""].filter(Boolean).join(","); };
  let gradeVf = gradeOf(style);

  // 1) suara
  let voiceSrc = src, rt = null;
  if (cine) {
    const gaps = smart?.units?.length ? smart.units.slice(1).map((u, k) => [smart.units[k].e + 0.15, u.s - 0.15]).filter(([x, y]) => y - x >= 1.1).sort((p, q) => (q[1] - q[0]) - (p[1] - p[0])) : [];
    rt = await roomTone(src, gaps.length ? gaps : a.sil);
    log(P, R, "info", `Editing: rantai suara (${cfg.mic}${rt ? `, room-tone @${rt.t.toFixed(1)}s nf ${rt.nf} dB` : ", tanpa noise reduction — tidak ada hening ≥1,3 dtk"})…`);
    voiceSrc = tmp("voice.wav");
    await ff(["-y", "-i", src, "-filter_complex", voiceGraph(cfg.mic, rt), "-map", "[out]", "-c:a", "pcm_s16le", voiceSrc]);
  }
  // 2) audio terpotong
  const cutWav = tmp("cut.wav");
  fs.writeFileSync(tmp("acut.txt"), cutAudioGraph(segs));
  await ff(["-y", "-i", voiceSrc, "-/filter_complex", tmp("acut.txt"), "-map", "[ao]", "-c:a", "pcm_s16le", cutWav]);

  // 3) transkrip + subtitle
  let tx = null;
  if (cine) { // transkrip SELALU dibuat: dipakai untuk efek (penekanan, ilustrasi, kartu, teks 3D) walaupun subtitle dimatikan
    try {
      // caption dibuat DULU dari rekaman mentah (per kata) → dipetakan ke waktu video final, jadi potongan, subtitle & efek pasti selaras
      const mapped = (smart?.kept || []).filter((w) => !w.approx).map((w) => ({ w: w.w, s: rawToFinal(segs, w.s), e: rawToFinal(segs, w.e) })).filter((w) => w.s != null && w.e != null && w.e > w.s);
      if (mapped.length >= (smart?.kept?.length || 1) * 0.85) {
        tx = { words: mapped.map((w) => ({ ...w, s: +w.s.toFixed(3), e: +w.e.toFixed(3) })), text: mapped.map((w) => w.w).join(" ") };
        fs.writeFileSync(path.join(dir, "transkrip.json"), JSON.stringify(tx));
      } else tx = await transcribe(cutWav, dir, ctx); // cadangan: transkrip audio yang sudah dipotong
      const norm = (x) => String(x || "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
      for (const f of rev.subtitle_fix || []) { const from = norm(f.dari); if (!from) continue; for (const w of tx.words) if (norm(w.w) === from) w.w = String(f.ke ?? "") + (w.w.match(/[.,!?]+$/)?.[0] || ""); }
      tx.words = tx.words.filter((w) => w.w.trim());
      if (refText) { const al = alignToReference(tx.words, refText); tx.words = al.words; tx.text = tx.words.map((w) => w.w).join(" "); tx.refStats = al.stats; fs.writeFileSync(path.join(dir, "transkrip.json"), JSON.stringify(tx)); log(P, R, "info", `Subtitle diselaraskan ke teks acuan: ${al.stats?.fixed ?? 0} kata dibetulkan, ${al.stats?.inserted ?? 0} disisipkan, ${al.stats?.dropped ?? 0} tidak ditampilkan`); }
    }
    catch (e) { log(P, R, "warn", `Subtitle dilewati: ${e.message.slice(0, 300)}`); tx = null; }
  }

  // 4) rencana grafis (teks 3D + kartu) dari transkrip
  let g = { behind: [], cards: [], illus: [] };
  const isAi = !!ctx.prev.take?.ai_video;
  const behindOn = cfg.behind_text && rev.behind_text !== false && !isAi && !ctx.voMode; // video AI tanpa orang → teks 3D di belakang kepala tidak dipakai
  const subPref = String(cfg.style_preset || "").startsWith("sub:") ? cfg.style_preset : null;
  const autoPreset = !fromGuide && ((cfg.style_preset || "auto") === "auto" || !!subPref) && !rev.style?.preset;
  if (cine && tx?.words?.length) {
    log(P, R, "info", "Editing: AI memilih gaya, momen penekanan, kartu & mood backsound…");
    const audioHint = ctx.prev.naskah?.guidebook?.audio;
    g = await planGraphics(ctx, tx.words, kept, { behind: behindOn, emphasis: true, cards: cfg.cards, music: cfg.backsound, illus: cfg.illustrations === false ? "off" : style.illus, moodHint: typeof audioHint === "string" ? audioHint : "",
      styleLabel: autoPreset ? "" : presetLabel(style.preset), presets: autoPreset ? stylePicks(subPref) : "" });
    const chosen = autoPreset ? pickToPreset(g.gaya) : null;
    if (chosen && (!subPref || chosen.startsWith(subPref.slice(4) + "."))) { style = resolveStyle({ ...cfg, style_preset: chosen }, ov); style.preset = chosen; gradeVf = gradeOf(style); }
    if (!behindOn) { g.emphasis = g.behind; g.behind = []; } else g.emphasis = [];
    if (g.cards.length) fs.writeFileSync(path.join(dir, "cards.ass"), cardsASS(g.cards));
  }
  // satu file efek: subtitle + kinetic hook + penekanan + motion graphic + teks revisi
  const n0 = ctx.prev.naskah || {};
  const hookTxt = cine && cfg.kinetic_hook !== false ? String(rev.hook_text ?? n0.teks_cover ?? (n0.hook || "").split(/\s+/).slice(0, 5).join(" ")) : "";
  const revTexts = (rev.texts || []).map((x) => ({ ...x, s: rawToFinal(segs, x.raw_s), e: rawToFinal(segs, x.raw_e) })).filter((x) => x.s != null && x.e != null && x.e > x.s);
  let fx = false;
  if (cine) {
    fs.writeFileSync(path.join(dir, "fx.ass"), buildFX({ words: tx && cfg.subtitles ? tx.words : [], dur: kept, style, hook: hookTxt, emphasis: g.emphasis || [], iconBeats: behindOn ? g.behind : [], brand: ctx.project.name, topic: ctx.run.topic || n0.judul || "", texts: revTexts, quiet: g.quiet }));
    fx = true;
  }
  const overlays = (g.cards.length ? ",subtitles=filename=cards.ass" : "") + (fx ? `,subtitles=filename=fx.ass:fontsdir='${fontsDirFilter()}'` : "");
  const beats = [...(g.emphasis || []), ...g.behind].map((b) => b.s).sort((x, y) => x - y);
  const lines0 = groupLines(tx?.words || []);
  const cutTimes = []; { let acc = 0; for (let k = 0; k < segs.length - 1; k++) { acc += segs[k][1] - segs[k][0]; cutTimes.push(acc); } }
  const camVf = cine ? cameraFilter(style.camera, kept, beats.length ? beats : lines0.filter((_, i) => i % 3 === 0).map((l) => l.s), lines0, cfg.hide_jumpcuts !== false && !isAiTake ? cutTimes : []) : "";
  const xVf = cine ? extraVf(style) : "";

  // 5) render: potong → 30fps 1080x1920 → grading (+ teks 3D di belakang kepala) → kartu → subtitle
  log(P, R, "info", `Editing: render ${segs.length} potongan, ${a.duration.toFixed(1)}s → ${kept.toFixed(1)}s${a.hlg ? " (HDR HLG → SDR)" : ""}…`);
  const XD = cine && !isAiTake && style.cut_fx !== "none" && segs.length > 1 ? (style.cut_dur || 0.16) : 0;
  const cutV = cutVideoGraph(segs, a.duration, XD, { dissolve: "fade", blur: "hblur", zoom: "zoomin" }[style.cut_fx] || "fade") + `[cv]${[camVf, gradeVf, xVf].filter(Boolean).join(",") || "null"}`;
  if (XD) log(P, R, "info", `Editing: transisi ${style.cut_fx || "dissolve"} ${XD.toFixed(2)} dtk di ${segs.length - 1} sambungan (durasi tetap sama, subtitle tidak bergeser)`);
  const render = tmp("render.mkv");
  const enc = [...vEnc(18), "-g", "30", "-pix_fmt", "yuv420p", "-c:a", "pcm_s16le", "-shortest"];
  if (g.behind.length) {
    const base = tmp("base.mkv");
    fs.writeFileSync(tmp("vcut.txt"), cutV + ",format=yuv420p[vo]");
    await ff(["-y", "-i", src, "-i", cutWav, "-/filter_complex", "_vcut.txt", "-map", "[vo]", "-map", "1:a", ...vEnc(14), "-pix_fmt", "yuv420p", "-c:a", "pcm_s16le", "-shortest", path.basename(base)], { cwd: dir });
    log(P, R, "info", `Editing: matte MODNet untuk ${g.behind.length} teks 3D (${g.behind.map((b) => b.kata).join(", ")})…`);
    fs.writeFileSync(tmp("ranges.json"), JSON.stringify(g.behind.map((b) => ({ id: b.id, s: b.s, e: b.e }))));
    await sh(process.execPath, [path.join(ROOT, "server", "tools", "matte.mjs"), ffmpeg(), base, tmp("ranges.json"), dir], { cwd: ROOT });
    const matte = JSON.parse(fs.readFileSync(path.join(dir, "matte.json"), "utf8"));
    const font = fontFileFor(style.font_title) || fontFile();
    const bf = behindFilter(g.behind, matte, font.replace(/:/g, "\\:"), dir);
    fs.writeFileSync(tmp("comp.txt"), bf.pre + `[${bf.last}]null${overlays},format=yuv420p[vo]`);
    await ff(["-y", "-i", path.basename(base), ...g.behind.flatMap((b) => ["-i", `mask_${b.id}.mp4`]), "-/filter_complex", "_comp.txt", "-map", "[vo]", "-map", "0:a", ...enc, path.basename(render)], { cwd: dir });
    for (const b of g.behind) { fs.rmSync(path.join(dir, `mask_${b.id}.mp4`), { force: true }); fs.rmSync(path.join(dir, `b_${b.id}.txt`), { force: true }); }
    fs.rmSync(path.join(dir, "matte.json"), { force: true });
  } else {
    fs.writeFileSync(tmp("vcut.txt"), cutV + `${overlays},format=yuv420p[vo]`);
    await ff(["-y", "-i", src, "-i", cutWav, "-/filter_complex", "_vcut.txt", "-map", "[vo]", "-map", "1:a", ...enc, path.basename(render)], { cwd: dir });
  }

  // 5b) ilustrasi animasi sesuai arti kata (apel → apel animasi, air → tetes air, …)
  let illusInfo = "-";
  if (cine && g.illus?.length) {
    try {
      const ip = await illusPass(g.illus, { y: style.sub_pos === "tengah" ? 760 : 1010 });
      if (ip) {
        fs.writeFileSync(tmp("illus.txt"), ip.graph);
        const r2 = tmp("render_il.mkv");
        await ff(["-y", "-i", path.basename(render), ...ip.inputs, "-/filter_complex", "_illus.txt", "-map", "[vo]", "-map", "0:a", ...enc, path.basename(r2)], { cwd: dir });
        fs.renameSync(r2, render); illusInfo = ip.list.join(", ");
        log(P, R, "info", `Editing: ${ip.count} ilustrasi animasi — ${illusInfo}`);
      }
    } catch (e) { log(P, R, "warn", `Ilustrasi dilewati: ${e.message.slice(0, 200)}`); }
  }

  // 6) backsound (dicampur sebelum loudness akhir)
  let music = null, mixed = render;
  if (cine && cfg.backsound) {
    const rm = rev.music || {};
    if (rm.off) log(P, R, "info", "Backsound dimatikan (revisi)");
    else try {
      const mcfg = { ...cfg, ...(rm.mood ? { music_mood: rm.mood } : {}), ...(rm.body_pct != null ? { music_body_pct: rm.body_pct } : {}), ...(rm.hook_pct != null ? { music_hook_pct: rm.hook_pct } : {}) };
      music = await addBacksound({ ctx: { ...ctx, cfg: mcfg }, g: { ...g, mood: g.mood || style.music }, kept, render, dir, tmp }); mixed = tmp("mixed.mkv");
    }
    catch (err) { log(P, R, "warn", `Backsound dilewati: ${err.message.slice(0, 300)}`); }
  }
  // 7) loudness akhir
  const loud = await finishLoudness(mixed, out);

  // 6) cover dari momen jeda + teks
  const n = ctx.prev.naskah || {};
  const coverText = String(rev.cover?.teks || n.teks_cover || (n.hook || n.judul || ctx.run.topic || "").split(/\s+/).slice(0, 5).join(" ")).trim();
  const covRaw = rev.cover?.raw_t != null ? rawToFinal(segs, rev.cover.raw_t) : null;
  const coverT = covRaw != null ? covRaw : tx?.words?.length ? pauseMoment(tx.words, kept) : kept * 0.35;
  const cover = await makeCover({ src, rawT: toRaw(segs, coverT), gradeVf, dir, v, text: cine ? coverText : "", brand: ctx.project.name, fontPath: cine ? fontFileFor(style.font_title) : null, textColor: "0x" + String(style.text).replace("#", ""), accent: "0x" + String(style.accent).replace("#", "") });

  for (const f of ["voice.wav", "cut.wav", "acut.txt", "vcut.txt", "render.mkv", "base.mkv", "comp.txt", "ranges.json"]) fs.rmSync(tmp(f), { force: true });
  return {
    video_final: out, cover: cover.jpg, cover_png: cover.png,
    gaya: cine ? `${presetLabel(presetKey(style.preset)) || "kustom"}${fromGuide ? " (dari guidebook naskah)" : autoPreset ? " (dipilih AI)" : ""}` : "dasar",
    sumber_gaya: cine ? (fromGuide ? "Guidebook naskah" : "Studio gaya editing") : "-",
    _guide_style: fromGuide ? ctx.guideStyle : null,
    detail_gaya: cine ? `font ${style.font_title} / ${style.font_sub} · subtitle ${style.sub_style} · kinetic ${style.kinetic} · grading ${style.grade} · kamera ${style.camera} · motion ${style.motions.join(", ") || "-"}` : "-",
    _style: style, _segs: segs, _revisi: rev,
    durasi_awal: +a.duration.toFixed(2), durasi_akhir: +kept.toFixed(2), potongan: segs.length, dead_air_dibuang: +(a.duration - kept).toFixed(2),
    hdr_hlg: a.hlg, grading: !!(cine && cfg.grade), suara: cine ? `${cfg.mic}${rt ? ` · NR nf ${rt.nf} dB` : ""}` : "dasar",
    subtitle: tx ? `${tx.words.length} kata` : "tidak", loudness: `${loud.lufs} LUFS · peak ${loud.peak} dBFS`,
    teks_cover: cine ? coverText : "", cover_detik: +coverT.toFixed(2),
    teks_3d: g.behind.map((b) => `${b.kata} (${b.s}–${b.e}s)`).join(" · ") || "-",
    penekanan: (g.emphasis || []).map((b) => `${b.kata} (${b.s}s)`).join(" · ") || "-",
    revisi_diterapkan: rev.ringkasan || "-",
    ilustrasi: illusInfo,
    transisi: XD ? `${style.cut_fx || "dissolve"} ${XD.toFixed(2)} dtk` : "potong langsung",
    cek_srt: judged ? judged.filter((c) => !c.keep).map((c) => `${c.s.toFixed(1)}s "${c.text}" → ${c.why}`).join(" | ") || "semua baris SRT dipakai" : "tidak ada SRT",
    subtitle_acuan: refText ? (tx?.refStats ? `dipakai · ${tx.refStats.fixed} kata dibetulkan, ${tx.refStats.inserted} disisipkan, ${tx.refStats.dropped} tidak ditampilkan` : "dipakai") : "tidak ada",
    pemotongan: smart ? `audit pulau suara · ${segs.length} segmen · dibuang: ${smart.removed.map((x) => `${x.s.toFixed(1)}s "${x.t.slice(0, 40)}" (${x.r})`).join(" | ").slice(0, 900) || "-"}` : `deteksi hening (${isAiTake ? "video AI" : "cadangan"})`,
    cek_potongan: (() => { if (!tx?.words?.length) return "-"; const c = checkCut(tx.words, naskahText); return [c.cover != null ? `cakupan naskah ${c.cover}%` : "", c.issues.length ? "PERIKSA: " + c.issues.join("; ") : "tidak ada kalimat dobel"].filter(Boolean).join(" · "); })(),
    kartu: g.cards.map((c) => `${c.tipe}: ${c.label ? c.label + " — " : ""}${c.tipe === "hp" ? `${c.judul || c.layar} — ${(c.baris || []).map((b) => b.teks).join(" / ")}` : c.teks} (${c.s}s)`).join(" · ") || "-",
    backsound: music ? `${music.sumber} · mood ${music.mood}` : "tidak",
    peta_volume_backsound: music?.peta || "-",
    transkrip: tx?.text?.trim() || "",
  };
  }
}

// Campur backsound ke audio hasil render. Musik dinormalkan dulu ke -14 LUFS lalu diatur volumenya per bagian.
async function addBacksound({ ctx, g, kept, render, dir, tmp }) {
  const cfg = ctx.cfg;
  const mood = normMood(cfg.music_mood && cfg.music_mood !== "auto" ? cfg.music_mood : g.mood || "sedih");
  const track = pickTrack(mood, ctx.run.id + (ctx.versionNo || 1) - 1);
  const hookEnd = Math.min(3, kept * 0.15);
  const hookVol = (cfg.music_hook_pct ?? 4) / 100, bodyVol = (cfg.music_body_pct ?? 11) / 100;
  const quiet = g.quiet && g.quiet[1] < kept - 2.5 ? g.quiet : null;
  const vol = volumeExpr({ dur: kept, hookEnd, hookVol, bodyVol, quiet });
  const src = track
    ? `[1:a]aloop=loop=-1:size=2e9,atrim=0:${kept.toFixed(2)},aformat=sample_rates=48000:channel_layouts=stereo,loudnorm=I=-14:TP=-2[m0];`
    : padGraph(mood, kept, "p0") + ";[p0]loudnorm=I=-14:TP=-2[m0];";
  fs.writeFileSync(tmp("music.txt"), src + `[m0]volume='${vol}':eval=frame[m];[0:a]aformat=sample_rates=48000:channel_layouts=stereo[v];[v][m]amix=inputs=2:duration=first:normalize=0[ao]`);
  await ff(["-y", "-i", path.basename(render), ...(track ? ["-i", track] : []), "-/filter_complex", "_music.txt", "-map", "0:v", "-map", "[ao]", "-c:v", "copy", "-c:a", "pcm_s16le", "_mixed.mkv"], { cwd: dir });
  const pct = (x) => Math.round(x * 100) + "%";
  const peta = [`0–${hookEnd.toFixed(1)}s hook ${pct(hookVol)}`, `badan ${pct(bodyVol)}`,
    quiet ? `${quiet[0]}–${quiet[1]}s 0% ("${(g.quiet_text || "").slice(0, 60)}")` : null, `fade out ${(kept - 2).toFixed(1)}–${kept.toFixed(1)}s`].filter(Boolean).join(" · ");
  return { mood, sumber: track ? path.basename(track) : "pad generatif (folder mood kosong)", peta };
}
