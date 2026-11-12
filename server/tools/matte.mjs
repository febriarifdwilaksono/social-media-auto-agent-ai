// Matte orang (MODNet) untuk rentang waktu di video dasar (timeline final), + ukur puncak kepala.
//   node matte.mjs <ffmpeg> <base.mkv> <ranges.json [{id,s,e}]> <outDir>
// Tulis <outDir>/mask_<id>.mp4 (abu-abu 540x960 30fps) dan <outDir>/matte.json {id:{headTop}} (koordinat 1080x1920)
import { AutoModel, AutoProcessor, RawImage } from "@huggingface/transformers";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const [, , ffmpeg, input, rangesPath, outDir] = process.argv;
const ranges = JSON.parse(fs.readFileSync(rangesPath, "utf8"));
const W = 540, H = 960, FR = W * H * 3;
const model = await AutoModel.from_pretrained("Xenova/modnet", { dtype: "fp32" });
const processor = await AutoProcessor.from_pretrained("Xenova/modnet");
const info = {};

function headTop(g) {
  // baris pertama yang alpha>128 di kolom tengah (40%-60%)
  for (let y = 0; y < H; y++) {
    let hit = 0;
    for (let x = Math.floor(W * 0.4); x < W * 0.6; x++) if (g[y * W + x] > 128) hit++;
    if (hit >= 4) return y * 2;
  }
  return 700;
}

for (const r of ranges) {
  const out = path.join(outDir, `mask_${r.id}.mp4`);
  const dec = spawn(ffmpeg, ["-v", "error", "-ss", String(r.s), "-t", String(r.e - r.s), "-i", input, "-vf", `scale=${W}:${H},fps=30,format=rgb24`, "-f", "rawvideo", "-"]);
  const enc = spawn(ffmpeg, ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "gray", "-s", `${W}x${H}`, "-r", "30", "-i", "-", "-c:v", "libx264", "-crf", "10", "-pix_fmt", "yuv420p", out]);
  let buf = Buffer.alloc(0), n = 0, tops = [];
  const queue = [];
  dec.stdout.on("data", (d) => { buf = Buffer.concat([buf, d]); while (buf.length >= FR) { queue.push(buf.subarray(0, FR)); buf = buf.subarray(FR); } });
  let closed = false; dec.on("close", () => (closed = true));
  while (!closed || queue.length) {
    if (!queue.length) { await new Promise((res) => setTimeout(res, 5)); continue; }
    const img = new RawImage(new Uint8ClampedArray(queue.shift()), W, H, 3);
    const { pixel_values } = await processor(img);
    const { output } = await model({ input: pixel_values });
    const mask = await RawImage.fromTensor(output[0].mul(255).to("uint8")).resize(W, H);
    const g = Buffer.from(mask.data.buffer, mask.data.byteOffset, W * H);
    if (n % 10 === 0) tops.push(headTop(g));
    if (!enc.stdin.write(g)) await new Promise((res) => enc.stdin.once("drain", res));
    n++;
  }
  enc.stdin.end();
  await new Promise((res) => enc.on("close", res));
  info[r.id] = { headTop: Math.min(...tops), frames: n };
  console.log(`${r.id}: ${n} frame, puncak kepala y=${info[r.id].headTop}`);
}
fs.writeFileSync(path.join(outDir, "matte.json"), JSON.stringify(info));
