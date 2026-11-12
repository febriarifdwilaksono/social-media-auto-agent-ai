// Subtitle acuan dari pemilik (.srt / .txt): teks yang PASTI benar.
// Dipakai untuk (1) membetulkan kata subtitle hasil Whisper, (2) acuan keputusan potong (mana yang dobel / salah ucap).
const norm = (w) => String(w || "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

// .srt / .vtt / .txt → teks polos
export function parseSubtitle(raw) {
  const s = String(raw || "").replace(/\r/g, "").replace(/^﻿/, "");
  const isSrt = /\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}\s*-->/.test(s);
  const lines = s.split("\n").map((l) => l.trim()).filter(Boolean)
    .filter((l) => !(isSrt && (/^\d+$/.test(l) || /-->/.test(l) || /^WEBVTT/i.test(l))))
    .map((l) => l.replace(/<[^>]+>/g, "").replace(/\{[^}]+\}/g, ""));
  return lines.join(" ").replace(/\s+/g, " ").trim();
}

const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
const subCost = (a, b) => { if (a === b) return 0; if (!a || !b) return 1; if (/^\d+$/.test(a) || /^\d+$/.test(b)) return 0.6; const l = lev(a, b); return l <= 1 ? 0.25 : l <= 2 && Math.min(a.length, b.length) >= 5 ? 0.5 : 0.9; };

// Selaraskan kata hasil transkrip (dengan waktu) ke teks acuan (tanpa waktu).
// Hasil: kata dengan EJAAN dari acuan, WAKTU dari transkrip. Kata acuan yang tak terdengar ditempel ke kata sebelumnya.
export function alignToReference(words, refText) {
  const ref = String(refText || "").split(/\s+/).filter(Boolean);
  if (!words.length || !ref.length) return { words, stats: null };
  const H = words.map((w) => norm(w.w)), R = ref.map(norm);
  const n = H.length, m = R.length;
  // DP edit-distance (batasi ukuran supaya tetap cepat untuk video ±3 menit)
  if (n * m > 4e6) return { words, stats: { skipped: true } };
  const D = Array.from({ length: n + 1 }, () => new Float32Array(m + 1));
  const B = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1)); // 1=diag 2=up(hapus kata hyp) 3=left(sisip kata ref)
  for (let i = 1; i <= n; i++) { D[i][0] = i; B[i][0] = 2; }
  for (let j = 1; j <= m; j++) { D[0][j] = j; B[0][j] = 3; }
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const d = D[i - 1][j - 1] + subCost(H[i - 1], R[j - 1]), u = D[i - 1][j] + 1, l = D[i][j - 1] + 1;
    if (d <= u && d <= l) { D[i][j] = d; B[i][j] = 1; } else if (u <= l) { D[i][j] = u; B[i][j] = 2; } else { D[i][j] = l; B[i][j] = 3; }
  }
  const pairs = []; let i = n, j = m;
  while (i > 0 || j > 0) { const b = B[i][j]; if (b === 1) { pairs.push([i - 1, j - 1]); i--; j--; } else if (b === 2) { pairs.push([i - 1, null]); i--; } else { pairs.push([null, j - 1]); j--; } }
  pairs.reverse();
  const out = []; let fixed = 0, dropped = 0, inserted = 0, pend = [];
  for (const [h, r] of pairs) {
    if (h != null && r != null) {
      const w = { ...words[h], w: [...pend, ref[r]].join(" ") }; pend = [];
      if (norm(words[h].w) !== R[r]) fixed++;
      out.push(w);
    } else if (r != null) { // kata acuan tak terdengar
      inserted++;
      if (out.length) out.at(-1).w += " " + ref[r]; else pend.push(ref[r]);
    } else dropped++; // terdengar tapi tak ada di acuan (sisa salah ucap/filler) → tidak ditampilkan
  }
  return { words: out, stats: { fixed, dropped, inserted, total: m } };
}

// ── SRT bertimestamp dari video (mis. auto-caption CapCut) ──
const toSec = (t) => { const m = t.replace(",", ".").split(":").map(Number); return m.length === 3 ? m[0] * 3600 + m[1] * 60 + m[2] : m[0] * 60 + m[1]; };
export function parseSrtCues(raw) {
  const s = String(raw || "").replace(/\r/g, "").replace(/^\uFEFF/, "");
  const out = [];
  for (const block of s.split(/\n\s*\n/)) {
    const m = block.match(/(\d{1,2}:\d{2}(?::\d{2})?[,.]\d{1,3})\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?[,.]\d{1,3})/);
    if (!m) continue;
    const text = block.slice(block.indexOf(m[0]) + m[0].length).replace(/<[^>]+>/g, "").replace(/\{[^}]+\}/g, "").replace(/\s+/g, " ").trim();
    if (text) out.push({ s: toSec(m[1]), e: toSec(m[2]), text });
  }
  return out.length >= 2 ? out : null;
}
const toks = (t) => String(t).split(/\s+/).map(norm).filter(Boolean);
const same = (a, b) => a === b || (a.length >= 5 && lev(a, b) <= 1);
// a = awal (prefix) dari b, toleran 1 kata salah dengar
const isPrefix = (a, b) => { if (!a.length || a.length > b.length) return false; let bad = 0; for (let i = 0; i < a.length; i++) if (!same(a[i], b[i])) bad++; return bad <= (a.length >= 4 ? 1 : 0); };
// a terkandung di b (urut) → take ulang yang lebih lengkap
const contained = (a, b) => { let j = 0; for (const w of b) if (j < a.length && same(a[j], w)) j++; return a.length >= 2 && j >= a.length - (a.length >= 5 ? 1 : 0); };

// Tentukan cue mana yang BENAR (dipakai) dan mana yang SALAH (false start / take ulang / di luar naskah).
// Prinsip: take TERAKHIR yang paling lengkap yang dipakai.
export function judgeCues(cues, naskah = "") {
  const C = cues.map((c) => ({ ...c, t: toks(c.text), keep: true, why: "" }));
  for (let i = 0; i < C.length; i++) {
    for (let j = i + 1; j < C.length && C[j].s - C[i].e < 20; j++) {
      const a = C[i].t, b = C[j].t;
      if (isPrefix(a, b)) { C[i].keep = false; C[i].why = a.length === b.length ? "diulang (take ulang)" : "false start, diulang lengkap di detik " + C[j].s.toFixed(1); break; }
      if (contained(a, b)) { C[i].keep = false; C[i].why = "take ulang, versi lengkap di detik " + C[j].s.toFixed(1); break; }
    }
  }
  // naskah asli: cue yang hampir tidak ada di naskah = omongan di luar naskah
  const N = toks(naskah);
  if (N.length >= 5) {
    const bag = new Set(N);
    for (const c of C) if (c.keep && c.t.length >= 3) {
      const hit = c.t.filter((w) => bag.has(w) || N.some((n) => same(n, w))).length / c.t.length;
      if (hit < 0.35) { c.keep = false; c.why = "tidak ada di naskah asli"; }
    }
  }
  return C.map(({ t, ...c }) => c);
}
