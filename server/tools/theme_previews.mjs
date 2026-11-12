// Buat contoh gambar galeri tema:
//  1) latar foto per sub tema (OpenAI image, sekali saja) → public/themes/bg/<sub>.jpg
//  2) render tiap gaya dengan mesin editing asli (grading + kamera + subtitle + kinetic + motion) → public/themes/st/<gaya>.jpg
// Pakai: node server/tools/theme_previews.mjs [bg|st|all] [filter]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { getSettings } from "../db.js";
import { THEMES, THEME_STYLES } from "../themes.js";
import * as S from "../styles.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const BG = path.join(ROOT, "public", "themes", "bg"), ST = path.join(ROOT, "public", "themes", "st"), TMP = path.join(ROOT, "data", "tmp_previews");
for (const d of [BG, ST, TMP]) fs.mkdirSync(d, { recursive: true });
const [mode = "all", filter = ""] = process.argv.slice(2);
const set = getSettings();
const run = (cmd, args, cwd) => new Promise((res, rej) => { const p = spawn(cmd, args, { cwd, windowsHide: true }); let e = ""; p.stderr.on("data", (d) => (e += d)); p.on("close", (c) => (c ? rej(new Error(e.slice(-600))) : res())); });
async function pool(items, n, fn) { let i = 0; const errs = []; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const it = items[i++]; try { await fn(it); } catch (e) { errs.push([it.id || it, e.message.slice(0, 200)]); } } })); return errs; }

const subs = THEMES.flatMap((t) => t.subs.map((s) => ({ ...s, theme: t }))).filter((s) => !filter || s.id.startsWith(filter));

if (mode === "bg" || mode === "all") {
  if (!set.openai_key) throw new Error("OpenAI API key belum diisi di Pengaturan");
  const todo = subs.filter((s) => !fs.existsSync(path.join(BG, s.id + ".jpg")));
  console.log(`latar: ${todo.length} gambar baru`);
  const errs = await pool(todo, 4, async (s) => {
    const prompt = `Vertical 9:16 frame from a social media video (TikTok/Reels). ${s.scene}. Photorealistic, natural colors, realistic smartphone/cinema camera look, subject centered in the middle third, leave space at top and bottom. Absolutely no text, no letters, no captions, no logos, no watermark.`;
    const r = await fetch("https://api.openai.com/v1/images/generations", { method: "POST", headers: { authorization: `Bearer ${set.openai_key}`, "content-type": "application/json" }, body: JSON.stringify({ model: "gpt-image-1-mini", prompt, size: "1024x1536", quality: "low", n: 1 }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.status);
    const png = path.join(TMP, s.id + ".png"); fs.writeFileSync(png, Buffer.from(j.data[0].b64_json, "base64"));
    await run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", png, "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920", "-q:v", "3", path.join(BG, s.id + ".jpg")]);
    fs.rmSync(png, { force: true }); process.stdout.write(".");
  });
  console.log("\nlatar selesai", errs.length ? errs : "");
}

if (mode === "st" || mode === "all") {
  const words = "gue pernah gagal total dan ternyata itu awal semuanya".split(" ").map((w, i) => ({ w, s: 0.2 + i * 0.32, e: 0.2 + i * 0.32 + 0.28 }));
  const items = Object.entries(THEME_STYLES).filter(([id]) => !filter || id.startsWith(filter)).map(([id, sp]) => ({ id, sp }));
  console.log(`render contoh: ${items.length} gaya`);
  const errs = await pool(items, 6, async ({ id, sp }) => {
    const bg = path.join(BG, sp.sub + ".jpg"); if (!fs.existsSync(bg)) throw new Error("latar belum ada");
    const st = S.resolveStyle({ style_preset: id }, {});
    const dur = 12;
    const hook = sp.sub_label.toUpperCase();
    const ass = S.buildFX({ words, dur, style: st, hook, emphasis: [{ s: 1.0, e: 3.0, kata: "gagal" }], brand: "jurnal ebi", topic: sp.sub_label, quiet: [0, 4] });
    const safe = id.replace(/[^a-z0-9_.-]/gi, "_");
    fs.writeFileSync(path.join(TMP, safe + ".ass"), ass);
    const grade = S.GRADES[st.grade]?.vf || "";
    const cam = S.cameraFilter(st.camera, dur, [1.0], [{ s: 0.2, e: 2 }, { s: 2, e: 4 }], [1.2, 2.6]);
    const vf = ["fps=30", grade, cam, S.extraVf(st), `subtitles=${safe}.ass:fontsdir='${S.fontsDirFilter()}'`, "scale=432:768:flags=lanczos"].filter(Boolean).join(",");
    fs.writeFileSync(path.join(TMP, safe + ".vf"), vf);
    // frame di detik 1.45: hook tampil, kata penekanan & motion aktif, subtitle berjalan
    await run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-loop", "1", "-t", "2", "-i", bg, "-/vf", safe + ".vf", "-ss", "1.45", "-frames:v", "1", "-q:v", "4", path.join(ST, safe + ".jpg")], TMP);
    fs.rmSync(path.join(TMP, safe + ".ass"), { force: true }); fs.rmSync(path.join(TMP, safe + ".vf"), { force: true });
    process.stdout.write(".");
  });
  console.log("\ncontoh selesai", errs.length ? errs : "");
}
