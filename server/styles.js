// Pustaka gaya editing: font, gaya subtitle, kinetic typography, motion graphic & ilustrasi vektor, kamera/3D, grading,
// dan PRESET per jenis konten. Semua dirender lewat ASS (libass) + filter ffmpeg — tanpa aplikasi tambahan.
import path from "node:path";
import { ROOT } from "./db.js";
import { THEMES, THEME_STYLES, subOf } from "./themes.js";

export const FONTS_DIR = path.join(ROOT, "data", "fonts");
export const fontsDirFilter = () => FONTS_DIR.replace(/\\/g, "/").replace(/:/g, "\\:");

// ---------- FONT (nama = nama font di file, dipakai libass) ----------
export const FONTS = [
  { id: "poppins_black", name: "Poppins Black", css: "Poppins:wght@900", label: "Poppins Black", kat: "Modern tebal" },
  { id: "poppins_xb", name: "Poppins ExtraBold", css: "Poppins:wght@800", label: "Poppins ExtraBold", kat: "Modern tebal" },
  { id: "poppins_sb", name: "Poppins SemiBold", css: "Poppins:wght@600", label: "Poppins SemiBold", kat: "Modern bersih" },
  { id: "archivo", name: "Archivo Black", css: "Archivo+Black", label: "Archivo Black", kat: "Modern tebal" },
  { id: "anton", name: "Anton", css: "Anton", label: "Anton", kat: "Kondensed tinggi" },
  { id: "bebas", name: "Bebas Neue", css: "Bebas+Neue", label: "Bebas Neue", kat: "Kondensed tinggi" },
  { id: "staatliches", name: "Staatliches", css: "Staatliches", label: "Staatliches", kat: "Kondensed tinggi" },
  { id: "russo", name: "Russo One", css: "Russo+One", label: "Russo One", kat: "Tech" },
  { id: "blackops", name: "Black Ops One", css: "Black+Ops+One", label: "Black Ops One", kat: "Tech / gaming" },
  { id: "rubikmono", name: "Rubik Mono One", css: "Rubik+Mono+One", label: "Rubik Mono One", kat: "Tech / gaming" },
  { id: "bungee", name: "Bungee", css: "Bungee", label: "Bungee", kat: "Retro / signage" },
  { id: "monoton", name: "Monoton", css: "Monoton", label: "Monoton", kat: "Retro neon" },
  { id: "righteous", name: "Righteous", css: "Righteous", label: "Righteous", kat: "Retro" },
  { id: "bangers", name: "Bangers", css: "Bangers", label: "Bangers", kat: "Komik / hype" },
  { id: "luckiest", name: "Luckiest Guy", css: "Luckiest+Guy", label: "Luckiest Guy", kat: "Komik / hype" },
  { id: "titan", name: "Titan One", css: "Titan+One", label: "Titan One", kat: "Fun / bulat" },
  { id: "lilita", name: "Lilita One", css: "Lilita+One", label: "Lilita One", kat: "Fun / bulat" },
  { id: "chewy", name: "Chewy", css: "Chewy", label: "Chewy", kat: "Fun / anak" },
  { id: "paytone", name: "Paytone One", css: "Paytone+One", label: "Paytone One", kat: "Fun / bulat" },
  { id: "passion", name: "Passion One", css: "Passion+One:wght@700", label: "Passion One", kat: "Poster" },
  { id: "bowlby", name: "Bowlby One SC", css: "Bowlby+One+SC", label: "Bowlby One SC", kat: "Poster" },
  { id: "alfaslab", name: "Alfa Slab One", css: "Alfa+Slab+One", label: "Alfa Slab One", kat: "Slab / berita" },
  { id: "ultra", name: "Ultra", css: "Ultra", label: "Ultra", kat: "Slab / berita" },
  { id: "abril", name: "Abril Fatface", css: "Abril+Fatface", label: "Abril Fatface", kat: "Serif elegan" },
  { id: "dmserif", name: "DM Serif Display", css: "DM+Serif+Display", label: "DM Serif Display", kat: "Serif elegan" },
  { id: "dmserif_i", name: "DM Serif Display Italic", css: "DM+Serif+Display:ital@1", label: "DM Serif Italic", kat: "Serif elegan" },
  { id: "playfair", name: "Playfair Display SC Bold Italic", css: "Playfair+Display+SC:ital,wght@1,700", label: "Playfair SC Italic", kat: "Serif elegan" },
  { id: "yeseva", name: "Yeseva One", css: "Yeseva+One", label: "Yeseva One", kat: "Serif elegan" },
  { id: "shrikhand", name: "Shrikhand", css: "Shrikhand", label: "Shrikhand", kat: "Display miring" },
  { id: "oleo", name: "Oleo Script Bold", css: "Oleo+Script:wght@700", label: "Oleo Script", kat: "Script" },
  { id: "pacifico", name: "Pacifico", css: "Pacifico", label: "Pacifico", kat: "Script" },
  { id: "marker", name: "Permanent Marker", css: "Permanent+Marker", label: "Permanent Marker", kat: "Tulisan tangan" },
  { id: "kalam", name: "Kalam Bold", css: "Kalam:wght@700", label: "Kalam", kat: "Tulisan tangan" },
  { id: "gloria", name: "Gloria Hallelujah", css: "Gloria+Hallelujah", label: "Gloria Hallelujah", kat: "Tulisan tangan" },
  { id: "patrick", name: "Patrick Hand", css: "Patrick+Hand", label: "Patrick Hand", kat: "Tulisan tangan" },
  { id: "elite", name: "Special Elite", css: "Special+Elite", label: "Special Elite", kat: "Mesin ketik" },
  // — font tren 2026 —
  { id: "montserrat_black", name: "Montserrat Black", css: "Montserrat:wght@900", label: "Montserrat Black", kat: "Modern tebal" },
  { id: "montserrat_xb", name: "Montserrat ExtraBold", css: "Montserrat:wght@800", label: "Montserrat ExtraBold", kat: "Modern tebal" },
  { id: "montserrat_bi", name: "Montserrat Black Italic", css: "Montserrat:ital,wght@1,900", label: "Montserrat Black Italic", kat: "Modern miring" },
  { id: "kanit_black", name: "Kanit Black", css: "Kanit:wght@900", label: "Kanit Black", kat: "Modern tebal" },
  { id: "kanit_xbi", name: "Kanit ExtraBold Italic", css: "Kanit:ital,wght@1,800", label: "Kanit ExtraBold Italic", kat: "Modern miring" },
  { id: "instrument", name: "Instrument Serif", css: "Instrument+Serif", label: "Instrument Serif", kat: "Serif editorial" },
  { id: "instrument_i", name: "Instrument Serif Italic", css: "Instrument+Serif:ital@1", label: "Instrument Serif Italic", kat: "Serif editorial" },
  { id: "dela", name: "Dela Gothic One", css: "Dela+Gothic+One", label: "Dela Gothic One", kat: "Poster tebal" },
  { id: "bagel", name: "Bagel Fat One", css: "Bagel+Fat+One", label: "Bagel Fat One", kat: "Fun / bulat" },
  { id: "rammetto", name: "Rammetto One", css: "Rammetto+One", label: "Rammetto One", kat: "Fun / bulat" },
  { id: "krona", name: "Krona One", css: "Krona+One", label: "Krona One", kat: "Lebar modern" },
  { id: "michroma", name: "Michroma", css: "Michroma", label: "Michroma", kat: "Tech lebar" },
  { id: "audiowide", name: "Audiowide", css: "Audiowide", label: "Audiowide", kat: "Tech / futur" },
  { id: "pressstart", name: "Press Start 2P", css: "Press+Start+2P", label: "Press Start 2P", kat: "Pixel / game" },
  { id: "vt323", name: "VT323", css: "VT323", label: "VT323", kat: "Pixel terminal" },
  { id: "spacemono", name: "Space Mono Bold", css: "Space+Mono:wght@700", label: "Space Mono Bold", kat: "Mono / kode" },
  { id: "courier", name: "Courier Prime Bold", css: "Courier+Prime:wght@700", label: "Courier Prime Bold", kat: "Mesin ketik" },
  { id: "caveatbrush", name: "Caveat Brush", css: "Caveat+Brush", label: "Caveat Brush", kat: "Kuas tangan" },
  { id: "rocksalt", name: "Rock Salt", css: "Rock+Salt", label: "Rock Salt", kat: "Tulisan tangan kasar" },
  { id: "shadows", name: "Shadows Into Light", css: "Shadows+Into+Light", label: "Shadows Into Light", kat: "Tulisan tangan" },
  { id: "sacramento", name: "Sacramento", css: "Sacramento", label: "Sacramento", kat: "Script tipis" },
  { id: "greatvibes", name: "Great Vibes", css: "Great+Vibes", label: "Great Vibes", kat: "Script elegan" },
  { id: "prata", name: "Prata", css: "Prata", label: "Prata", kat: "Serif elegan" },
  { id: "gloock", name: "Gloock", css: "Gloock", label: "Gloock", kat: "Serif tebal" },
  { id: "fjalla", name: "Fjalla One", css: "Fjalla+One", label: "Fjalla One", kat: "Kondensed" },
  { id: "squada", name: "Squada One", css: "Squada+One", label: "Squada One", kat: "Kondensed tech" },
  { id: "stencil", name: "Saira Stencil One", css: "Saira+Stencil+One", label: "Saira Stencil One", kat: "Stensil" },
  { id: "bungeeshade", name: "Bungee Shade", css: "Bungee+Shade", label: "Bungee Shade", kat: "Retro 3D" },
  { id: "bungeeinline", name: "Bungee Inline", css: "Bungee+Inline", label: "Bungee Inline", kat: "Retro signage" },
  { id: "rubikglitch", name: "Rubik Glitch", css: "Rubik+Glitch", label: "Rubik Glitch", kat: "Glitch" },
  { id: "chakra", name: "Chakra Petch Bold", css: "Chakra+Petch:wght@700", label: "Chakra Petch Bold", kat: "Tech" },
  { id: "blackhan", name: "Black Han Sans", css: "Black+Han+Sans", label: "Black Han Sans", kat: "Poster tebal" },
  { id: "sniglet", name: "Sniglet ExtraBold", css: "Sniglet:wght@800", label: "Sniglet ExtraBold", kat: "Fun / anak" },
  { id: "gochi", name: "Gochi Hand", css: "Gochi+Hand", label: "Gochi Hand", kat: "Tulisan tangan" },
  { id: "zilla", name: "Zilla Slab Bold", css: "Zilla+Slab:wght@700", label: "Zilla Slab Bold", kat: "Slab" },
  { id: "plexmono", name: "IBM Plex Mono Bold", css: "IBM+Plex+Mono:wght@700", label: "IBM Plex Mono Bold", kat: "Mono / kode" },
  { id: "prompt_black", name: "Prompt Black", css: "Prompt:wght@900", label: "Prompt Black", kat: "Modern tebal" },
  { id: "baijam", name: "Bai Jamjuree Bold", css: "Bai+Jamjuree:wght@700", label: "Bai Jamjuree Bold", kat: "Modern tech" },
  { id: "francois", name: "Francois One", css: "Francois+One", label: "Francois One", kat: "Kondensed" },
  { id: "lobster", name: "Lobster", css: "Lobster", label: "Lobster", kat: "Script tebal" },
  { id: "lobstertwo", name: "Lobster Two Bold Italic", css: "Lobster+Two:ital,wght@1,700", label: "Lobster Two Bold Italic", kat: "Script miring" },
  { id: "kaushan", name: "Kaushan Script", css: "Kaushan+Script", label: "Kaushan Script", kat: "Kuas script" },
  { id: "satisfy", name: "Satisfy", css: "Satisfy", label: "Satisfy", kat: "Script" },
  { id: "amatic", name: "Amatic SC Bold", css: "Amatic+SC:wght@700", label: "Amatic SC Bold", kat: "Tulisan tangan tipis" },
  { id: "grace", name: "Covered By Your Grace", css: "Covered+By+Your+Grace", label: "Covered By Your Grace", kat: "Tulisan tangan" },
  { id: "indie", name: "Indie Flower", css: "Indie+Flower", label: "Indie Flower", kat: "Tulisan tangan" },
  { id: "architects", name: "Architects Daughter", css: "Architects+Daughter", label: "Architects Daughter", kat: "Tulisan tangan" },
  { id: "rubikbubbles", name: "Rubik Bubbles", css: "Rubik+Bubbles", label: "Rubik Bubbles", kat: "Gelembung / fun" },
  { id: "rubikwet", name: "Rubik Wet Paint", css: "Rubik+Wet+Paint", label: "Rubik Wet Paint", kat: "Cat basah" },
  { id: "rubikvinyl", name: "Rubik Vinyl", css: "Rubik+Vinyl", label: "Rubik Vinyl", kat: "Retro vinyl" },
  { id: "frijole", name: "Frijole", css: "Frijole", label: "Frijole", kat: "Kartun liar" },
  { id: "creepster", name: "Creepster", css: "Creepster", label: "Creepster", kat: "Horor" },
  { id: "nosifer", name: "Nosifer", css: "Nosifer", label: "Nosifer", kat: "Horor darah" },
  { id: "faster", name: "Faster One", css: "Faster+One", label: "Faster One", kat: "Kecepatan / racing" },
  { id: "racing", name: "Racing Sans One", css: "Racing+Sans+One", label: "Racing Sans One", kat: "Racing" },
  { id: "sigmar", name: "Sigmar One", css: "Sigmar+One", label: "Sigmar One", kat: "Poster bulat" },
  { id: "chango", name: "Chango", css: "Chango", label: "Chango", kat: "Poster tebal" },
  { id: "coiny", name: "Coiny", css: "Coiny", label: "Coiny", kat: "Fun bulat" },
  { id: "modak", name: "Modak", css: "Modak", label: "Modak", kat: "Fun gemuk" },
  { id: "gasoek", name: "Gasoek One", css: "Gasoek+One", label: "Gasoek One", kat: "Poster super tebal" },
  { id: "rampart", name: "Rampart One", css: "Rampart+One", label: "Rampart One", kat: "3D blok" },
  { id: "silkscreen", name: "Silkscreen Bold", css: "Silkscreen:wght@700", label: "Silkscreen Bold", kat: "Pixel" },
  { id: "zendots", name: "Zen Dots", css: "Zen+Dots", label: "Zen Dots", kat: "Futur titik" },
  { id: "neonderthaw", name: "Neonderthaw", css: "Neonderthaw", label: "Neonderthaw", kat: "Neon script" },
  { id: "cinzeldeco", name: "Cinzel Decorative Bold", css: "Cinzel+Decorative:wght@700", label: "Cinzel Decorative Bold", kat: "Klasik dekoratif" },
  { id: "italiana", name: "Italiana", css: "Italiana", label: "Italiana", kat: "Elegan tipis" },
  { id: "vidaloka", name: "Vidaloka", css: "Vidaloka", label: "Vidaloka", kat: "Serif elegan" },
  { id: "rozha", name: "Rozha One", css: "Rozha+One", label: "Rozha One", kat: "Serif tebal" },
  { id: "limelight", name: "Limelight", css: "Limelight", label: "Limelight", kat: "Art deco" },
  { id: "poiret", name: "Poiret One", css: "Poiret+One", label: "Poiret One", kat: "Art deco tipis" },
  { id: "antonsc", name: "Anton SC", css: "Anton+SC", label: "Anton SC", kat: "Kondensed" },
  { id: "pathway", name: "Pathway Gothic One", css: "Pathway+Gothic+One", label: "Pathway Gothic One", kat: "Kondensed tipis" },
  { id: "sixcaps", name: "Six Caps", css: "Six+Caps", label: "Six Caps", kat: "Kondensed ekstrem" },
  { id: "bungeehair", name: "Bungee Hairline", css: "Bungee+Hairline", label: "Bungee Hairline", kat: "Garis tipis" },
  { id: "monofett", name: "Monofett", css: "Monofett", label: "Monofett", kat: "Retro garis" },
  { id: "bowlby1", name: "Bowlby One", css: "Bowlby+One", label: "Bowlby One", kat: "Poster" },
  { id: "carterone", name: "Carter One", css: "Carter+One", label: "Carter One", kat: "Fun tebal" },
  { id: "fredericka", name: "Fredericka the Great", css: "Fredericka+the+Great", label: "Fredericka the Great", kat: "Kapur / vintage" },
  { id: "yellowtail", name: "Yellowtail", css: "Yellowtail", label: "Yellowtail", kat: "Script retro" },
  { id: "pacifico2", name: "Leckerli One", css: "Leckerli+One", label: "Leckerli One", kat: "Script fun" },
  { id: "bangers2", name: "Bungee Outline", css: "Bungee+Outline", label: "Bungee Outline", kat: "Outline" },
];
const font = (id) => (FONTS.find((f) => f.id === id) || FONTS[0]).name;
import fsx from "node:fs";
// file .ttf untuk drawtext (teks 3D & cover)
export function fontFileFor(id) {
  const nm = font(id).replace(/\s+/g, "").toLowerCase().replace(/regular$/, "");
  try {
    const files = fsx.readdirSync(FONTS_DIR);
    const key = (x) => x.replace(/\.ttf$/i, "").replace(/[-_\s]/g, "").toLowerCase().replace(/regular$/, "");
    const f = files.find((x) => key(x) === nm) || files.find((x) => key(x).startsWith(nm.slice(0, 8)));
    return f ? path.join(FONTS_DIR, f).replace(/\\/g, "/") : null;
  } catch { return null; }
}

// ---------- warna ----------
const hex2ass = (h, a = 0) => { const m = String(h).replace("#", "").padEnd(6, "0"); return `&H${a.toString(16).padStart(2, "0").toUpperCase()}${m.slice(4, 6)}${m.slice(2, 4)}${m.slice(0, 2)}`.toUpperCase(); };
const col = (h) => `${hex2ass(h)}&`;

// ---------- waktu ----------
const T = (t) => { t = Math.max(0, t); const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = (t % 60).toFixed(2).padStart(5, "0"); return `${h}:${String(m).padStart(2, "0")}:${s}`; };
const esc = (s) => String(s).replace(/[{}\\]/g, "");
const ev = (layer, s, e, style, text) => `Dialogue: ${layer},${T(s)},${T(Math.max(e, s + 0.04))},${style},,0,0,0,,${text}`;
const rnd = (seed) => { let x = Math.sin(seed * 9301 + 49297) * 233280; return x - Math.floor(x); };

export function groupLines(words, maxWords = 5, maxChars = 26) {
  const lines = []; let cur = [];
  for (const w of words) {
    const gap = cur.length ? w.s - cur.at(-1).e : 0;
    const len = cur.map((x) => x.w).join(" ").length + w.w.length;
    if (cur.length && (cur.length >= maxWords || len > maxChars || gap > 0.6 || /[.?!,]$/.test(cur.at(-1).w))) { lines.push(cur); cur = []; }
    cur.push(w);
  }
  if (cur.length) lines.push(cur);
  return lines.map((ln, i) => ({ words: ln, s: ln[0].s, e: Math.min(ln.at(-1).e + 0.25, lines[i + 1]?.[0].s ?? Infinity) }));
}
const wEnd = (ln, i) => (i < ln.words.length - 1 ? ln.words[i + 1].s : ln.e);
const isKey = (w) => w.replace(/[^\p{L}\p{N}]/gu, "").length >= 6 || /[!?]$/.test(w);

// ---------- GAYA SUBTITLE ----------
// Tiap gaya: { label, desc, words, chars, build(lines, th) → events[] } ; th = tema (font, warna, ukuran, posisi)
export const SUB_STYLES = {
  karaoke: { label: "Karaoke highlight", desc: "Satu baris, kata yang diucapkan berganti warna aksen", max: 5, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "Sub", ln.words.map((x, k) => (k === i ? `{\\c${col(th.accent)}}${esc(th.up(x.w))}{\\c${col(th.text)}}` : esc(th.up(x.w)))).join(" ")))) },
  pop: { label: "Pop satu kata", desc: "Satu kata besar muncul memantul, gaya Hormozi", max: 1, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "SubBig", `{\\fscx135\\fscy135\\t(0,90,\\fscx100\\fscy100)}${isKey(w.w) ? `{\\c${col(th.accent)}}` : ""}${esc(th.up(w.w))}`))) },
  box: { label: "Kotak sorot", desc: "Kata aktif diberi kotak warna di belakangnya", max: 4, build: (L, th) => L.flatMap((ln) => ln.words.flatMap((w, i) => {
    const s = w.s, e = wEnd(ln, i);
    const back = ln.words.map((x, k) => (k === i ? `{\\alpha&H00&}${esc(th.up(x.w))}` : `{\\alpha&HFF&}${esc(th.up(x.w))}`)).join(" ");
    const front = ln.words.map((x, k) => (k === i ? `{\\c${col(th.boxText)}}${esc(th.up(x.w))}{\\c${col(th.text)}}` : esc(th.up(x.w)))).join(" ");
    return [ev(0, s, e, "SubBox", back), ev(1, s, e, "Sub", front)];
  })) },
  bounce: { label: "Baris memantul", desc: "Tiap baris masuk dengan efek pantul, kata aktif aksen", max: 4, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "Sub", (i === 0 ? "{\\fscx70\\fscy70\\t(0,120,\\fscx108\\fscy108)\\t(120,200,\\fscx100\\fscy100)}" : "") + ln.words.map((x, k) => (k === i ? `{\\c${col(th.accent)}}${esc(th.up(x.w))}{\\c${col(th.text)}}` : esc(th.up(x.w)))).join(" ")))) },
  typewriter: { label: "Mesin ketik", desc: "Kata muncul satu per satu seperti diketik", max: 6, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "Sub", ln.words.map((x, k) => (k <= i ? esc(th.up(x.w)) : `{\\alpha&HFF&}${esc(th.up(x.w))}{\\alpha&H00&}`)).join(" ")))) },
  neon: { label: "Neon glow", desc: "Huruf bercahaya dengan pendaran warna aksen", max: 4, build: (L, th) => L.flatMap((ln) => ln.words.flatMap((w, i) => { const t = ln.words.map((x) => esc(th.up(x.w))).join(" "); const s = w.s, e = wEnd(ln, i);
    return [ev(0, s, e, "SubGlow", t), ev(1, s, e, "Sub", ln.words.map((x, k) => (k === i ? `{\\c&HFFFFFF&\\3c${col(th.accent)}}${esc(th.up(x.w))}{\\c${col(th.text)}\\3c${col(th.outline)}}` : esc(th.up(x.w)))).join(" "))]; })) },
  hype: { label: "Hype tebal (YouTuber)", desc: "Kapital, outline super tebal, miring acak, kata aktif kuning", max: 3, build: (L, th) => L.flatMap((ln, li) => { const rot = ((rnd(li) - 0.5) * 6).toFixed(1); return ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "SubHype", `{\\frz${rot}${i === 0 ? "\\fscx120\\fscy120\\t(0,100,\\fscx100\\fscy100)" : ""}}` + ln.words.map((x, k) => (k === i ? `{\\c${col(th.accent)}}${esc(x.w.toUpperCase())}{\\c${col(th.text)}}` : esc(x.w.toUpperCase()))).join(" "))); }) },
  minimal: { label: "Minimal kalimat", desc: "Kalimat kecil rapi dengan panel transparan, cocok podcast/berita", max: 8, chars: 40, build: (L, th) => L.map((ln) => ev(1, ln.s, ln.e, "SubMin", `{\\fad(120,120)}${esc(ln.words.map((x) => x.w).join(" "))}`)) },
  twotone: { label: "Dua warna bertumpuk", desc: "Kata bergantian warna utama & aksen, kata aktif membesar", max: 4, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "SubBig", ln.words.map((x, k) => `{\c${col(k % 2 ? th.accent : th.text)}${k === i ? "\fscx112\fscy112" : "\fscx100\fscy100"}}${esc(x.w.toUpperCase())}`).join(" ")))) },
  handwritten: { label: "Tulisan tangan", desc: "Font spidol, tiap baris sedikit miring bergantian", max: 4, build: (L, th) => L.flatMap((ln, li) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "Sub", `{\\frz${li % 2 ? 2 : -2}}` + ln.words.map((x, k) => (k === i ? `{\\c${col(th.accent)}}${esc(x.w)}{\\c${col(th.text)}}` : esc(x.w))).join(" ")))) },
  emphasis: { label: "Kata kunci membesar", desc: "Kata penting tampil 1,6× warna aksen, sisanya kecil", max: 4, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "Sub", ln.words.map((x, k) => (isKey(x.w) ? `{\\fscx160\\fscy160\\c${col(th.accent)}}${esc(th.up(x.w))}{\\fscx100\\fscy100\\c${col(th.text)}}` : `{\\alpha${k <= i ? "&H00&" : "&H60&"}}${esc(th.up(x.w))}{\\alpha&H00&}`)).join(" ")))) },
  cinematic: { label: "Sinematik serif", desc: "Serif miring, jarak huruf lebar, fade halus — tanpa sorot", max: 7, chars: 34, build: (L, th) => L.map((ln) => ev(1, ln.s, ln.e, "SubCine", `{\\fad(200,200)}${esc(ln.words.map((x) => x.w).join(" "))}`)) },
  flip3d: { label: "Flip 3D", desc: "Tiap kata berputar masuk dari sumbu X (efek 3D)", max: 4, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "Sub", ln.words.map((x, k) => (k < i ? esc(th.up(x.w)) : k === i ? `{\\frx90\\t(0,160,\\frx0)\\c${col(th.accent)}}${esc(th.up(x.w))}{\\c${col(th.text)}\\frx0}` : `{\\alpha&HFF&}${esc(th.up(x.w))}{\\alpha&H00&}`)).join(" ")))) },
  slide: { label: "Geser masuk", desc: "Kata meluncur dari kiri bergantian", max: 4, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "Sub", ln.words.map((x, k) => (k < i ? esc(th.up(x.w)) : k === i ? `{\\alpha&HFF&\\t(0,140,\\alpha&H00&)\\fsp-30\\t(0,140,\\fsp0)\\c${col(th.accent)}}${esc(th.up(x.w))}{\\c${col(th.text)}\\fsp0}` : `{\\alpha&HFF&}${esc(th.up(x.w))}{\\alpha&H00&}`)).join(" ")))) },
  retro: { label: "Bayangan retro", desc: "Bayangan keras warna aksen bergeser (gaya 80-an)", max: 4, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "SubRetro", ln.words.map((x, k) => (k === i ? `{\\fscx110\\fscy110}${esc(x.w.toUpperCase())}{\\fscx100\\fscy100}` : esc(x.w.toUpperCase()))).join(" ")))) },
  shake: { label: "Getar dampak", desc: "Kata penting bergetar & membesar, efek kaget", max: 3, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "SubBig", ln.words.map((x, k) => (k === i ? `{\\c${col(th.accent)}${isKey(x.w) ? "\\fscx125\\fscy125\\frz-4\\t(0,60,\\frz4)\\t(60,120,\\frz-2)\\t(120,180,\\frz0\\fscx100\\fscy100)" : ""}}${esc(x.w.toUpperCase())}{\\c${col(th.text)}}` : esc(x.w.toUpperCase()))).join(" ")))) },
  outline_only: { label: "Garis luar (outline)", desc: "Huruf berongga hanya garis, kata aktif terisi penuh", max: 4, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "Sub", ln.words.map((x, k) => (k === i ? `{\\1a&H00&\\c${col(th.accent)}}${esc(x.w.toUpperCase())}{\\1a&HFF&}` : `{\\1a&HFF&}${esc(x.w.toUpperCase())}`)).join(" ")))) },
  gradient_sweep: { label: "Sapuan warna (karaoke halus)", desc: "Warna menyapu per huruf mengikuti ucapan (\\kf)", max: 5, build: (L, th) => L.map((ln) => ev(1, ln.s, ln.e, "SubSweep", ln.words.map((x, k) => `{\\kf${Math.max(5, Math.round(((ln.words[k + 1]?.s ?? ln.e) - x.s) * 100))}}${esc(th.up(x.w))} `).join("").trim())) },
  // — tren TikTok/IG 2026 —
  elastic_word: { label: "Satu kata elastis", desc: "Satu kata besar membal (overshoot) tiap diucapkan", max: 1, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "SubBig", `{\\fscx60\\fscy60\\t(0,110,\\fscx115\\fscy115)\\t(110,190,\\fscx100\\fscy100)}${isKey(w.w) ? `{\\c${col(th.accent)}}` : ""}${esc(th.up(w.w))}`))) },
  blur_reveal: { label: "Muncul dari blur", desc: "Kata muncul satu-satu dari buram ke tajam, lembut", max: 5, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "Sub", ln.words.map((x, k) => (k < i ? esc(th.up(x.w)) : k === i ? `{\\blur10\\alpha&H90&\\t(0,180,\\blur0\\alpha&H00&)}${esc(th.up(x.w))}{\\blur0\\alpha&H00&}` : `{\\alpha&HFF&}${esc(th.up(x.w))}{\\alpha&H00&}`)).join(" ")))) },
  flip_word: { label: "Kata flip cepat", desc: "Satu kata terbalik masuk dari bawah, tempo cepat", max: 1, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "SubBig", `{\\frx-80\\t(0,150,\\frx0)}${isKey(w.w) ? `{\\c${col(th.accent)}}` : ""}${esc(th.up(w.w))}`))) },
  velocity: { label: "Velocity (2 kata)", desc: "Dua kata tebal kapital, kata aktif melesat & warna aksen", max: 2, chars: 16, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "SubHype", ln.words.map((x, k) => (k === i ? `{\\c${col(th.accent)}\\fscx140\\fscy80\\t(0,110,\\fscx100\\fscy100)}${esc(x.w.toUpperCase())}{\\c${col(th.text)}}` : esc(x.w.toUpperCase()))).join(" ")))) },
  grow_active: { label: "Kata aktif membesar", desc: "Kata yang diucapkan membesar & berwarna, sisanya tetap", max: 4, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "Sub", ln.words.map((x, k) => (k === i ? `{\\c${col(th.accent)}\\fscx100\\fscy100\\t(0,120,\\fscx122\\fscy122)}${esc(th.up(x.w))}{\\c${col(th.text)}\\fscx100\\fscy100}` : esc(th.up(x.w)))).join(" ")))) },
  underline_active: { label: "Garis bawah aktif", desc: "Kata yang diucapkan diberi garis bawah warna aksen", max: 4, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "Sub", ln.words.map((x, k) => (k === i ? `{\\u1\\c${col(th.accent)}}${esc(th.up(x.w))}{\\u0\\c${col(th.text)}}` : esc(th.up(x.w)))).join(" ")))) },
  drop_shadow: { label: "Bayangan keras (retro pop)", desc: "Teks tebal dengan bayangan warna aksen bergeser", max: 3, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "Sub", `{\\shad9\\4c${col(th.accent)}\\4a&H00&}` + ln.words.map((x, k) => (k === i ? `{\\fscx112\\fscy112}${esc(x.w.toUpperCase())}{\\fscx100\\fscy100}` : esc(x.w.toUpperCase()))).join(" ")))) },
  soft_lower: { label: "Huruf kecil lembut", desc: "huruf kecil, tanpa garis luar, bayangan halus — vlog estetik", max: 6, chars: 32, build: (L, th) => L.map((ln) => ev(1, ln.s, ln.e, "Sub", `{\\bord0\\shad3\\4a&H70&\\fscx82\\fscy82\\fad(200,150)}${esc(ln.words.map((x) => x.w.toLowerCase()).join(" "))}`)) },
  full_box: { label: "Kotak penuh", desc: "Satu baris di dalam kotak warna aksen, kata aktif membesar", max: 4, build: (L, th) => L.flatMap((ln) => ln.words.flatMap((w, i) => { const t = ln.words.map((x) => esc(th.up(x.w))).join(" "); return [ev(0, w.s, wEnd(ln, i), "SubBox", t), ev(1, w.s, wEnd(ln, i), "Sub", `{\\bord0\\shad0\\c${col(th.boxText)}}` + ln.words.map((x, k) => (k === i ? `{\\fscx110\\fscy110}${esc(th.up(x.w))}{\\fscx100\\fscy100}` : esc(th.up(x.w)))).join(" "))]; })) },
  top_tiny: { label: "Teks kecil atas (ASMR)", desc: "Kalimat kecil tenang di atas layar, tidak menutupi objek", max: 7, chars: 36, build: (L, th) => L.map((ln) => ev(1, ln.s, ln.e, "Sub", `{\\an8\\pos(540,250)\\bord0\\shad2\\4a&H60&\\fscx62\\fscy62\\fad(250,250)}${esc(ln.words.map((x) => x.w.toLowerCase()).join(" "))}`)) },
  terminal: { label: "Terminal / kode", desc: "Font mono diketik kata per kata dengan kursor", max: 5, chars: 30, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "Sub", `{\\bord0\\shad0\\c${col(th.accent)}}> {\\c${col(th.text)}}` + ln.words.slice(0, i + 1).map((x) => esc(x.w.toLowerCase())).join(" ") + `{\\c${col(th.accent)}}_`))) },
  rgb_split: { label: "Pecah RGB", desc: "Kata aktif berbayang merah & biru bergeser (glitch)", max: 3, build: (L, th) => L.flatMap((ln) => ln.words.flatMap((w, i) => { const t = ln.words.map((x) => esc(x.w.toUpperCase())).join(" "); return [ev(0, w.s, wEnd(ln, i), "Sub", `{\\bord0\\shad0\\c&H0000FF&\\alpha&H40&\\fsp2\\frz0.6}${t}`), ev(0, w.s, wEnd(ln, i), "Sub", `{\\bord0\\shad0\\c&HFFFF00&\\alpha&H40&\\fsp-2\\frz-0.6}${t}`), ev(1, w.s, wEnd(ln, i), "Sub", ln.words.map((x, k) => (k === i ? `{\\c${col(th.accent)}}${esc(x.w.toUpperCase())}{\\c${col(th.text)}}` : esc(x.w.toUpperCase()))).join(" "))]; })) },
  stroke_color: { label: "Garis luar berwarna", desc: "Teks putih dengan garis luar tebal warna aksen", max: 3, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "Sub", `{\\3c${col(th.accent)}\\bord8}` + ln.words.map((x, k) => (k === i ? `{\\fscx115\\fscy115}${esc(th.up(x.w))}{\\fscx100\\fscy100}` : esc(th.up(x.w)))).join(" ")))) },
  line_zoom: { label: "Baris zoom masuk", desc: "Satu baris muncul membesar halus, kata aktif aksen", max: 5, build: (L, th) => L.flatMap((ln) => ln.words.map((w, i) => ev(1, w.s, wEnd(ln, i), "Sub", (i === 0 ? "{\\fscx85\\fscy85\\alpha&H80&\\t(0,180,\\fscx100\\fscy100\\alpha&H00&)}" : "") + ln.words.map((x, k) => (k === i ? `{\\c${col(th.accent)}}${esc(th.up(x.w))}{\\c${col(th.text)}}` : esc(th.up(x.w)))).join(" ")))) },
};

// ---------- KINETIC TYPOGRAPHY (judul hook & kata penekanan) ----------
const letters = (txt, fn) => [...txt].map((ch, i) => (ch === " " ? " " : fn(ch, i))).join("");
export const KINETIC = {
  slam: { label: "Hantam (slam)", desc: "Membesar dari 3× lalu menghantam pas, blur hilang", fx: (t) => `{\\fscx300\\fscy300\\blur12\\alpha&H80&\\t(0,180,\\fscx100\\fscy100\\blur0\\alpha&H00&)}${t}` },
  rise: { label: "Naik halus", desc: "Muncul dari bawah sambil fade", fx: (t, p) => `{\\move(${p.x},${p.y + 60},${p.x},${p.y},0,260)\\fad(260,0)}${t}` },
  typewriter: { label: "Ketik per huruf", desc: "Huruf muncul satu-satu", fx: (t) => letters(t, (ch, i) => `{\\alpha&HFF&\\t(${i * 45},${i * 45 + 1},\\alpha&H00&)}${ch}`) },
  flip3d: { label: "Flip 3D", desc: "Berputar dari sumbu Y (3D)", fx: (t) => `{\\fry90\\t(0,320,\\fry0)}${t}` },
  zoom_out: { label: "Zoom keluar", desc: "Dari sangat besar mengecil pas, dramatis", fx: (t) => `{\\fscx220\\fscy220\\alpha&HFF&\\t(0,380,0.6,\\fscx100\\fscy100\\alpha&H00&)}${t}` },
  stagger: { label: "Huruf bergelombang masuk", desc: "Tiap huruf jatuh berurutan", fx: (t) => letters(t, (ch, i) => `{\\alpha&HFF&\\frx-70\\t(${i * 35},${i * 35 + 200},\\alpha&H00&\\frx0)}${ch}`) },
  stamp: { label: "Stempel", desc: "Miring & membesar lalu terpaku seperti cap", fx: (t) => `{\\frz-12\\fscx160\\fscy160\\t(0,140,\\frz-6\\fscx100\\fscy100)}${t}` },
  slide: { label: "Geser dari kiri", desc: "Meluncur masuk dari sisi kiri", fx: (t, p) => `{\\move(${p.x - 700},${p.y},${p.x},${p.y},0,300)}${t}` },
  wave: { label: "Ombak", desc: "Huruf naik-turun bergantian", fx: (t) => letters(t, (ch, i) => `{\\frz${i % 2 ? 4 : -4}\\t(0,400,\\frz0)}${ch}`) },
  spin: { label: "Putar masuk", desc: "Berputar 360° sambil mengecil ke posisi", fx: (t) => `{\\frz-360\\fscx40\\fscy40\\t(0,420,\\frz0\\fscx100\\fscy100)}${t}` },
  glitch: { label: "Glitch RGB", desc: "Kilatan pecah warna merah/biru (jangan untuk konten tenang)", fx: (t) => t, glitch: true },
  fade: { label: "Fade lembut", desc: "Muncul pelan, tenang", fx: (t) => `{\\fad(400,300)}${t}` },
  // — tren TikTok/IG 2026 —
  elastic: { label: "Elastis (overshoot)", desc: "Membal melewati ukuran lalu pas — paling sering di talking head viral", fx: (t) => `{\\fscx40\\fscy40\\t(0,160,\\fscx118\\fscy118)\\t(160,260,\\fscx94\\fscy94)\\t(260,340,\\fscx100\\fscy100)}${t}` },
  blur_in: { label: "Fokus masuk (blur reveal)", desc: "Dari buram ke tajam, lembut & premium", fx: (t) => `{\\blur25\\alpha&HFF&\\fscx108\\fscy108\\t(0,350,\\blur0\\alpha&H00&\\fscx100\\fscy100)}${t}` },
  drop: { label: "Jatuh memantul", desc: "Jatuh dari atas lalu memantul kecil", fx: (t, p) => `{\\move(${p.x},${p.y - 260},${p.x},${p.y},0,240)\\t(240,320,\\fscy90)\\t(320,400,\\fscy100)}${t}` },
  whip: { label: "Whip (meluncur cepat)", desc: "Meluncur kencang dari kanan dengan motion blur", fx: (t, p) => `{\\move(${p.x + 900},${p.y},${p.x},${p.y},0,200)\\blur18\\t(0,200,\\blur0)}${t}` },
  pop_letters: { label: "Huruf pop berurutan", desc: "Tiap huruf meletup dari kecil, berurutan", fx: (t) => letters(t, (ch, i) => `{\\fscx0\\fscy0\\t(${i * 40},${i * 40 + 160},\\fscx100\\fscy100)}${ch}`) },
  tracking: { label: "Spasi merapat (cinematic)", desc: "Huruf renggang lalu merapat sambil fade — gaya trailer film", fx: (t) => `{\\fsp40\\alpha&HFF&\\t(0,500,\\fsp0\\alpha&H00&)}${t}` },
  velocity: { label: "Velocity blast", desc: "Melesat gepeng lalu memantul — gaya caption velocity", fx: (t) => `{\\fscx250\\fscy60\\blur8\\t(0,120,\\fscx92\\fscy112\\blur0)\\t(120,220,\\fscx100\\fscy100)}${t}` },
  shake_txt: { label: "Teks bergetar", desc: "Bergoyang cepat sesaat, kesan kaget", fx: (t) => `{\\t(0,40,\\frz4)\\t(40,80,\\frz-4)\\t(80,120,\\frz3)\\t(120,160,\\frz-2)\\t(160,200,\\frz0)}${t}` },
  flicker: { label: "Kedip neon", desc: "Menyala berkedip seperti lampu neon", fx: (t) => `{\\alpha&HFF&\\t(0,40,\\alpha&H00&)\\t(80,100,\\alpha&HC0&)\\t(140,160,\\alpha&H00&)\\t(220,240,\\alpha&H90&)\\t(260,280,\\alpha&H00&)}${t}` },
  squash: { label: "Squash & stretch", desc: "Gepeng lalu memanjang, kartun & lucu", fx: (t) => `{\\fscx130\\fscy70\\t(0,140,\\fscx90\\fscy115)\\t(140,260,\\fscx100\\fscy100)}${t}` },
  rotate_3d: { label: "Lipat 3D ke atas", desc: "Terlipat dari sumbu X lalu berdiri", fx: (t) => `{\\frx90\\fscy60\\t(0,300,\\frx0\\fscy100)}${t}` },
  mask_reveal: { label: "Sapu terbuka (mask reveal)", desc: "Teks terbuka disapu dari kiri ke kanan", fx: (t, p) => `{\\clip(${p.x - 600},${p.y - 220},${p.x - 600},${p.y + 220})\\t(0,380,\\clip(${p.x - 600},${p.y - 220},${p.x + 600},${p.y + 220}))}${t}` },
  bounce_in: { label: "Pantul masuk", desc: "Muncul dari nol, memantul dua kali lalu diam", fx: (t) => `{\\fscx0\\fscy0\\t(0,150,\\fscx125\\fscy125)\\t(150,230,\\fscx90\\fscy90)\\t(230,300,\\fscx105\\fscy105)\\t(300,360,\\fscx100\\fscy100)}${t}` },
  wipe_up: { label: "Sapu dari bawah", desc: "Teks terbuka dari bawah ke atas, rapi & korporat", fx: (t, p) => `{\\clip(0,${p.y + 230},1080,${p.y + 230})\\t(0,360,\\clip(0,${p.y - 40},1080,${p.y + 230}))}${t}` },
  bounce_letters: { label: "Huruf jatuh memantul", desc: "Tiap huruf jatuh berurutan lalu memantul", fx: (t) => letters(t, (ch, i) => `{\\alpha&HFF&\\fscy140\\t(${i * 30},${i * 30 + 1},\\alpha&H00&)\\t(${i * 30},${i * 30 + 180},\\fscy100)}${ch}`) },
  zoom_blur: { label: "Zoom dari jauh", desc: "Kecil & buram lalu maju tajam ke depan", fx: (t) => `{\\fscx30\\fscy30\\blur14\\alpha&HA0&\\t(0,300,0.7,\\fscx100\\fscy100\\blur0\\alpha&H00&)}${t}` },
  color_flash: { label: "Kilat warna", desc: "Menyala warna terang sesaat lalu kembali", fx: (t) => `{\\c&HFFFFFF&\\3c&HFFFFFF&\\t(0,90,\\3c&H000000&)\\fscx110\\fscy110\\t(0,200,\\fscx100\\fscy100)}${t}` },
  skew_slide: { label: "Miring meluncur", desc: "Meluncur dari kiri dengan teks miring lalu tegak", fx: (t, p) => `{\\move(${p.x - 500},${p.y},${p.x},${p.y},0,260)\\fax-0.35\\t(0,260,\\fax0)}${t}` },
  spring_rotate: { label: "Putar pegas", desc: "Miring tajam lalu memantul tegak seperti pegas", fx: (t) => `{\\frz25\\fscx80\\fscy80\\t(0,160,\\frz-6\\fscx105\\fscy105)\\t(160,280,\\frz2\\fscx100\\fscy100)\\t(280,360,\\frz0)}${t}` },
};

// ---------- MOTION GRAPHIC & ILUSTRASI VEKTOR ----------
const ICONS = {
  star: "m 0 -50 l 14 -16 50 -15 22 8 32 45 0 24 -32 45 -22 8 -50 -15 -14 -16",
  heart: "m 0 45 b -60 0 -45 -45 0 -18 b 45 -45 60 0 0 45",
  bolt: "m 10 -55 l -30 8 -2 8 -14 55 30 -10 2 -10",
  check: "m -40 0 l -14 26 42 -32 32 -42 -14 6 -30 -10",
  cross: "m -34 -42 l 0 -8 34 -42 42 -34 8 0 42 34 34 42 0 8 -34 42 -42 34 -8 0 -42 -34",
  arrow: "m -45 -12 l 10 -12 10 -34 50 0 10 34 10 12 -45 12",
  circle: "m 0 -50 b 28 -50 50 -28 50 0 b 50 28 28 50 0 50 b -28 50 -50 28 -50 0 b -50 -28 -28 -50 0 -50",
  sparkle: "m 0 -55 b 4 -12 12 -4 55 0 b 12 4 4 12 0 55 b -4 12 -12 4 -55 0 b -12 -4 -4 -12 0 -55",
  bulb: "m 0 -50 b 30 -50 40 -20 25 5 l 15 25 -15 25 -25 5 b -40 -20 -30 -50 0 -50 m -12 32 l 12 32 12 42 -12 42",
  money: "m -45 -28 l 45 -28 45 28 -45 28 m -10 0 b -10 -14 10 -14 10 0 b 10 14 -10 14 -10 0",
  warn: "m 0 -50 l 52 40 -52 40 m -5 -12 l 5 -12 4 16 -4 16 m -5 24 l 5 24 5 32 -5 32",
  quote: "m -40 -10 b -40 -35 -20 -40 -10 -40 l -10 -28 b -22 -28 -25 -18 -24 -10 l -8 -10 -8 20 -40 20 m 10 -10 b 10 -35 30 -40 40 -40 l 40 -28 b 28 -28 25 -18 26 -10 l 42 -10 42 20 10 20",
  fire: "m 0 -55 b 30 -25 40 0 30 25 b 22 45 -22 45 -30 25 b -38 5 -25 -10 -12 -18 b -14 -5 -5 5 2 0 b 10 -12 4 -35 0 -55",
  clock: "m 0 -50 b 28 -50 50 -28 50 0 b 50 28 28 50 0 50 b -28 50 -50 28 -50 0 b -50 -28 -28 -50 0 -50 m -4 -36 l 4 -36 4 -2 26 10 22 18 -4 4",
  play: "m -30 -45 l 45 0 -30 45",
  chart: "m -50 40 l -50 10 -25 10 -25 40 m -15 40 l -15 -10 10 -10 10 40 m 20 40 l 20 -40 45 -40 45 40",
  mic: "m -14 -50 l 14 -50 b 22 -50 22 -42 22 -40 l 22 0 b 22 14 -22 14 -22 0 l -22 -40 b -22 -50 -14 -50 -14 -50 m -4 18 l 4 18 4 40 20 40 20 48 -20 48 -20 40 -4 40",
  eye: "m -55 0 b -30 -38 30 -38 55 0 b 30 38 -30 38 -55 0 m 0 -18 b 10 -18 18 -10 18 0 b 18 10 10 18 0 18 b -10 18 -18 10 -18 0 b -18 -10 -10 -18 0 -18",
};
export const ICON_LIST = Object.keys(ICONS);
const ICON_WORDS = [[/viral|panas|hot|trending|api|gila/i, "fire"], [/waktu|jam|menit|detik|deadline|telat|pagi|malam/i, "clock"], [/video|tonton|nonton|konten|play/i, "play"], [/naik|grafik|data|persen|omzet|growth|statistik/i, "chart"], [/podcast|suara|ngomong|bicara|mic/i, "mic"], [/lihat|liat|perhatikan|mata|fokus/i, "eye"], [/cinta|sayang|suka|hati|love/i, "heart"], [/uang|duit|gaji|rupiah|cicilan|bayar|harga|jual|untung|rugi/i, "money"], [/ide|tips|cara|rahasia|trik/i, "bulb"], [/benar|berhasil|bisa|sukses|lulus/i, "check"], [/salah|gagal|jangan|stop|tidak/i, "cross"], [/awas|bahaya|hati-hati|peringatan/i, "warn"], [/cepat|kilat|energi|semangat|power/i, "bolt"], [/terbaik|hebat|keren|bintang/i, "star"]];
export const iconFor = (w) => (ICON_WORDS.find(([re]) => re.test(w)) || [0, "sparkle"])[1];

export const MOTIONS = {
  progress: { label: "Progress bar", desc: "Garis tipis di atas yang terisi sampai video selesai" },
  brand: { label: "Logo / nama pojok", desc: "Nama akun kecil di pojok atas" },
  lower_third: { label: "Lower third pembuka", desc: "Kartu nama & topik di awal video (detik 0,6–4)" },
  icons: { label: "Ilustrasi ikon", desc: "Ikon vektor (hati, uang, centang, bohlam, petir…) muncul di kata penting" },
  underline: { label: "Garis bawah menyapu", desc: "Garis aksen menyapu di bawah kata penekanan" },
  letterbox: { label: "Letterbox sinematik", desc: "Bar hitam atas-bawah masuk di momen emosional" },
  light_leak: { label: "Light leak lembut", desc: "Cahaya hangat melintas pelan (bukan untuk konten moody)" },
  frame: { label: "Bingkai tipis", desc: "Bingkai garis aksen di tepi layar" },
  counter: { label: "Nomor langkah", desc: "Lingkaran nomor 1,2,3 untuk konten tips/tutorial" },
  grain: { label: "Film grain", desc: "Butiran film halus (filter video)" },
  vignette: { label: "Vignette", desc: "Pinggir layar sedikit gelap, fokus ke tengah (filter video)" },
  // — tren TikTok/IG 2026 —
  circle_mark: { label: "Lingkaran coretan", desc: "Lingkaran garis aksen melingkari kata penting" },
  highlight_bar: { label: "Stabilo di belakang kata", desc: "Blok warna aksen menyapu di belakang kata penekanan" },
  flash: { label: "Kilat putih", desc: "Kilatan putih singkat di kata penting (energik, jangan untuk konten tenang)" },
  arrow: { label: "Panah penunjuk", desc: "Panah meluncur menunjuk kata penting" },
  kicker: { label: "Label topik atas", desc: "Pill topik kecil di atas layar sepanjang video" },
  letterbox_full: { label: "Letterbox penuh (2.35:1)", desc: "Bar sinematik sepanjang video" },
  chromatic: { label: "Pecah RGB halus", desc: "Aberasi warna tipis, nuansa Y2K (filter video)" },
  scanlines: { label: "Garis scan (VHS)", desc: "Garis horizontal tipis seperti layar lama (filter video)" },
  sharpen: { label: "Pertajam detail", desc: "Detail wajah & teks lebih tajam (filter video)" },
  sticker_tag: { label: "Stiker topik miring", desc: "Label topik seperti stiker miring di pojok atas" },
  rec_timer: { label: "REC + timer (vlog)", desc: "Titik merah REC & waktu berjalan di pojok kanan atas" },
  date_stamp: { label: "Tanggal camcorder", desc: "Cap tanggal oranye gaya kamera jadul di pojok bawah" },
  viewfinder: { label: "Bingkai viewfinder (POV)", desc: "Siku sudut kamera + REC — kesan rekaman langsung" },
  before_after: { label: "Label BEFORE / AFTER", desc: "Label 'SEBELUM' di paruh awal, 'SESUDAH' di paruh akhir" },
  speed_badge: { label: "Badge kecepatan (time-lapse)", desc: "Badge '8x' di pojok, tanda video dipercepat" },
  film_strip: { label: "Pinggiran film strip", desc: "Lubang roll film di kiri & kanan layar" },
  grid_overlay: { label: "Grid tipis", desc: "Garis grid halus seperti kertas/desain (filter video)" },
  vs_badge: { label: "Badge VS", desc: "Lencana 'VS' di tengah untuk konten perbandingan" },
  question_card: { label: "Kartu pertanyaan", desc: "Kartu 'Q' berisi topik/pertanyaan di awal video" },
  news_ticker: { label: "Running text berita", desc: "Teks berjalan di bawah layar seperti TV berita" },
  rating_stars: { label: "Rating bintang", desc: "Bintang 1–5 muncul berurutan di kata penting" },
  soundwave: { label: "Gelombang suara", desc: "Batang equalizer bergerak — podcast & ASMR" },
};

// ---------- KAMERA & GERAK 3D (ekspresi zoom untuk filter scale) ----------
export const CAMERAS = {
  static: { label: "Diam", desc: "Tanpa gerak kamera" },
  slow_push: { label: "Dorong pelan", desc: "Zoom masuk perlahan sepanjang video (102%→108%)" },
  punch: { label: "Punch-in di kata penting", desc: "Zoom cepat +8% tiap penekanan, lalu kembali" },
  shake: { label: "Getar dampak", desc: "Punch-in + getaran kecil di momen kaget" },
  drift: { label: "Melayang", desc: "Geser halus kiri-kanan, kesan handheld lembut" },
  zoom_cut: { label: "Ganti framing tiap kalimat", desc: "Bergantian wide/medium/close tiap kalimat (multi-kamera virtual)" },
  // — tren TikTok/IG 2026 —
  whip_zoom: { label: "Zoom kilat di sambungan", desc: "Tiap sambungan potongan zoom cepat lalu turun — menutupi jump cut" },
  crash_zoom: { label: "Crash zoom", desc: "Zoom kencang & mendadak di kata penting" },
  breathing: { label: "Bernapas", desc: "Zoom maju-mundur sangat pelan, terasa hidup" },
  push_pull: { label: "Dorong-tarik per kalimat", desc: "Kalimat ganjil maju pelan, kalimat genap mundur pelan" },
  handheld: { label: "Handheld natural", desc: "Goyang tangan kecil acak seperti direkam HP" },
  dolly_in: { label: "Dolly maju dramatis", desc: "Zoom masuk konsisten dari wide ke close sepanjang video" },
  reveal_out: { label: "Reveal mundur", desc: "Mulai dekat lalu mundur cepat di awal (membuka adegan)" },
  pan_lr: { label: "Pan kiri→kanan", desc: "Kamera menyapu pelan dari kiri ke kanan" },
  ken_burns: { label: "Ken Burns", desc: "Zoom + geser diagonal pelan, gaya dokumenter foto" },
  tilt_3d: { label: "Goyang 3D halus", desc: "Rotasi kecil bolak-balik, terasa seperti gimbal" },
};
export function cameraFilter(cam, dur, beats = [], lines = [], cuts = []) {
  // framing berganti selang-seling di tiap sambungan potongan → jump cut tersamarkan seperti multi-kamera.
  // Semua perubahan zoom memakai kurva halus (smoothstep 0,3 dtk) + amplitudo kecil supaya tidak pusing.
  const C = cuts.slice(0, 60);
  const ss = (x) => `(${x})*(${x})*(3-2*(${x}))`;
  const cutZ = C.length ? C.map((t, i) => { if (i % 2) return ""; const a = t.toFixed(2), b = (C[i + 1] ?? dur).toFixed(2); return `0.045*${ss(`clip((t-${a})/0.3,0,1)`)}*${ss(`clip((${b}-t)/0.3,0,1)`)}`; }).filter(Boolean).join("+") : "";
  if ((!cam || cam === "static") && !cutZ) return "";
  if (!cam || cam === "static") return `scale=w='trunc(1080*(1.01+${cutZ})/2)*2':h='trunc(1920*(1.01+${cutZ})/2)*2':eval=frame:flags=lanczos,crop=1080:1920:x='(iw-1080)/2':y='(ih-1920)/2'`;
  const B = beats.slice(0, 14);
  const pulse = (amp, len = 0.9, inn = 0.22) => B.map((t) => `${amp}*between(t,${t.toFixed(2)},${(t + len).toFixed(2)})*${ss(`min(1,(t-${t.toFixed(2)})/${inn})`)}*${ss(`min(1,(${(t + len).toFixed(2)}-t)/0.35)`)}`).join("+") || "0";
  let z = "1.02", x = "(iw-1080)/2", y = "(ih-1920)/2";
  if (cam === "slow_push") z = `1.01+0.035*t/${Math.max(1, dur).toFixed(2)}`;
  if (cam === "punch") z = `1.02+${pulse(0.055)}`;
  if (cam === "shake") { z = `1.03+${pulse(0.05, 0.6)}`; x = `(iw-1080)/2+(${pulse(1, 0.35, 0.08)})*5*sin(t*40)`; y = `(ih-1920)/2+(${pulse(1, 0.35, 0.08)})*4*cos(t*35)`; }
  if (cam === "drift") { z = "1.06"; x = "(iw-1080)/2+18*sin(t*0.45)"; y = "(ih-1920)/2+12*sin(t*0.31)"; }
  if (cam === "zoom_cut") { const parts = lines.slice(0, 40).map((ln, i) => { const a = ln.s.toFixed(2), b = (lines[i + 1]?.s ?? dur).toFixed(2); return `${[0, 0.035, 0.065][i % 3]}*${ss(`clip((t-${a})/0.35,0,1)`)}*${ss(`clip((${b}-t)/0.35,0,1)`)}`; }); z = `1.02+${parts.join("+") || 0}`; }
  if (cam === "whip_zoom") { const W = C.map((t) => `0.05*between(t,${t.toFixed(2)},${(t + 0.6).toFixed(2)})*${ss(`(1-(t-${t.toFixed(2)})/0.6)`)}`).join("+"); z = `1.02+${W || 0}`; }
  if (cam === "crash_zoom") z = `1.02+${pulse(0.065, 0.5, 0.14)}`;
  if (cam === "breathing") z = "1.035+0.015*sin(t*1.1)";
  if (cam === "push_pull") { const parts = lines.slice(0, 40).map((ln, i) => { const a = ln.s.toFixed(2), b = (lines[i + 1]?.s ?? dur).toFixed(2), r = `clip((t-${a})/max(0.5,${b}-${a}),0,1)`; return `between(t,${a},${b})*${i % 2 ? `(0.05-0.04*${r})` : `(0.01+0.04*${r})`}`; }); z = `1.01+${parts.join("+") || 0}`; }
  if (cam === "dolly_in") z = `1.01+0.075*t/${Math.max(1, dur).toFixed(2)}`;
  if (cam === "reveal_out") z = "1.02+0.07*max(0,1-t/0.8)";
  if (cam === "pan_lr") { z = "1.08"; x = `(iw-1080)*clip(t/${Math.max(1, dur).toFixed(2)},0,1)`; }
  if (cam === "ken_burns") { z = `1.03+0.05*t/${Math.max(1, dur).toFixed(2)}`; x = `(iw-1080)*(0.3+0.4*t/${Math.max(1, dur).toFixed(2)})`; y = `(ih-1920)*(0.6-0.3*t/${Math.max(1, dur).toFixed(2)})`; }
  if (cam === "tilt_3d") z = "1.07";
  if (cam === "handheld") { z = "1.05"; x = "(iw-1080)/2+6*sin(t*1.7)+3*sin(t*3.1+1)"; y = "(ih-1920)/2+5*sin(t*1.3+2)+2*sin(t*2.9)"; }
  if (cutZ && !["zoom_cut", "whip_zoom"].includes(cam)) z = `${z}+${cutZ}`;
  z = `min(${z},1.09)`; // batas zoom: lebih dari ini sumber 1080p jadi buram
  if (cam === "tilt_3d") return `scale=w='trunc(1080*(${z})/2)*2':h='trunc(1920*(${z})/2)*2':eval=frame:flags=lanczos,crop=1080:1920:x='${x}':y='${y}',rotate='0.012*sin(t*0.9)':ow=1080:oh=1920:fillcolor=black`;
  return `scale=w='trunc(1080*(${z})/2)*2':h='trunc(1920*(${z})/2)*2':eval=frame:flags=lanczos,crop=1080:1920:x='${x}':y='${y}'`;
}

// ---------- GRADING ----------
export const GRADES = {
  moody: { label: "Moody sinematik", desc: "Gelap, biru di bayangan, saturasi turun (Jurnal Ebi)", vf: "curves=master='0/0 0.08/0.03 0.3/0.21 0.55/0.44 0.8/0.67 1/0.88',colorbalance=rs=-0.05:gs=-0.015:bs=0.06:rm=0.01:bm=-0.005:rh=-0.015:gh=-0.005:bh=0.015,eq=saturation=0.9:contrast=1.04", sw: ["#1b2333", "#7d8799"] },
  clean: { label: "Bersih terang", desc: "Natural, sedikit cerah & tajam — edukasi, tutorial", vf: "eq=contrast=1.05:saturation=1.08:brightness=0.02,unsharp=5:5:0.4", sw: ["#e9edf2", "#4a90d9"] },
  warm: { label: "Hangat keemasan", desc: "Kulit hangat, nuansa sore — podcast, lifestyle", vf: "colorbalance=rs=0.04:gs=0.01:bs=-0.04:rm=0.05:gm=0.01:bm=-0.04:rh=0.03:bh=-0.03,eq=saturation=1.05:contrast=1.03", sw: ["#f3c58a", "#8a4b2a"] },
  teal_orange: { label: "Teal & orange", desc: "Gaya film Hollywood — storytelling", vf: "colorbalance=rs=-0.08:gs=0.0:bs=0.08:rm=0.0:bm=0.0:rh=0.08:gh=0.02:bh=-0.08,eq=saturation=1.1:contrast=1.06", sw: ["#1e6f78", "#e8873a"] },
  vintage: { label: "Vintage film", desc: "Pudar hangat seperti film lama", vf: "curves=preset=vintage,eq=saturation=0.85", sw: ["#c9b28b", "#5c4a3a"] },
  bw: { label: "Hitam putih kontras", desc: "Monokrom dramatis — quote, motivasi", vf: "hue=s=0,curves=master='0/0 0.25/0.18 0.75/0.85 1/1'", sw: ["#111111", "#eeeeee"] },
  pastel: { label: "Pastel lembut", desc: "Hitam diangkat, warna lembut — aesthetic", vf: "curves=master='0/0.06 0.5/0.52 1/0.96',eq=saturation=0.85,colorbalance=rh=0.03:bh=0.02", sw: ["#f6d6e0", "#b9d7ea"] },
  vivid: { label: "Vivid pop", desc: "Warna menyala, kontras tinggi — hype, tips", vf: "eq=saturation=1.32:contrast=1.08", sw: ["#ff3d6e", "#ffd400"] },
  night: { label: "Malam dingin", desc: "Biru dingin & gelap — misteri, horor, tech", vf: "colorbalance=rs=-0.06:gs=-0.01:bs=0.1:rm=-0.04:bm=0.06,curves=master='0/0 0.4/0.3 1/0.9',eq=saturation=0.8", sw: ["#0d1b2a", "#3a86ff"] },
  none: { label: "Tanpa grading", desc: "Warna asli kamera", vf: "", sw: ["#888888", "#cccccc"] },
};

// ---------- PRESET PER JENIS KONTEN ----------
export const PRESETS = {
  curhat_moody: { label: "Curhat moody", desc: "Cerita jujur, tenang, sinematik gelap", font_title: "dmserif_i", font_sub: "poppins_black", sub_style: "karaoke", kinetic: "fade", motions: ["letterbox"], grade: "moody", camera: "slow_push", text: "#F2E8DC", accent: "#F5B537", outline: "#070A12", music: "sedih" },
  edukasi_clean: { label: "Edukasi bersih", desc: "Menjelaskan sesuatu, jelas & rapi", font_title: "poppins_black", font_sub: "poppins_xb", sub_style: "box", kinetic: "rise", motions: ["progress", "brand", "icons", "underline"], grade: "clean", camera: "punch", text: "#FFFFFF", accent: "#2F80ED", boxText: "#FFFFFF", outline: "#0B1A33", music: "tenang" },
  tips_listicle: { label: "Tips / listicle", desc: "5 cara, 3 kesalahan, langkah-langkah", font_title: "archivo", font_sub: "archivo", sub_style: "pop", kinetic: "slam", motions: ["progress", "counter", "icons", "underline"], grade: "vivid", camera: "punch", text: "#FFFFFF", accent: "#FFD400", outline: "#000000", music: "harapan" },
  podcast_clip: { label: "Potongan podcast", desc: "Obrolan, wawancara, dua orang", font_title: "poppins_xb", font_sub: "poppins_sb", sub_style: "gradient_sweep", kinetic: "rise", motions: ["lower_third", "brand", "progress"], grade: "warm", camera: "zoom_cut", text: "#FFFFFF", accent: "#FF8A3D", outline: "#1A1A1A", music: "tenang" },
  storytelling: { label: "Storytelling sinematik", desc: "Cerita dramatis dengan alur", font_title: "dmserif", font_sub: "dmserif_i", sub_style: "cinematic", kinetic: "zoom_out", motions: ["letterbox", "grain", "vignette"], grade: "teal_orange", camera: "slow_push", text: "#F4EDE4", accent: "#E8873A", outline: "#0A0A0A", music: "sedih" },
  hype_komedi: { label: "Hype / komedi", desc: "Energik, lucu, cepat, reaksi", font_title: "luckiest", font_sub: "bangers", sub_style: "hype", kinetic: "stamp", motions: ["icons", "progress"], grade: "vivid", camera: "shake", text: "#FFFFFF", accent: "#FFE600", outline: "#000000", music: "harapan" },
  motivasi_bold: { label: "Motivasi tegas", desc: "Kata-kata kuat, menyalakan semangat", font_title: "anton", font_sub: "bebas", sub_style: "twotone", kinetic: "zoom_out", motions: ["vignette", "underline"], grade: "bw", camera: "punch", text: "#FFFFFF", accent: "#E63946", outline: "#000000", music: "harapan" },
  review_produk: { label: "Review produk", desc: "Kelebihan, kekurangan, harga", font_title: "russo", font_sub: "poppins_xb", sub_style: "box", kinetic: "slide", motions: ["lower_third", "icons", "progress", "brand"], grade: "clean", camera: "punch", text: "#FFFFFF", accent: "#00C48C", boxText: "#0B1F17", outline: "#0B1F17", music: "tenang" },
  berita_fakta: { label: "Berita / fakta", desc: "Informasi, data, kabar terbaru", font_title: "alfaslab", font_sub: "poppins_sb", sub_style: "minimal", kinetic: "typewriter", motions: ["lower_third", "brand", "progress", "frame"], grade: "clean", camera: "static", text: "#FFFFFF", accent: "#D7263D", outline: "#101010", music: "tenang" },
  aesthetic: { label: "Aesthetic lifestyle", desc: "Vlog, rutinitas, estetik & lembut", font_title: "pacifico", font_sub: "yeseva", sub_style: "cinematic", kinetic: "fade", motions: ["light_leak", "grain"], grade: "pastel", camera: "drift", text: "#FFF8F0", accent: "#F4A6C1", outline: "#4A3A40", music: "tenang" },
  tutorial: { label: "Tutorial langkah", desc: "Cara membuat / memakai sesuatu", font_title: "paytone", font_sub: "poppins_xb", sub_style: "karaoke", kinetic: "rise", motions: ["counter", "progress", "icons", "brand"], grade: "clean", camera: "zoom_cut", text: "#FFFFFF", accent: "#7B61FF", outline: "#14102B", music: "tenang" },
  quote_elegan: { label: "Quote elegan", desc: "Kutipan, renungan, kalimat bijak", font_title: "playfair", font_sub: "dmserif_i", sub_style: "typewriter", kinetic: "typewriter", motions: ["grain", "vignette", "letterbox"], grade: "vintage", camera: "slow_push", text: "#F5EFE6", accent: "#C9A227", outline: "#1A1408", music: "sedih" },
  retro_90an: { label: "Retro 80/90-an", desc: "Nostalgia, warna jadul, neon", font_title: "monoton", font_sub: "bungee", sub_style: "retro", kinetic: "glitch", motions: ["grain", "frame"], grade: "vintage", camera: "drift", text: "#FFF3B0", accent: "#FF4FA3", outline: "#2B0F3A", music: "harapan" },
  gaming_tech: { label: "Gaming / tech", desc: "Game, gadget, teknologi", font_title: "blackops", font_sub: "rubikmono", sub_style: "neon", kinetic: "glitch", motions: ["frame", "progress", "icons"], grade: "night", camera: "shake", text: "#E8FBFF", accent: "#00F0FF", outline: "#05121A", music: "harapan" },
  anak_keluarga: { label: "Anak & keluarga", desc: "Ceria, hangat, ramah keluarga", font_title: "titan", font_sub: "chewy", sub_style: "bounce", kinetic: "spin", motions: ["icons", "frame"], grade: "pastel", camera: "drift", text: "#FFFFFF", accent: "#FF7A59", outline: "#5A2A1A", music: "harapan" },
  misteri_horor: { label: "Misteri / horor", desc: "Cerita seram, kasus, teka-teki", font_title: "elite", font_sub: "elite", sub_style: "typewriter", kinetic: "typewriter", motions: ["vignette", "grain", "letterbox"], grade: "night", camera: "shake", text: "#E6E6E6", accent: "#B30000", outline: "#000000", music: "sedih" },
  bisnis_finansial: { label: "Bisnis & finansial", desc: "Uang, investasi, karier, angka", font_title: "bowlby", font_sub: "poppins_xb", sub_style: "emphasis", kinetic: "slam", motions: ["progress", "icons", "underline", "brand"], grade: "teal_orange", camera: "punch", text: "#FFFFFF", accent: "#21D07A", outline: "#06140C", music: "harapan" },
  tulisan_tangan: { label: "Catatan tangan", desc: "Personal, jurnal, santai", font_title: "marker", font_sub: "kalam", sub_style: "handwritten", kinetic: "wave", motions: ["underline", "icons"], grade: "warm", camera: "drift", text: "#FFFFFF", accent: "#FFC857", outline: "#2B1E0E", music: "tenang" },
  // — preset tren TikTok/IG 2026 —
  velocity_bold: { label: "Velocity bold", desc: "Talking head energik: 2 kata melesat, crash zoom, kilat", font_title: "anton", font_sub: "anton", sub_style: "velocity", kinetic: "velocity", motions: ["progress", "flash", "highlight_bar"], grade: "vivid", camera: "crash_zoom", text: "#FFFFFF", accent: "#FFE14D", outline: "#000000", boxText: "#000000", music: "harapan" },
  edukasi_kinetik: { label: "Edukasi kinetik", desc: "Menjelaskan sambil ngomong ke kamera, stabilo & lingkaran", font_title: "paytone", font_sub: "poppins_xb", sub_style: "grow_active", kinetic: "elastic", motions: ["highlight_bar", "circle_mark", "progress", "icons"], grade: "clean", camera: "whip_zoom", text: "#FFFFFF", accent: "#3DDC97", outline: "#0B1F17", boxText: "#0B1F17", music: "harapan" },
  storytime: { label: "Storytime", desc: "Cerita pengalaman pribadi, ritme dorong-tarik", font_title: "abril", font_sub: "poppins_black", sub_style: "grow_active", kinetic: "rotate_3d", motions: ["circle_mark", "letterbox", "vignette"], grade: "warm", camera: "push_pull", text: "#FFF6EC", accent: "#FF9F43", outline: "#2A1608", music: "tenang" },
  clean_girl: { label: "Clean aesthetic", desc: "Lembut, rapi, estetik — rutinitas & lifestyle", font_title: "yeseva", font_sub: "poppins_sb", sub_style: "blur_reveal", kinetic: "blur_in", motions: ["grain", "sharpen"], grade: "pastel", camera: "breathing", text: "#FFFFFF", accent: "#E7B8A4", outline: "#5B463F", music: "tenang" },
  mini_vlog: { label: "Mini vlog sinematik", desc: "Vlog pendek, letterbox penuh, handheld", font_title: "playfair", font_sub: "poppins_sb", sub_style: "minimal", kinetic: "tracking", motions: ["letterbox_full", "grain"], grade: "teal_orange", camera: "handheld", text: "#F6F1EA", accent: "#F2B880", outline: "#000000", music: "tenang" },
  y2k_chrome: { label: "Y2K / chrome", desc: "Nostalgia 2000-an, pecah RGB, huruf pop", font_title: "bungee", font_sub: "righteous", sub_style: "elastic_word", kinetic: "pop_letters", motions: ["chromatic", "frame", "kicker"], grade: "vivid", camera: "whip_zoom", text: "#FFFFFF", accent: "#C77DFF", outline: "#1A0633", boxText: "#FFFFFF", music: "harapan" },
  super_cepat: { label: "Super cepat (brainrot)", desc: "Tempo kilat, satu kata flip, getar & kilat", font_title: "luckiest", font_sub: "luckiest", sub_style: "flip_word", kinetic: "shake_txt", motions: ["flash", "icons", "progress"], grade: "vivid", camera: "shake", text: "#FFFFFF", accent: "#00E5FF", outline: "#000000", music: "harapan" },
  dokumenter: { label: "Dokumenter / explainer", desc: "Fakta & kasus, panah, label topik, sapu terbuka", font_title: "alfaslab", font_sub: "poppins_xb", sub_style: "karaoke", kinetic: "mask_reveal", motions: ["kicker", "highlight_bar", "arrow", "progress"], grade: "teal_orange", camera: "push_pull", text: "#FFFFFF", accent: "#FFB703", outline: "#000000", boxText: "#000000", music: "tenang" },
  premium_minimal: { label: "Premium minimalis", desc: "Mewah & tenang, spasi merapat, detail tajam", font_title: "dmserif", font_sub: "poppins_sb", sub_style: "blur_reveal", kinetic: "tracking", motions: ["vignette", "sharpen"], grade: "moody", camera: "breathing", text: "#F4EFE8", accent: "#D4AF37", outline: "#0A0A0A", music: "tenang" },
  reaksi: { label: "Reaksi / komentar", desc: "Reaksi ke video/berita, panah & lingkaran coretan", font_title: "bangers", font_sub: "lilita", sub_style: "elastic_word", kinetic: "squash", motions: ["circle_mark", "arrow", "icons"], grade: "vivid", camera: "crash_zoom", text: "#FFFFFF", accent: "#FF4D6D", outline: "#000000", music: "harapan" },
};

// preset klasik (galeri lama) — sisanya gaya per tema/sub tema dari themes.js
export const CLASSIC_PRESETS = Object.keys(PRESETS);
Object.assign(PRESETS, THEME_STYLES);
export const classicPresets = () => Object.fromEntries(CLASSIC_PRESETS.map((k) => [k, PRESETS[k]]));
// "sub:<id sub tema>" = AI pilih di dalam sub itu; default ke gaya pertama (paling direkomendasikan)
export const presetKey = (id) => { if (id && String(id).startsWith("sub:")) { const s = subOf(String(id).slice(4)); return s ? `${s.sub.id}.${s.sub.styles[0]}` : null; } return id; };

// gabung preset + override milik proyek/revisi → tema final
export function resolveStyle(cfg, override = {}) {
  const base = PRESETS[presetKey(override.preset || (cfg.style_preset !== "auto" && cfg.style_preset) || "curhat_moody")] || PRESETS.curhat_moody;
  const o = { ...(cfg.style_custom || {}), ...override };
  const okColor = (k, v) => !["text", "accent", "outline", "boxText"].includes(k) || /^#[0-9a-f]{6}$/i.test(String(v));
  const pick = (k) => (o[k] !== undefined && o[k] !== null && o[k] !== "" && o[k] !== "preset" && okColor(k, o[k]) ? o[k] : base[k]);
  const s = {
    preset: override.preset || cfg.style_preset, font_title: pick("font_title"), font_sub: pick("font_sub"), sub_style: pick("sub_style"), sub_pos: pick("sub_pos") || "bawah",
    sub_case: pick("sub_case") || "asli", kinetic: pick("kinetic"), grade: pick("grade"), camera: pick("camera"),
    motions: (o.motions || base.motions).filter((m) => !(o.motions_remove || []).includes(m)).concat(o.motions_add || []).filter((v, i, a) => a.indexOf(v) === i),
    text: pick("text"), accent: pick("accent"), outline: pick("outline"), boxText: pick("boxText") || "#000000", sub_size: Number(pick("sub_size")) || 0, music: pick("music"),
    ba_labels: o.ba_labels || base.ba_labels || null,
    // transisi di tiap sambungan potongan (dissolve halus default), ilustrasi animasi sesuai kata, kata aktif subtitle "pop"
    cut_fx: pick("cut_fx") || "dissolve", cut_dur: Number(pick("cut_dur")) || 0,
    illus: pick("illus") || "normal", sub_pop: pick("sub_pop") ?? true,
  };
  if (String(s.accent).toLowerCase() === String(s.text).toLowerCase()) s.accent = base.accent && base.accent.toLowerCase() !== String(s.text).toLowerCase() ? base.accent : "#F5B537";
  return s;
}

// ---------- RAKIT 1 FILE ASS: subtitle + kinetic hook + penekanan + motion graphic ----------
export function buildFX({ words = [], dur, style, hook = "", emphasis = [], iconBeats = [], brand = "", topic = "", texts = [], quiet = null }) {
  const st = style;
  const subFont = font(st.font_sub), titleFont = font(st.font_title);
  const up = st.sub_case === "kapital" ? (w) => w.toUpperCase() : st.sub_case === "kecil" ? (w) => w.toLowerCase() : (w) => w;
  const th = { text: st.text, accent: st.accent, outline: st.outline, boxText: st.boxText, up };
  const S = SUB_STYLES[st.sub_style] || SUB_STYLES.karaoke;
  const size = Math.max(st.sub_size || 0, S.max === 1 ? 110 : S.max >= 7 ? 62 : S.max <= 3 ? 82 : 74);
  const center = st.sub_pos === "tengah";
  const align = center ? 5 : 2, mv = center ? 0 : 500;
  const C = (h, a = 0) => hex2ass(h, a);
  const styles = [
    `Style: Sub,${subFont},${size},${C(st.text)},${C(st.accent)},${C(st.outline)},&H96000000,0,0,0,0,100,100,0,0,1,${Math.round(size / 18)},3,${align},90,90,${mv},1`,
    `Style: SubBig,${subFont},${Math.round(size * 1.35)},${C(st.text)},${C(st.accent)},${C(st.outline)},&H96000000,0,0,0,0,100,100,0,0,1,${Math.round(size / 12)},4,${align},70,70,${mv},1`,
    `Style: SubBox,${subFont},${size},${C(st.boxText)},${C(st.accent)},${C(st.accent)},${C(st.accent)},0,0,0,0,100,100,0,0,3,${Math.round(size / 5)},0,${align},90,90,${mv},1`,
    `Style: SubGlow,${subFont},${size},${C(st.accent, 0x40)},${C(st.accent)},${C(st.accent, 0x30)},&HFF000000,0,0,0,0,100,100,0,0,1,${Math.round(size / 6)},0,${align},90,90,${mv},1`,
    `Style: SubHype,${subFont},${Math.round(size * 1.2)},${C(st.text)},${C(st.accent)},&H00000000,&H96000000,0,0,0,0,100,100,0,0,1,${Math.round(size / 7)},6,${align},70,70,${mv},1`,
    `Style: SubMin,${subFont},${Math.round(size * 0.95)},${C(st.text)},${C(st.accent)},&H64000000,&H64000000,0,0,0,0,100,100,0,0,3,14,0,${align},120,120,${mv + 20},1`,
    `Style: SubCine,${subFont},${Math.max(60, Math.round(size * 0.95))},${C(st.text)},${C(st.accent)},&H80000000,&H96000000,0,0,0,0,100,100,3,0,1,1,2,${align},120,120,${mv},1`,
    `Style: SubRetro,${subFont},${size},${C(st.text)},${C(st.accent)},${C(st.outline)},${C(st.accent)},0,0,0,0,100,100,2,0,1,3,7,${align},90,90,${mv},1`,
    `Style: SubSweep,${subFont},${size},${C(st.accent)},${C(st.text)},${C(st.outline)},&H96000000,0,0,0,0,100,100,0,0,1,${Math.round(size / 18)},3,${align},90,90,${mv},1`,
    `Style: Title,${titleFont},118,${C(st.text)},${C(st.accent)},${C(st.outline)},&H96000000,0,0,0,0,100,100,0,0,1,5,4,8,80,80,330,1`,
    `Style: Emph,${titleFont},150,${C(st.accent)},${C(st.text)},${C(st.outline)},&H96000000,0,0,0,0,100,100,0,0,1,7,5,5,60,60,0,1`,
    `Style: Small,${font("poppins_sb")},34,${C(st.text)},${C(st.accent)},&H80000000,&H80000000,0,0,0,0,100,100,1,0,1,1,1,7,60,60,60,1`,
    `Style: Shape,Arial,10,${C(st.accent)},${C(st.accent)},${C(st.outline)},&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1`,
  ];
  const E = [];
  // ATURAN: jangan ada tulisan dobel atas-bawah dengan kalimat yang sama.
  // Kalau judul hook / teks tambahan berisi kalimat yang sama dengan yang sedang diucapkan, subtitle di rentang itu disembunyikan
  // (teks besar sudah berfungsi sebagai subtitle).
  const hEnd = Math.min(3.2, dur * 0.25);
  const nw = (x) => String(x).toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const dupWin = (txt, s0, e0) => {
    const tw = String(txt).split(/\s+/).map(nw).filter(Boolean); if (tw.length < 2) return false;
    const spoken = new Set(words.filter((w) => w.e > s0 - 0.3 && w.s < e0 + 0.8).map((w) => nw(w.w)));
    return tw.filter((w) => spoken.has(w)).length / tw.length >= 0.5;
  };
  const dupText = (a, b) => { const A = String(a).split(/\s+/).map(nw).filter(Boolean), B = new Set(String(b).split(/\s+/).map(nw).filter(Boolean)); return A.length > 0 && A.filter((w) => B.has(w)).length / A.length >= 0.5; };
  // teks tambahan yang sama dengan teks 3D di waktu yang sama = dobel → dibuang
  texts = texts.filter((t) => !iconBeats.some((b) => b.s < t.e && b.e > t.s && dupText(t.teks, b.kata)) && !emphasis.some((b) => b.s < t.e && b.e > t.s && dupText(t.teks, b.kata)));
  const hide = [];
  if (hook && dupWin(hook, 0, hEnd)) hide.push([0, hEnd]);
  for (const t of texts) if (dupWin(t.teks, t.s, t.e)) hide.push([t.s, t.e]);
  const subWords = hide.length ? words.filter((w) => !hide.some(([a, b]) => w.s < b && w.e > a)) : words;
  // subtitle
  if (subWords.length) {
    let sev = S.build(groupLines(subWords, S.max, S.chars || 26), th);
    // subtitle "hidup": kata yang sedang diucapkan meletup kecil (118% → 100%) — untuk gaya yang belum punya animasi skala sendiri
    if (st.sub_pop !== false) {
      const A = `{\\c${col(st.accent)}}`, Tc = `{\\c${col(st.text)}}`;
      sev = sev.map((l) => (l.includes("\\fsc") || !l.includes(A) ? l : l.replace(A, `{\\c${col(st.accent)}\\fscx118\\fscy118\\t(0,130,\\fscx100\\fscy100)}`).replace(Tc, `{\\c${col(st.text)}\\fscx100\\fscy100}`)));
    }
    E.push(...sev);
  }
  // kinetic hook (judul pembuka)
  const K = KINETIC[st.kinetic] || KINETIC.rise;
  const hookOn = !!hook && !st.motions.includes("question_card"); // kartu Q sudah memuat hook → jangan dobel
  const sameHook = (txt) => !!hook && dupText(txt, hook);
  if (hookOn) {
    const lines = wrapTitle(hook.toUpperCase(), 14).slice(0, 3);
    // ukuran judul menyesuaikan panjang baris & lebar font → tidak pernah ter-wrap sendiri / menumpuk
    const wide = /krona|michroma|rubikmono|bungee|dela|pressstart|audiowide|blackops|monoton|bagel|rammetto|russo/.test(st.font_title) ? 0.8 : 1;
    const fsz = Math.round(118 * Math.min(1, (11 / Math.max(...lines.map((l) => l.length), 1)) * wide));
    lines.forEach((ln, i) => {
      const p = { x: 540, y: 320 + i * Math.round(fsz * 1.12) };
      const d = i * 0.12;
      if (K.glitch) {
        E.push(ev(3, d, hEnd, "Title", `{\\an8\\pos(${p.x - 6},${p.y})\\fs${fsz}\\q2\\c&H0000FF&\\alpha&H60&\\t(0,60,\\alpha&HFF&)\\t(120,180,\\alpha&H60&)\\t(240,300,\\alpha&HFF&)}${esc(ln)}`));
        E.push(ev(3, d, hEnd, "Title", `{\\an8\\pos(${p.x + 6},${p.y})\\fs${fsz}\\q2\\c&HFFFF00&\\alpha&H60&\\t(0,60,\\alpha&HFF&)\\t(150,210,\\alpha&H60&)\\t(270,330,\\alpha&HFF&)}${esc(ln)}`));
      }
      E.push(ev(4, d, hEnd, "Title", `{\\an8\\pos(${p.x},${p.y})\\fs${fsz}\\q2\\fad(0,220)}` + K.fx(esc(ln), p)));
    });
  }
  // kata penekanan (judul tengah besar) + ikon + garis bawah
  emphasis.forEach((em, i) => {
    const s = em.s, e = Math.min(em.e, s + 1.6), txt = esc(em.kata.toUpperCase());
    const p = { x: 540, y: center ? 1330 : 1130 };
    E.push(ev(5, s, e, "Emph", `{\\an5\\pos(${p.x},${p.y})\\fad(0,160)}` + (KINETIC[st.kinetic]?.glitch ? KINETIC.slam : K).fx(txt, p)));
    if (st.motions.includes("underline")) { const w = Math.min(860, txt.length * 70); E.push(ev(5, s + 0.15, e, "Shape", `{\\an7\\pos(${540 - w / 2},${p.y + 92})\\p1\\clip(${540 - w / 2},${p.y + 80},${540 - w / 2},${p.y + 120})\\t(0,260,\\clip(${540 - w / 2},${p.y + 80},${540 + w / 2},${p.y + 120}))}m 0 0 l ${w} 0 ${w} 14 0 14{\\p0}`)); }
    if (st.motions.includes("icons")) { const ic = em.icon || iconFor(em.kata); const side = i % 2 ? 860 : 220; E.push(ev(6, s + 0.05, e, "Shape", `{\\an7\\pos(${side},${p.y - 150})\\fscx10\\fscy10\\t(0,180,\\fscx150\\fscy150)\\t(180,260,\\fscx130\\fscy130)\\frz${i % 2 ? 12 : -12}\\bord4\\3c${col(st.outline)}\\p1}${ICONS[ic] || ICONS.sparkle}{\\p0}`)); }
  });
  // ikon di samping teks 3D (saat teks 3D aktif, penekanan tidak dipakai)
  if (style.motions.includes("icons")) iconBeats.forEach((b, i) => { const ic = b.icon || iconFor(b.kata); const side = i % 2 ? 880 : 200; E.push(ev(6, b.s + 0.1, Math.min(b.e, b.s + 1.8), "Shape", `{\\an7\\pos(${side},980)\\fscx10\\fscy10\\t(0,180,\\fscx150\\fscy150)\\t(180,260,\\fscx130\\fscy130)\\frz${i % 2 ? 12 : -12}\\bord4\\3c${col(style.outline)}\\p1}${ICONS[ic] || ICONS.sparkle}{\\p0}`)); });
  // teks tambahan dari revisi
  texts.forEach((t) => {
    const y = t.posisi === "atas" ? 360 : t.posisi === "tengah" ? 1150 : 1300;
    const A = KINETIC[t.anim] || K;
    E.push(ev(7, t.s, t.e, "Title", `{\\an5\\pos(540,${y})\\fad(0,180)}` + A.fx(esc(String(t.teks).toUpperCase()), { x: 540, y })));
  });
  // motion graphic
  const M = st.motions;
  if (M.includes("progress")) E.push(ev(8, 0, dur, "Shape", `{\\an7\\pos(0,0)\\p1\\clip(0,0,0,14)\\t(0,${Math.round(dur * 1000)},\\clip(0,0,1080,14))}m 0 0 l 1080 0 1080 12 0 12{\\p0}`));
  if (M.includes("brand") && brand) E.push(ev(8, 0.3, dur, "Small", `{\\an7\\pos(64,${M.includes("progress") ? 70 : 60})\\fad(400,0)}${esc(brand.toUpperCase())}`));
  if (M.includes("lower_third") && topic) {
    const tt = esc(topic.slice(0, 34));
    E.push(ev(8, 0.6, 4.2, "Shape", `{\\an7\\pos(-700,1500)\\move(-700,1500,60,1500,0,320)\\fad(0,250)\\1a&H20&\\p1}m 0 0 l 640 0 660 120 0 120{\\p0}`));
    E.push(ev(9, 0.75, 4.2, "Small", `{\\an7\\move(-640,1518,90,1518,0,320)\\fad(0,250)\\fs30\\c${col(st.outline)}}${esc(brand.toUpperCase())}`));
    E.push(ev(9, 0.85, 4.2, "Small", `{\\an7\\move(-640,1562,90,1562,0,320)\\fad(0,250)\\fs40\\c${col(st.outline)}}${tt}`));
  }
  if (M.includes("letterbox") && quiet) E.push(ev(2, quiet[0], quiet[1], "Shape", `{\\an7\\pos(0,0)\\c&H000000&\\fad(300,300)\\p1}m 0 0 l 1080 0 1080 150 0 150 m 0 1770 l 1080 1770 1080 1920 0 1920{\\p0}`));
  if (M.includes("frame")) E.push(ev(2, 0, dur, "Shape", `{\\an7\\pos(0,0)\\1a&HFF&\\bord6\\3c${col(st.accent)}\\p1}m 30 30 l 1050 30 1050 1890 30 1890{\\p0}`));
  if (M.includes("light_leak")) for (let k = 0; k < Math.max(1, Math.floor(dur / 12)); k++) { const s = 2 + k * 12; E.push(ev(2, s, s + 4, "Shape", `{\\an7\\pos(0,0)\\move(-500,300,900,700)\\c&H5AB4FF&\\alpha&HD0&\\blur80\\fad(900,900)\\p1}${ICONS.circle.replace(/-?\d+/g, (n) => String(n * 9))}{\\p0}`)); }
  if (M.includes("counter")) emphasis.slice(0, 6).forEach((em, i) => E.push(ev(6, em.s, Math.min(em.e + 0.8, em.s + 2.2), "Shape", `{\\an7\\pos(80,1180)\\fscx0\\fscy0\\t(0,160,\\fscx100\\fscy100)\\p1}${ICONS.circle.replace(/-?\d+/g, (n) => String(Math.round(n * 1.1)))}{\\p0}`), ev(7, em.s, Math.min(em.e + 0.8, em.s + 2.2), "Title", `{\\an5\\pos(80,1180)\\fs70\\c${col(st.outline)}\\bord0\\shad0\\fscx0\\fscy0\\t(0,160,\\fscx100\\fscy100)}${i + 1}`)));
  // motion tren 2026 di kata penekanan
  const EM = emphasis; // motion penunjuk (lingkaran, panah, stabilo, bintang) hanya untuk kata penekanan di tengah — teks 3D di belakang kepala punya posisinya sendiri
  EM.forEach((em, i) => {
    const s0 = em.s, e0 = Math.min(em.e, s0 + 1.6), y = em.y3d ? 980 : center ? 1330 : 1130, w = Math.min(900, Math.max(260, String(em.kata || "").length * 72));
    if (M.includes("circle_mark")) E.push(ev(6, s0 + 0.1, e0, "Shape", (() => { const L = 540 - w / 2 - 50, R = 540 + w / 2 + 50; return `{\\an7\\pos(0,0)\\1a&HFF&\\bord7\\3c${col(st.accent)}\\clip(${L - 20},${y - 140},${L - 20},${y + 140})\\t(0,260,\\clip(${L - 20},${y - 140},${R + 20},${y + 140}))\\fad(0,150)\\p1}m ${L} ${y} b ${L} ${y - 125} ${R} ${y - 125} ${R} ${y} b ${R} ${y + 125} ${L} ${y + 125} ${L + 12} ${y - 10}{\\p0}`; })()));
    if (M.includes("highlight_bar") && !em.y3d) E.push(ev(4, s0, e0, "Shape", `{\\an7\\pos(${540 - w / 2 - 30},${y - 70})\\1a&H30&\\clip(${540 - w / 2 - 30},${y - 80},${540 - w / 2 - 30},${y + 90})\\t(0,200,\\clip(${540 - w / 2 - 30},${y - 80},${540 + w / 2 + 30},${y + 90}))\\fad(0,150)\\p1}m 0 0 l ${w + 60} 0 ${w + 60} 150 0 150{\\p0}`));
    if (M.includes("flash")) E.push(ev(9, s0, s0 + 0.18, "Shape", `{\\an7\\pos(0,0)\\c&HFFFFFF&\\alpha&H50&\\t(0,180,\\alpha&HFF&)\\p1}m 0 0 l 1080 0 1080 1920 0 1920{\\p0}`));
    if (M.includes("arrow")) { const L = i % 2 === 0, x0 = L ? 120 : 960; E.push(ev(6, s0 + 0.12, e0, "Shape", `{\\an5\\move(${L ? -100 : 1180},${y - 190},${x0},${y - 190},0,220)\\frz${L ? -35 : 215}\\bord3\\3c${col(st.outline)}\\fad(0,150)\\p1}m 0 -14 l 90 -14 90 -40 150 0 90 40 90 14 0 14{\\p0}`)); }
  });
  if (M.includes("kicker") && topic) { const tt = esc(topic.toUpperCase().slice(0, 28)), pw = Math.min(900, tt.length * 24 + 70); const k0 = hookOn && sameHook(topic) ? hEnd : 0.4; E.push(ev(8, k0, dur, "Shape", `{\\an8\\pos(540,120)\\fad(300,0)\\1a&H10&\\p1}m 0 0 l ${pw} 0 ${pw} 64 0 64{\\p0}`), ev(9, k0, dur, "Small", `{\\an8\\pos(540,132)\\fad(300,0)\\fs32\\c${col(st.boxText || st.outline)}}${tt}`)); }
  if (M.includes("letterbox_full")) E.push(ev(2, 0, dur, "Shape", `{\\an7\\pos(0,0)\\c&H000000&\\fad(500,0)\\p1}m 0 0 l 1080 0 1080 190 0 190 m 0 1730 l 1080 1730 1080 1920 0 1920{\\p0}`));
  // motion tambahan (tema konten)
  const TT = esc(String(st.motions.includes("question_card") ? (hook || topic || "") : (topic || hook || "")).toUpperCase().slice(0, 30));
  const lbl0 = (d) => (hookOn && sameHook(TT) ? hEnd : d);
  if (M.includes("sticker_tag") && TT) { const pw = Math.min(700, TT.length * 26 + 60); E.push(ev(8, lbl0(0.5), Math.min(dur, lbl0(0.5) + 5.5), "Shape", `{\\an7\\pos(70,230)\\frz6\\bord4\\3c${col(st.outline)}\\fscx0\\fscy0\\t(0,200,\\fscx100\\fscy100)\\fad(0,300)\\p1}m 0 0 l ${pw} 0 ${pw} 80 0 80{\\p0}`), ev(9, lbl0(0.5), Math.min(dur, lbl0(0.5) + 5.5), "Small", `{\\an7\\pos(100,248)\\frz6\\fs38\\bord0\\c${col(st.boxText || "#000000")}\\fscx0\\fscy0\\t(0,200,\\fscx100\\fscy100)\\fad(0,300)}${TT}`)); }
  if (M.includes("rec_timer")) { E.push(ev(8, 0, dur, "Shape", `{\\an7\\pos(860,72)\\c&H3030FF&\\t(0,500,\\alpha&HFF&)\\t(500,1000,\\alpha&H00&)\\p1}m 0 -12 b 7 -12 12 -7 12 0 b 12 7 7 12 0 12 b -7 12 -12 7 -12 0 b -12 -7 -7 -12 0 -12{\\p0}`)); for (let k = 0; k < Math.min(Math.ceil(dur), 600); k++) E.push(ev(8, k, Math.min(dur, k + 1), "Small", `{\\an7\\pos(884,52)\\fs34\\bord2}REC ${String(Math.floor(k / 60)).padStart(2, "0")}:${String(k % 60).padStart(2, "0")}`)); }
  if (M.includes("date_stamp")) { const d = new Date(); const ds = `${String(d.getDate()).padStart(2, "0")} ${["JAN", "FEB", "MAR", "APR", "MEI", "JUN", "JUL", "AGU", "SEP", "OKT", "NOV", "DES"][d.getMonth()]} ${d.getFullYear()}`; E.push(ev(8, 0, dur, "Small", `{\\an3\\pos(1010,1640)\\fs46\\c&H2E9BFF&\\3c&H000000&\\bord1\\shad0\\blur0.8}${ds}`)); }
  if (M.includes("viewfinder")) { const c = (x, y, dx, dy) => `m ${x} ${y} l ${x + dx * 90} ${y} ${x + dx * 90} ${y + dy * 8} ${x + dx * 8} ${y + dy * 8} ${x + dx * 8} ${y + dy * 90} ${x} ${y + dy * 90}`; E.push(ev(2, 0, dur, "Shape", `{\\an7\\pos(0,0)\\c&HFFFFFF&\\alpha&H30&\\p1}${c(60, 160, 1, 1)} ${c(1020, 160, -1, 1)} ${c(60, 1760, 1, -1)} ${c(1020, 1760, -1, -1)}{\\p0}`)); if (!M.includes("rec_timer")) E.push(ev(8, 0, dur, "Small", `{\\an7\\pos(110,190)\\fs32\\bord1\\c&H3030FF&}●{\\c&HFFFFFF&} REC`)); }
  if (M.includes("before_after")) { const h = dur / 2; const tag = (s0, e0, t, c) => [ev(8, s0, e0, "Shape", `{\\an7\\pos(60,220)\\c${c}\\fad(150,150)\\p1}m 0 0 l 300 0 300 76 0 76{\\p0}`), ev(9, s0, e0, "Small", `{\\an5\\pos(210,258)\\fs42\\bord0\\c&HFFFFFF&\\fad(150,150)}${t}`)]; E.push(...tag(0.2, h, (st.ba_labels || ["SEBELUM"])[0], "&H303030&"), ...tag(h, dur, (st.ba_labels || [0, "SESUDAH"])[1], col(st.accent))); }
  if (M.includes("speed_badge")) E.push(ev(8, 0.3, dur, "Shape", `{\\an7\\pos(900,200)\\c${col(st.accent)}\\fad(200,0)\\p1}m 0 0 l 120 0 120 70 0 70{\\p0}`), ev(9, 0.3, dur, "Small", `{\\an5\\pos(960,235)\\fs44\\bord0\\c${col(st.boxText || "#000000")}\\fad(200,0)}8x`));
  if (M.includes("film_strip")) { let d = ""; for (let yy = 20; yy < 1920; yy += 70) d += `m 8 ${yy} l 30 ${yy} 30 ${yy + 34} 8 ${yy + 34} m 1050 ${yy} l 1072 ${yy} 1072 ${yy + 34} 1050 ${yy + 34} `; E.push(ev(2, 0, dur, "Shape", `{\\an7\\pos(0,0)\\c&H000000&\\p1}m 0 0 l 40 0 40 1920 0 1920 m 1040 0 l 1080 0 1080 1920 1040 1920{\\p0}`), ev(3, 0, dur, "Shape", `{\\an7\\pos(0,0)\\c&HE0E0E0&\\alpha&H40&\\p1}${d}{\\p0}`)); }
  if (M.includes("vs_badge")) { const circ = ICONS.circle.replace(/(-?\d+) (-?\d+)/g, (_, a, b) => `${540 + a * 1.6} ${900 + b * 1.6}`); E.push(ev(8, 0.4, dur, "Shape", `{\\an7\\pos(0,0)\\c${col(st.accent)}\\bord6\\3c&HFFFFFF&\\fad(150,0)\\p1}${circ}{\\p0}`), ev(9, 0.4, dur, "Emph", `{\\an5\\pos(540,900)\\fs110\\bord4\\c&HFFFFFF&\\3c${col(st.outline)}\\fscx0\\fscy0\\t(0,220,\\fscx100\\fscy100)}VS`)); }
  if (M.includes("question_card") && TT) { E.push(ev(8, 0.3, Math.min(dur, 4.5), "Shape", `{\\an7\\pos(90,380)\\c&HFFFFFF&\\bord0\\shad6\\4a&H90&\\fscy0\\t(0,220,\\fscy100)\\fad(0,250)\\p1}m 0 0 l 900 0 900 220 0 220{\\p0}`), ev(9, 0.3, Math.min(dur, 4.5), "Shape", `{\\an7\\pos(120,410)\\c${col(st.accent)}\\fscy0\\t(0,220,\\fscy100)\\fad(0,250)\\p1}m 0 0 l 110 0 110 110 0 110{\\p0}`), ev(10, 0.3, Math.min(dur, 4.5), "Title", `{\\an5\\pos(175,466)\\fs80\\c&HFFFFFF&\\bord0\\fad(150,250)}Q`), ev(10, 0.35, Math.min(dur, 4.5), "Small", `{\\an4\\pos(260,490)\\fs40\\bord0\\c&H202020&\\q0\\fad(150,250)}${TT}`)); }
  if (M.includes("news_ticker") && TT) { const txt = `${TT}   •   ${esc(String(brand || "").toUpperCase())}   •   `.repeat(3); E.push(ev(2, lbl0(0), dur, "Shape", `{\\an7\\pos(0,1450)\\c${col(st.accent)}\\p1}m 0 0 l 1080 0 1080 70 0 70{\\p0}`), ev(3, lbl0(0), dur, "Small", `{\\an4\\move(1080,1485,${-txt.length * 22},1485)\\fs38\\bord0\\c${col(st.boxText || "#000000")}}${txt}`)); }
  if (M.includes("rating_stars")) EM.slice(0, 3).forEach((em) => { for (let k = 0; k < 5; k++) E.push(ev(6, em.s + k * 0.08, Math.min(em.e + 0.6, em.s + 2.2), "Shape", `{\\an5\\pos(${300 + k * 120},${(em.y3d ? 980 : center ? 1330 : 1130) - 190})\\c${col(st.accent)}\\bord3\\3c${col(st.outline)}\\fscx0\\fscy0\\t(0,160,\\fscx120\\fscy120)\\t(160,240,\\fscx100\\fscy100)\\p1}${ICONS.star}{\\p0}`)); });
  if (M.includes("soundwave")) { const N = 14, base = 1530; for (let k = 0; k < N; k++) { const x0 = 318 + k * 32, ph = (k * 137) % 400, lo = 25 + ((k * 53) % 30), hi = 70 + ((k * 31) % 25); let tr = ""; for (let t0 = ph; t0 < Math.min(dur * 1000, 60000); t0 += 420) tr += `\\t(${t0},${t0 + 210},\\clip(${x0},${base - hi},${x0 + 18},${base}))\\t(${t0 + 210},${t0 + 420},\\clip(${x0},${base - lo},${x0 + 18},${base}))`; E.push(ev(2, 0, Math.min(dur, 60), "Shape", `{\\an7\\pos(0,0)\\c${col(st.accent)}\\alpha&H30&\\clip(${x0},${base - lo},${x0 + 18},${base})${tr}\\p1}m ${x0} ${base - 100} l ${x0 + 18} ${base - 100} ${x0 + 18} ${base} ${x0} ${base}{\\p0}`)); } }
  return `[Script Info]\nScriptType: v4.00+\nPlayResX: 1080\nPlayResY: 1920\nWrapStyle: 0\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n${styles.join("\n")}\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n${E.join("\n")}\n`;
}
function wrapTitle(s, max) { const out = []; let c = ""; for (const w of s.split(/\s+/)) { if (c && (c + " " + w).length > max) { out.push(c); c = w; } else c = c ? c + " " + w : w; } if (c) out.push(c); return out; }

// filter video tambahan dari motion (grain/vignette)
export function extraVf(style) {
  const f = [];
  if (style.motions.includes("vignette")) f.push("vignette=PI/5");
  if (style.motions.includes("grain")) f.push("noise=alls=7:allf=t");
  if (style.motions.includes("chromatic")) f.push("rgbashift=rh=-3:bh=3");
  if (style.motions.includes("scanlines")) f.push("drawgrid=w=iw:h=4:t=1:c=black@0.16");
  if (style.motions.includes("sharpen")) f.push("unsharp=5:5:0.6");
  if (style.motions.includes("grid_overlay")) f.push("drawgrid=w=iw/6:h=iw/6:t=1:c=white@0.07");
  return f.join(",");
}

// katalog untuk dashboard
export const catalog = () => ({
  fonts: FONTS, presets: classicPresets(), themes: THEMES, theme_styles: THEME_STYLES,
  sub_styles: Object.fromEntries(Object.entries(SUB_STYLES).map(([k, v]) => [k, { label: v.label, desc: v.desc }])),
  kinetic: Object.fromEntries(Object.entries(KINETIC).map(([k, v]) => [k, { label: v.label, desc: v.desc }])),
  motions: MOTIONS, cameras: CAMERAS,
  grades: Object.fromEntries(Object.entries(GRADES).map(([k, v]) => [k, { label: v.label, desc: v.desc, sw: v.sw }])),
  icons: ICON_LIST,
});
