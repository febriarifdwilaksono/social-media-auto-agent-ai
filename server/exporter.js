// Auto-Sync: semua hasil ditulis ke folder ekspor per proyek.
// Arahkan folder ekspor ke folder Google Drive for Desktop (mis. G:\My Drive\SocialMediaAgent) → otomatis tersinkron ke Google kamu, tanpa batas upload buatan.
import fs from "node:fs";
import path from "node:path";
import { getSettings } from "./db.js";

const safe = (s) => String(s || "").replace(/[<>:"/\\|?*\x00-\x1f]/g, "").replace(/\s+/g, " ").trim().slice(0, 60) || "tanpa-judul";

export function projectDir(p) {
  const d = path.join(getSettings().export_dir, safe(p.slug));
  fs.mkdirSync(d, { recursive: true });
  return d;
}
// Satu folder per konten, dikunci oleh nomor konten. Kalau topik baru diketahui belakangan, folder di-rename.
export function runDir(p, r) {
  const pd = projectDir(p);
  const prefix = `${String(r.id).padStart(5, "0")}_`;
  const want = path.join(pd, prefix + safe(r.topic));
  const existing = fs.readdirSync(pd).find((n) => n.startsWith(prefix));
  if (existing && path.join(pd, existing) !== want) {
    try { fs.renameSync(path.join(pd, existing), want); } catch { return path.join(pd, existing); }
  }
  fs.mkdirSync(want, { recursive: true });
  return want;
}

const csv = (v) => `"${String(v ?? "").replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;

export function toMarkdown(stage, c) {
  if (!c || typeof c !== "object") return String(c ?? "");
  if (stage === "riset") {
    return `# Riset\n\n## Tren\n${(c.tren || []).map((t) => `- ${t}`).join("\n")}\n\n## Pesaing\n${(c.pesaing || []).map((t) => `- ${t}`).join("\n")}\n\n` +
      (c.ideas || []).map((i, n) => `## ${n === c.pilihan ? "★ " : ""}Ide ${n + 1}: ${i.judul}\n- Angle: ${i.angle}\n- Gap: ${i.gap}\n- Emosi: ${i.emosi}\n\n**Hook**\n` +
        (i.hooks || []).map((h) => `- (${h.skor}/10 · ${h.pemicu}) ${h.teks} — ${h.alasan}`).join("\n")).join("\n\n") +
      `\n\n**Pilihan:** Ide ${(c.pilihan ?? 0) + 1} — ${c.alasan_pilihan || ""}\n`;
  }
  if (stage === "naskah") {
    const g = c.guidebook || {};
    return `# ${c.judul}\n\n**Hook:** ${c.hook}\n\n_${c.jumlah_kata} kata · ±${c.perkiraan_durasi} dtk (batas ${c.batas_kata} kata)_\n\n## Naskah\n` +
      (c.baris || []).map((b) => `- **[${b.bagian}]** ${b.teks}\n  - _visual:_ ${b.visual || "-"}`).join("\n") +
      `\n\n**CTA:** ${c.cta || "-"}\n\n## Guidebook Editing\n` +
      Object.entries(g).map(([k, v]) => `- **${k}:** ${typeof v === "string" ? v : JSON.stringify(v)}`).join("\n") + "\n";
  }
  if (stage === "seo") {
    return `# Caption & Hashtag\n\nKata kunci: ${(c.kata_kunci || []).join(", ")}\n\n` +
      Object.entries(c.platform || {}).map(([pl, v]) => `## ${pl}\n${v.judul ? `**Judul:** ${v.judul}\n\n` : ""}${v.caption}\n\n${(v.hashtag || []).join(" ")}`).join("\n\n") +
      `\n\n## Pinned comment\n${c.pinned_comment || "-"}\n\nJam posting saran: ${c.jam_posting_saran || "-"}\n`;
  }
  return "```json\n" + JSON.stringify(c, null, 2) + "\n```\n";
}

export function exportStage(p, r, stage, version, content) {
  const d = runDir(p, r);
  fs.writeFileSync(path.join(d, `${stage}${version > 1 ? `_v${version}` : ""}.md`), toMarkdown(stage, content));
  if (stage === "riset") {
    // Papan Ide (CSV, bisa dibuka di Google Sheets / Excel)
    const f = path.join(projectDir(p), "PAPAN_IDE.csv");
    if (!fs.existsSync(f)) fs.writeFileSync(f, "\uFEFFtanggal,run,judul,angle,gap,hook_terbaik,skor,dipilih\n");
    const rows = (content.ideas || []).map((i, n) => [new Date().toISOString().slice(0, 16).replace("T", " "), r.id, i.judul, i.angle, i.gap, i.hooks?.[0]?.teks, i.hooks?.[0]?.skor, n === content.pilihan ? "YA" : ""].map(csv).join(","));
    fs.appendFileSync(f, rows.join("\n") + "\n");
  }
  if (stage === "naskah" && content.teleprompter) fs.writeFileSync(path.join(d, "TELEPROMPTER.txt"), content.teleprompter);
  return d;
}
