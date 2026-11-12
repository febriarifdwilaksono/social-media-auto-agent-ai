// Pemotongan cerdas metode "audit pulau suara" (guidebook Jurnal Ebi):
//  1) cari pulau suara dari energi audio, ambang menyesuaikan kebisingan ruangan (batas potong akurat dari audio)
//  2) tiap pulau ditranskrip sendiri
//  3) heuristik + AI memutuskan pulau mana yang dibuang: false start, kalimat dobel (sisakan take terakhir),
//     salah ucap yang dikoreksi, aba-aba ("salah", "ulang"), filler, obrolan di luar isi
//  4) segmen = pulau yang dipakai + jarak aman, jeda pendek dipertahankan supaya napas alami
import fs from "node:fs";
import { completeJSON } from "./ai.js";
import { log } from "./db.js";
import { alignToReference } from "./subref.js";

const norm = (w) => String(w || "").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
const FILLER = /^(e+|e+h|e+m+|h+m+|m+|uh+|um+|anu|hai|ha+|oke|ok|hmm+)$/;
const RESTART = /\b(salah|ulang|ulangi|eh salah|cut|bentar|sorry|tunggu)\b/;

// ---------- 1) pulau suara ----------
export function findIslands(f32Path) {
  const buf = fs.readFileSync(f32Path);
  const a = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
  const HOP = 320; // 20 ms @16k
  const db = [];
  for (let i = 0; i < a.length; i += HOP) { let s = 0; const e = Math.min(a.length, i + HOP); for (let k = i; k < e; k++) s += a[k] * a[k]; db.push(10 * Math.log10(s / Math.max(1, e - i) + 1e-12)); }
  const sorted = [...db].sort((x, y) => x - y);
  const nf = sorted[Math.floor(sorted.length * 0.1)];
  const peak = sorted[Math.floor(sorted.length * 0.95)];
  const thr = Math.max(nf + 9, Math.min(peak - 22, nf + 18), -58); // di atas kebisingan ruangan, di bawah suara bicara
  const isl = []; let st = null;
  db.forEach((v, i) => { if (v > thr) { if (st === null) st = i; } else if (st !== null) { isl.push([st, i]); st = null; } });
  if (st !== null) isl.push([st, db.length]);
  // gabung celah < 0,25 dtk, buang pulau < 0,12 dtk
  const merged = [];
  for (const [s, e] of isl) { const last = merged.at(-1); if (last && (s - last[1]) * 0.02 < 0.25) last[1] = e; else merged.push([s, e]); }
  return { islands: merged.filter(([s, e]) => (e - s) * 0.02 >= 0.12).map(([s, e]) => [+(s * 0.02).toFixed(3), +(e * 0.02).toFixed(3)]), nf: Math.round(nf), thr: Math.round(thr), duration: a.length / 16000 };
}

// ---------- 3) keputusan ----------
const sim = (a, b) => { const A = norm(a).split(" ").filter(Boolean), B = new Set(norm(b).split(" ").filter(Boolean)); if (!A.length || !B.size) return 0; return A.filter((w) => B.has(w)).length / Math.max(A.length, B.size); };

function heuristics(units, naskah) {
  const del = new Map();
  const nk = " " + norm(naskah) + " ";
  units.forEach((u, i) => {
    const t = norm(u.text);
    if (!t) del.set(i, "hening / napas");
    else if (/^(terima kasih|terima kasih (telah|sudah) menonton|selamat menonton|sampai jumpa|jangan lupa (like|subscribe).*|subscribe|hai|halo)\.?$/.test(t) && !nk.includes(" " + t + " ")) del.set(i, "ngawur (salah dengar)");
    else if (t.split(" ").every((w) => FILLER.test(w))) del.set(i, "filler");
    else if (t.split(" ").length <= 3 && RESTART.test(t)) del.set(i, "aba-aba ulang");
  });
  for (let i = 0; i < units.length; i++) {
    if (del.has(i)) continue;
    const t = norm(units[i].text); if (!t) continue;
    for (let j = i + 1; j < units.length && units[j].s - units[i].e < 25; j++) {
      if (del.has(j)) continue;
      const u = norm(units[j].text); if (!u) continue;
      const twiceInScript = nk.split(" " + t + " ").length - 1 >= 2;
      if (!twiceInScript && t.split(" ").length >= 2 && sim(t, u) >= 0.6) { del.set(i, "kalimat diulang (dipakai take terakhir)"); break; }
      if (j === i + 1 && t.split(" ").length <= 4 && u.startsWith(t.split(" ").slice(0, 2).join(" ")) && u.length > t.length) { del.set(i, "false start"); break; }
    }
  }
  units.forEach((u, i) => { if (del.get(i) === "aba-aba ulang" && i > 0 && i + 1 < units.length && sim(units[i - 1].text, units[i + 1].text) >= 0.35) del.set(i - 1, "salah ucap dikoreksi"); });
  return del;
}

async function aiDecide(ctx, units, naskah) {
  const list = units.map((u, i) => `${i} [${u.s.toFixed(1)}–${u.e.toFixed(1)}s] ${u.text || "(hening)"}`).join("\n");
  try {
    const out = await completeJSON({
      projectConfig: ctx.cfg,
      system: `Kamu editor video senior. Rekaman talking-head dipecah jadi "pulau suara" (potongan ucapan di antara jeda). Pilih pulau yang HARUS DIBUANG supaya hasilnya rapi seperti diedit manusia profesional.
Buang: false start (kalimat terputus lalu diulang), kalimat yang diulang (SISAKAN take TERAKHIR yang paling lengkap), salah ucap yang langsung dikoreksi, aba-aba ("oke", "ulang", "salah", "cut", "bentar"), filler ("eee", "emm"), obrolan di luar isi (sebelum mulai / sesudah selesai), dan transkrip ngawur yang jelas bukan ucapan (mis. "Hai" di jeda).
JANGAN buang isi yang hanya diucapkan sekali. Kalau ragu, simpan.`,
      user: `${naskah ? `NASKAH (acuan isi):\n${naskah.slice(0, 4000)}\n\n` : ""}PULAU SUARA:\n${list.slice(0, 20000)}\n\nBalas JSON: {"buang":[{"pulau":indeks,"alasan":"false start|dobel|salah ucap|aba-aba|filler|di luar isi|ngawur"}]}`,
    });
    return (out.buang || []).filter((b) => Number.isInteger(+b.pulau) && units[+b.pulau]).map((b) => [+b.pulau, String(b.alasan || "AI")]);
  } catch (e) { log(ctx.project.id, ctx.run.id, "warn", `AI penanda potongan gagal (${e.message.slice(0, 80)}) — pakai deteksi otomatis`); return []; }
}

export async function islandCut({ ctx, f32Path, naskah, transcribeRanges, _units, isRef = false }) {
  const det = _units ? { islands: _units.map((u) => [u.s, u.e]), duration: _units.at(-1).e + 1, nf: 0, thr: 0 } : findIslands(f32Path); // _units: untuk uji
  if (det.islands.length < 2) return null;
  const tx = _units || await transcribeRanges(det.islands);
  const units = tx.map((u) => ({ s: u.s, e: u.e, text: u.text, words: u.words || [] }));
  const del = heuristics(units, naskah);
  // usulan AI hanya diterima kalau ada bukti: ada take lain yang mirip, atau isinya memang filler/aba-aba.
  // Isi yang diucapkan sekali tidak pernah dibuang AI.
  for (const [i, r] of (ctx.noAI ? [] : await aiDecide(ctx, units, naskah))) {
    if (del.has(i)) continue;
    const t = norm(units[i].text);
    const words = t.split(" ").filter(Boolean);
    const similar = units.some((u, j) => j !== i && Math.abs(u.s - units[i].s) < 30 && (sim(t, u.text) >= 0.5 || norm(u.text).startsWith(words.slice(0, 2).join(" "))));
    const fillerish = words.every((w) => FILLER.test(w)) || (words.length <= 3 && RESTART.test(t));
    if (similar || fillerish) del.set(i, r);
  }
  // kalimat yang diucapkan berulang (take ulang): sisakan TEPAT SATU, yaitu take terakhir
  const nk = " " + norm(naskah) + " ";
  const groups = [];
  units.forEach((u, i) => {
    const t = norm(u.text);
    if (!t || t.split(" ").length < 2 || /salah ucap|aba-aba|ngawur|hening/.test(del.get(i) || "")) return;
    const g = groups.find((x) => sim(units[x.at(-1)].text, u.text) >= 0.6 && u.s - units[x.at(-1)].e < 25);
    if (g) g.push(i); else groups.push([i]);
  });
  for (const g of groups) {
    if (g.length < 2 || nk.split(" " + norm(units[g[0]].text) + " ").length - 1 >= 2) continue; // pengulangan yang memang ada di naskah dibiarkan
    g.forEach((i, k) => { if (k < g.length - 1) del.set(i, "kalimat diulang (dipakai take terakhir)"); else del.delete(i); });
  }
  if (del.size > units.length * 0.6) { log(ctx.project.id, ctx.run.id, "warn", "Penanda potongan membuang >60% — diabaikan"); del.clear(); }

  // ---- tingkat KATA (caption per kata dari rekaman mentah): bersihkan dobel/koreksi di DALAM satu tarikan napas ----
  const W = units.flatMap((u, i) => (del.has(i) ? [] : u.words.map((w) => ({ ...w }))));
  const wdel = new Map();
  const wn = (x) => norm(x.w).replace(/ /g, "");
  // bentuk baku untuk membandingkan: bahasa gaul disamakan, angka jadi "#"
  // bentuk baku: bahasa gaul disamakan; angka hanya disamakan setelah tahun/nomor/pasal/ayat (koreksi angka)
  const SLANG = { gua: "gue", gw: "gue", lu: "lo", elu: "lo", kalo: "kalau", klo: "kalau", gak: "nggak", ga: "nggak", enggak: "nggak", udah: "sudah", tau: "tahu", ngerasa: "merasa", bener: "benar", aja: "saja", emang: "memang" };
  const canon = (i) => { const v = wn(W[i]); if (/^\d+$/.test(v) && /^(tahun|nomor|pasal|ayat|no)$/.test(wn(W[i - 1] || {}))) return "#"; return SLANG[v] || v; };
  const lev = (a, b) => { if (Math.abs(a.length - b.length) > 1) return 9; const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
  const feq = (a, b) => a === b || (a.length >= 6 && b.length >= 6 && lev(a, b) <= 1);
  const same = (i, j, n) => { for (let k = 0; k < n; k++) if (!feq(canon(i + k), canon(j + k))) return false; return true; };
  const gapBefore = (j) => (j > 0 ? W[j].s - W[j - 1].e : 1);
  W.forEach((w, i) => { if (FILLER.test(wn(w))) wdel.set(i, "filler"); });
  // kata tunggal yang langsung diulang ("Padahal Padahal")
  W.forEach((w, i) => { const nx = W[i + 1]; if (nx && !wdel.has(i) && canon(i) === canon(i + 1) && nx.s - w.e < 0.8 && nx.s - w.e > 0.18 && !/^-|-$/.test(nx.w) && !/-$/.test(w.w) && wn(w).length >= 3 && nk.indexOf(" " + wn(w) + " " + wn(w) + " ") < 0) wdel.set(i, "kata diulang"); });
  // frasa diulang: dua+ kata yang sama persis (setelah dibakukan) dalam 8 dtk
  for (let n = 8; n >= 2; n--) {
    for (let i = 0; i + n <= W.length; i++) {
      if ([...Array(n).keys()].some((k) => wdel.has(i + k))) continue;
      const words = W.slice(i, i + n).map((_, k) => canon(i + k));
      const hasNum = words.includes("#");
      if (!words.some((x) => x.length >= 4) || words.join("").length < (hasNum ? 5 : 7) || nk.split(" " + W.slice(i, i + n).map(wn).join(" ") + " ").length - 1 >= 2) continue;
      for (let j = i + n; j + n <= W.length && W[j].s - W[i].s < 8; j++) {
        if (!same(i, j, n)) continue;
        if (j - i <= n + 2) { for (let k = i; k < j; k++) if (!wdel.has(k)) wdel.set(k, "kata/kalimat diulang (dipakai yang terakhir)"); }
        else if (n >= 3 || (hasNum && W[j].s - W[i].s < 6)) { for (let k = i; k < i + n; k++) if (!wdel.has(k)) wdel.set(k, "kalimat diulang (dipakai yang terakhir)"); }
        break;
      }
    }
  }
  // false start: 1–3 kata, jeda, lalu diulang dari awal dengan 2 kata pertama sama ("Dan kalo... Dan kalau istri")
  for (let i = 0; i < W.length; i++) {
    if (wdel.has(i)) continue;
    for (let n = 1; n <= 3; n++) {
      const j = i + n; if (j + 1 >= W.length) break;
      if (canon(i) === canon(j) && (n === 1 || feq(canon(i + 1), canon(j + 1))) && gapBefore(j) > 0.2 && W[j - 1].e - W[i].s < 2 && W.slice(i, j).every((_, k) => !wdel.has(i + k))) { for (let k = i; k < j; k++) wdel.set(k, "false start"); break; }
    }
  }
  // subtitle acuan dari pemilik = teks final yang pasti: ucapan yang tidak ada di acuan (salah ucap, take ulang, omongan di luar naskah) ikut dibuang
  if (isRef && naskah) {
    const idx = W.map((w, k) => ({ ...w, k })).filter((w) => !wdel.has(w.k));
    // kata berstrip (Undang-Undang, amit-amit) dipecah dulu supaya cocok dengan cara Whisper menulisnya
    const refSplit = naskah.replace(/(\p{L})-(\p{L})/gu, "$1 $2");
    const al = alignToReference(idx.map((w) => ({ w: w.w.replace(/^-+|-+$/g, ""), s: w.s, e: w.e, k: w.k })), refSplit);
    if (al.stats && !al.stats.skipped) {
      const matched = new Set(al.words.map((w) => w.k));
      const un = idx.filter((w) => !matched.has(w.k));
      // buang hanya kalau tidak terlalu banyak (>30% = acuan kemungkinan beda video)
      if (un.length <= idx.length * 0.3) {
        // kelompokkan kata tak cocok yang berurutan. Kata tunggal/2 kata yang MENEMPEL ke kalimat (tanpa jeda) = SRT cuma meringkas
        // (mis. "42 juta rupiah" ditulis "42 juta") → suaranya JANGAN dipotong (memotongnya ikut memakan kata sebelumnya), cukup tak tampil di subtitle.
        const unK = new Set(un.map((w) => w.k)), runs = []; let curR = null;
        idx.forEach((w, n) => { if (unK.has(w.k)) { if (!curR) runs.push((curR = { a: n, b: n })); else curR.b = n; } else curR = null; });
        for (const r of runs) {
          const ws = idx.slice(r.a, r.b + 1), prev = idx[r.a - 1], next = idx[r.b + 1];
          const attached = (prev && ws[0].s - prev.e < 0.25) || (next && next.s - ws.at(-1).e < 0.25);
          if (ws.length <= 2 && attached) continue;
          for (const w of ws) if (!FILLER.test(wn(w))) wdel.set(w.k, "tidak ada di subtitle acuan");
        }
      }
      else log(ctx.project.id, ctx.run.id, "warn", `Subtitle acuan berbeda jauh dari rekaman (${un.length}/${idx.length} kata tidak cocok) — hanya dipakai untuk ejaan`);
    }
  }
  // pengaman: kalau aturan kata membuang terlalu banyak (>15% kata), batalkan — lebih baik ada sedikit dobel daripada isi hilang
  if (!isRef && [...wdel.values()].filter((r) => r !== "filler").length > W.length * 0.15) { log(ctx.project.id, ctx.run.id, "warn", "Aturan tingkat kata membuang >15% kata — dibatalkan"); for (const [k, r] of [...wdel]) if (r !== "filler") wdel.delete(k); }
  // "… tahun 2004. Salah. tahun 2024" di dalam pulau
  W.forEach((w, i) => {
    if (!RESTART.test(wn(w)) || i === 0) return;
    let a = i - 1; while (a > 0 && i - a < 10 && W[a].s - W[a - 1].e < 0.35) a--;
    if (W[i + 1] && (wn(W[a]) === wn(W[i + 1]) || wn(W[a + 1] || {}) === wn(W[i + 2] || {}))) for (let k = a; k <= i; k++) wdel.set(k, "salah ucap dikoreksi");
    else wdel.set(i, "aba-aba ulang");
  });
  const kept = W.filter((_, i) => !wdel.has(i));

  // segmen dari kata yang dipakai: potong di antara kata, jeda ≤0,55 dtk dipertahankan (napas alami)
  const PRE = 0.1, POST = 0.2, KEEPGAP = 0.55;
  const segs = [];
  let prevIdx = -2;
  W.forEach((w, i) => {
    if (wdel.has(i)) return;
    const prevW = W[i - 1], nextW = W[i + 1];
    const s = Math.max(prevW ? prevW.e + 0.03 : 0, w.s - PRE, 0), e = Math.min(nextW ? nextW.s - 0.03 : det.duration, w.e + POST, det.duration);
    const last = segs.at(-1);
    if (last && prevIdx === i - 1 && w.s - W[i - 1].e <= KEEPGAP) last[1] = Math.max(last[1], e);
    else segs.push([s, Math.max(e, s + 0.15)]);
    prevIdx = i;
  });
  const removed = [
    ...[...del.entries()].filter(([i]) => units[i].text).map(([i, r]) => ({ s: units[i].s, e: units[i].e, t: units[i].text, r })),
    ...(() => { const out = []; let run = null; W.forEach((w, i) => { if (wdel.has(i)) { if (run && run.j === i - 1 && run.r === wdel.get(i)) { run.j = i; run.e = w.e; run.t += " " + w.w; } else { if (run) out.push(run); run = { j: i, s: w.s, e: w.e, t: w.w, r: wdel.get(i) }; } } }); if (run) out.push(run); return out; })(),
  ].sort((x, y) => x.s - y.s);
  return { segs: segs.map(([s, e]) => [+s.toFixed(3), +e.toFixed(3)]), removed, units, kept, nf: det.nf, thr: det.thr };
}

// ---------- cek hasil ----------
export function checkCut(finalWords, naskah) {
  const issues = [];
  const n = (w) => String(w || "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  for (let i = 0; i + 4 <= finalWords.length; i++) {
    const a = finalWords.slice(i, i + 4).map((x) => n(x.w)).join(" ");
    if (a.replace(/ /g, "").length < 10) continue;
    for (let j = i + 4; j + 4 <= finalWords.length && finalWords[j].s - finalWords[i].s < 25; j++)
      if (finalWords.slice(j, j + 4).map((x) => n(x.w)).join(" ") === a) { issues.push(`kemungkinan dobel di ${finalWords[i].s.toFixed(1)}s & ${finalWords[j].s.toFixed(1)}s ("${finalWords.slice(i, i + 4).map((x) => x.w).join(" ")}")`); i = j; break; }
  }
  let cover = null;
  if (naskah) {
    const want = [...new Set(naskah.split(/\s+/).map(n).filter((w) => w.length > 3))];
    const have = new Set(finalWords.map((w) => n(w.w)));
    if (want.length) cover = Math.round((want.filter((w) => have.has(w)).length / want.length) * 100);
  }
  return { issues: issues.slice(0, 6), cover };
}
