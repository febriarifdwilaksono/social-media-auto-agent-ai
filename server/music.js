// Backsound (Guidebook Jurnal Ebi): instrumental, 0–5% di hook, 10–12% di badan, 0% di momen paling nyakit, fade out 2 dtk.
// Sumber musik: folder pustaka per mood (isi dengan musik berlisensi: YouTube Audio Library, Pixabay Music, dll).
// Kalau folder mood kosong → pad piano-ambient dibuat otomatis (ffmpeg) supaya tetap ada backsound.
import fs from "node:fs";
import path from "node:path";
import { getSettings, DATA } from "./db.js";

export const MOODS = {
  sedih: "sad piano / night ambient — untuk curhat, cerita jatuh",
  harapan: "hopeful piano + strings — untuk bangkit, pesan ke penonton",
  tenang: "lo-fi / ambient netral — untuk edukasi, tips",
};
const AUDIO = /\.(mp3|wav|m4a|aac|flac|ogg)$/i;

export function musicDir() {
  const d = getSettings().music_dir || path.join(DATA, "backsound");
  for (const m of Object.keys(MOODS)) fs.mkdirSync(path.join(d, m), { recursive: true });
  const readme = path.join(d, "BACA DULU.txt");
  if (!fs.existsSync(readme)) fs.writeFileSync(readme,
    "Taruh musik instrumental berlisensi di folder sesuai mood:\n" +
    Object.entries(MOODS).map(([k, v]) => `- ${k}\\  : ${v}`).join("\n") +
    "\n\nSumber gratis & aman: YouTube Audio Library (studio.youtube.com > Audio Library), Pixabay Music.\n" +
    "Jangan pakai lagu populer/trending tanpa lisensi — video bisa di-mute atau kena klaim hak cipta.\n" +
    "Kalau folder kosong, sistem membuat pad piano-ambient otomatis.\n");
  return d;
}

export function listTracks() {
  const d = musicDir();
  return Object.fromEntries(Object.keys(MOODS).map((m) => [m, fs.readdirSync(path.join(d, m)).filter((f) => AUDIO.test(f))]));
}

export const normMood = (m) => Object.keys(MOODS).find((k) => String(m || "").toLowerCase().includes(k)) || "tenang";
export function pickTrack(mood, seed) {
  const d = musicDir();
  mood = normMood(mood);
  const files = fs.readdirSync(path.join(d, mood)).filter((f) => AUDIO.test(f)).sort();
  if (!files.length) return null;
  return path.join(d, mood, files[seed % files.length]);
}

// Pad generatif: progresi akor lembut + gema ruang. Bukan pengganti musik asli, tapi aman hak cipta.
const NOTE = { A2: 110, C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196, A3: 220, B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440 };
const PROG = {
  sedih: [["A2", "E3", "A3", "C4"], ["F3", "A3", "C4", "F4"], ["C3", "G3", "C4", "E4"], ["G3", "B3", "D4", "G4"]],
  harapan: [["C3", "G3", "C4", "E4"], ["G3", "B3", "D4", "G4"], ["A2", "E3", "A3", "C4"], ["F3", "A3", "C4", "F4"]],
  tenang: [["F3", "A3", "C4", "E4"], ["C3", "G3", "C4", "E4"], ["D3", "A3", "D4", "F4"], ["C3", "G3", "C4", "E4"]],
};
export function padGraph(mood, duration, label = "pad") {
  const D = 4; // detik per akor
  const n = Math.ceil(duration / D) + 1;
  const prog = PROG[mood] || PROG.tenang;
  const parts = [];
  for (let i = 0; i < n; i++) {
    const notes = prog[i % prog.length];
    const sum = notes.map((k, j) => `${(0.16 / (1 + j * 0.25)).toFixed(3)}*sin(2*PI*${NOTE[k]}*t)`).join("+");
    parts.push(`aevalsrc='(${sum})*min(1\\,t/1.2)*min(1\\,(${D}-t)/1.2)':s=48000:d=${D}[c${i}]`);
  }
  return parts.join(";") + ";" + parts.map((_, i) => `[c${i}]`).join("") +
    `concat=n=${n}:v=0:a=1,lowpass=f=1600,aecho=0.8:0.75:80|160|260:0.35|0.25|0.15,tremolo=f=0.18:d=0.15,atrim=0:${duration.toFixed(2)},aformat=channel_layouts=stereo[${label}]`;
}

// Peta volume: hook rendah, badan sedang, hening di momen paling nyakit, fade out 2 dtk.
export function volumeExpr({ dur, hookEnd, hookVol, bodyVol, quiet }) {
  const ramp = 0.6;
  let body = `if(lt(t\\,${hookEnd})\\,${hookVol}\\,${hookVol}+(${bodyVol}-${hookVol})*min(1\\,(t-${hookEnd})/${ramp}))`;
  if (quiet) {
    const [qs, qe] = quiet;
    // turun ke 0 sebelum momen, naik lagi pelan sesudahnya
    body = `(${body})*if(lt(t\\,${qs - ramp})\\,1\\,if(lt(t\\,${qs})\\,(${qs}-t)/${ramp}\\,if(lt(t\\,${qe})\\,0\\,min(1\\,(t-${qe})/1.5))))`;
  }
  return `(${body})*min(1\\,max(0\\,(${dur}-t)/2))`;
}
