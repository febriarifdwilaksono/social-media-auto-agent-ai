// Ilustrasi animasi yang mengikuti ARTI ucapan: ngomong "apel" → apel animasi, "air mineral" → tetes air, dst.
// Aset: Noto Emoji (Google, lisensi CC BY 4.0) — versi ANIMASI (GIF) kalau tersedia, kalau tidak gambar diam 512px
// yang diberi gerak sendiri (pop-in membal, melayang, goyang). Disimpan di data/emoji (sekali unduh).
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./db.js";

const DIR = path.join(ROOT, "data", "emoji");
fs.mkdirSync(DIR, { recursive: true });

// kamus cadangan (dipakai kalau AI tidak memberi ilustrasi) — kata Indonesia sehari-hari → emoji
export const DICT = [
  [/\b(apel|apple)\b/i, "🍎"], [/\bjeruk\b/i, "🍊"], [/\bpisang\b/i, "🍌"], [/\bsemangka\b/i, "🍉"], [/\banggur\b/i, "🍇"], [/\bstroberi|strawberry\b/i, "🍓"], [/\bbuah\b/i, "🍎"],
  [/\bair( mineral| putih)?\b|\bminum\b|\bhaus\b/i, "💧"], [/\bkopi\b/i, "☕"], [/\bteh\b/i, "🍵"], [/\bsusu\b/i, "🥛"], [/\bnasi\b/i, "🍚"], [/\bmie|mi instan|bakmi\b/i, "🍜"], [/\broti\b/i, "🍞"], [/\bpizza\b/i, "🍕"], [/\bburger\b/i, "🍔"], [/\bkue|cake\b/i, "🎂"], [/\bmakan|lapar\b/i, "🍽️"], [/\bes krim\b/i, "🍦"], [/\bayam\b/i, "🍗"], [/\bdaging\b/i, "🥩"], [/\btelur\b/i, "🥚"], [/\bsayur\b/i, "🥦"],
  [/\buang|duit|gaji|rupiah|juta|ribu|bayar|harga|cuan\b/i, "💸"], [/\bkaya|tabungan|nabung\b/i, "💰"], [/\bkartu kredit|atm\b/i, "💳"], [/\bnaik|untung|profit|omzet\b/i, "📈"], [/\bturun|rugi\b/i, "📉"],
  [/\bbayi|anak|lahir|lahiran\b/i, "👶"], [/\bistri|suami|nikah|menikah\b/i, "💍"], [/\bkeluarga\b/i, "👨‍👩‍👧"], [/\bibu|mama|bunda\b/i, "🤱"], [/\bhamil\b/i, "🤰"],
  [/\brumah sakit|dokter|sakit|obat\b/i, "🏥"], [/\bsehat\b/i, "💪"], [/\btidur|ngantuk|capek\b/i, "😴"], [/\bnangis|sedih|menangis\b/i, "😭"], [/\bketawa|lucu|ngakak\b/i, "😂"], [/\bmarah|kesel|emosi\b/i, "😡"], [/\bkaget|shock|syok\b/i, "😱"], [/\btakut\b/i, "😨"], [/\bbingung\b/i, "🤔"], [/\bsenang|bahagia|happy\b/i, "😄"], [/\bcinta|sayang|love\b/i, "❤️"], [/\bpatah hati\b/i, "💔"], [/\bmalu\b/i, "😳"],
  [/\bkerja|kantor|kerjaan|bos\b/i, "💼"], [/\blaptop|komputer\b/i, "💻"], [/\bhp|handphone|ponsel|chat|wa\b/i, "📱"], [/\bemail|surat\b/i, "📩"], [/\bkamera|foto|video\b/i, "📸"], [/\bmusik|lagu\b/i, "🎵"], [/\bbuku|baca|belajar\b/i, "📚"], [/\bsekolah|kuliah|kampus\b/i, "🎓"], [/\bide|tips|cara|rahasia\b/i, "💡"], [/\btarget|tujuan|fokus\b/i, "🎯"], [/\bwaktu|jam|deadline|telat\b/i, "⏰"], [/\bkalender|tanggal|hari\b/i, "📅"],
  [/\bmobil\b/i, "🚗"], [/\bmotor\b/i, "🏍️"], [/\bpesawat|terbang\b/i, "✈️"], [/\bkereta\b/i, "🚆"], [/\brumah\b/i, "🏠"], [/\bpantai|laut\b/i, "🏖️"], [/\bgunung\b/i, "⛰️"], [/\bhujan\b/i, "🌧️"], [/\bpanas|matahari\b/i, "☀️"], [/\bmalam|bulan\b/i, "🌙"],
  [/\bapi|terbakar|viral|hot\b/i, "🔥"], [/\bbintang|terbaik|keren\b/i, "⭐"], [/\bsukses|berhasil|menang\b/i, "🏆"], [/\bgagal|salah|jangan\b/i, "❌"], [/\bbenar|betul|bisa\b/i, "✅"], [/\bawas|bahaya|hati-hati|peringatan\b/i, "⚠️"], [/\bhukum|undang-undang|pasal|aturan\b/i, "⚖️"], [/\bhadiah|gratis|bonus\b/i, "🎁"], [/\bpesta|rayakan|selamat\b/i, "🎉"], [/\bkucing\b/i, "🐱"], [/\banjing\b/i, "🐶"], [/\bbelanja|beli|toko\b/i, "🛍️"], [/\bpaket|kirim\b/i, "📦"],
];

const cpOf = (e) => [...e].map((c) => c.codePointAt(0).toString(16)).filter((h) => h !== "fe0f" && h !== "200d" || false);
const cpFull = (e) => [...e].map((c) => c.codePointAt(0).toString(16));
async function tryGet(url, file) {
  try { const r = await fetch(url, { signal: AbortSignal.timeout(15000) }); if (!r.ok) return false; fs.writeFileSync(file, Buffer.from(await r.arrayBuffer())); return true; } catch { return false; }
}
// unduh (sekali) → { file, animated }
export async function emojiAsset(emoji) {
  const variants = [...new Set([cpFull(emoji).join("_"), cpOf(emoji).join("_"), cpFull(emoji).filter((h) => h !== "fe0f").join("_")])].filter(Boolean);
  for (const v of variants) { const f = path.join(DIR, v + ".gif"); if (fs.existsSync(f)) return { file: f, animated: true }; }
  for (const v of variants) { const f = path.join(DIR, v + ".png"); if (fs.existsSync(f)) return { file: f, animated: false }; }
  for (const v of variants) { const f = path.join(DIR, v + ".gif"); if (await tryGet(`https://fonts.gstatic.com/s/e/notoemoji/latest/${v}/512.gif`, f)) return { file: f, animated: true }; }
  for (const v of variants) { const f = path.join(DIR, v + ".png"); if (await tryGet(`https://fonts.gstatic.com/s/e/notoemoji/latest/${v}/512.png`, f)) return { file: f, animated: false }; }
  return null;
}

// cadangan: cari kata di transkrip yang ada di kamus
export function dictIllus(words, kept, max) {
  const out = []; let last = -9;
  words.forEach((w, i) => {
    if (out.length >= max || w.s < 0.8 || w.s - last < 3.2) return;
    const two = `${w.w} ${words[i + 1]?.w || ""}`.toLowerCase().replace(/[^\p{L}\p{N} -]/gu, "");
    const hit = DICT.find(([re]) => re.test(two));
    if (hit) { out.push({ emoji: hit[1], kata: w.w, s: +(w.s - 0.05).toFixed(2), e: +Math.min(kept - 0.1, w.s + 1.9).toFixed(2) }); last = w.s; }
  });
  return out;
}

// filter ffmpeg: tiap ilustrasi pop-in membal → melayang pelan → pop-out; sisi kiri/kanan bergantian, di area dada (aman dari wajah & subtitle)
export async function illusPass(items, { y = 1010, size = 250 } = {}) {
  const ok = [];
  for (const it of items) { const a = await emojiAsset(it.emoji); if (a) ok.push({ ...it, ...a }); }
  if (!ok.length) return null;
  const inputs = [], parts = []; let cur = "0:v";
  ok.forEach((it, k) => {
    inputs.push(...(it.animated ? ["-ignore_loop", "0", "-i", it.file] : ["-loop", "1", "-i", it.file]));
    const S = it.s.toFixed(3), D = Math.max(1.2, it.e - it.s), Dt = D.toFixed(3);
    const left = k % 2 === 0, X0 = left ? 210 : 870, Y0 = y - (k % 3) * 40;
    const p = `(t-${S})`;
    // ukuran: 0 → 118% (0,18 dtk) → 100% (0,30 dtk) ; menyusut di 0,2 dtk terakhir
    const sc = `if(lt(${p},0.18),1.18*${p}/0.18,if(lt(${p},0.3),1.18-0.18*(${p}-0.18)/0.12,if(gt(${p},${(D - 0.2).toFixed(3)}),max(0.05,(${Dt}-${p})/0.2),1)))`;
    const rot = it.animated ? "" : `,rotate='0.14*sin(${p}*5.5)':c=none:ow='hypot(iw,ih)':oh=ow`;
    parts.push(`[${k + 1}:v]trim=duration=${Dt},setpts=PTS-STARTPTS+${S}/TB,format=rgba${rot},scale=w='max(2,trunc(${it.animated ? size : Math.round(size * 1.4)}*(${sc})/2)*2)':h=-2:eval=frame[il${k}]`);
    const nxt = `ov${k}`;
    parts.push(`[${cur}][il${k}]overlay=x='${X0}-w/2':y='${Y0}-h/2+14*sin(${p}*2.4)':eval=frame:eof_action=pass:enable='between(t,${S},${(it.s + D).toFixed(3)})'[${nxt}]`);
    cur = nxt;
  });
  return { inputs, graph: parts.join(";") + `;[${cur}]format=yuv420p[vo]`, count: ok.length, list: ok.map((o) => `${o.kata}→${o.emoji}${o.animated ? "" : "(diam)"}`) };
}
