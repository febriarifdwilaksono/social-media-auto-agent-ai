// Sinkron ke Google Sheets milik user lewat Google Apps Script Web App (tanpa OAuth / Google Cloud project).
// User menempel APPS_SCRIPT di Spreadsheet-nya → Deploy sebagai Web App → tempel URL-nya di Pengaturan.
import { getSettings, log } from "./db.js";

export const APPS_SCRIPT = `// Social Media Auto Agent Ai → Google Sheets
// Extensions > Apps Script > tempel semua kode ini > Deploy > New deployment > Web app
// Execute as: Me · Who has access: Anyone > Deploy > salin URL Web app ke Pengaturan Social Media Auto Agent Ai
function doPost(e) {
  var d = JSON.parse(e.postData.contents);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(d.sheet) || ss.insertSheet(d.sheet);
  if (sh.getLastRow() === 0 && d.header) sh.appendRow(d.header);
  (d.rows || []).forEach(function (row) {
    if (d.key) {
      var keys = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues() : [];
      for (var i = 0; i < keys.length; i++) {
        if (String(keys[i][0]) === String(row[0])) { sh.getRange(i + 2, 1, 1, row.length).setValues([row]); return; }
      }
    }
    sh.appendRow(row);
  });
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}`;

export async function pushSheet(payload, p) {
  // tiap proyek boleh punya Spreadsheet sendiri (data klien tidak tercampur); kosong = Spreadsheet umum
  let own = ""; try { own = JSON.parse(p?.config || "{}").sheets_webhook || ""; } catch {}
  const url = own || getSettings().sheets_webhook;
  if (!url) return false;
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "text/plain" }, body: JSON.stringify(payload), redirect: "follow", signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return true;
  } catch (e) { log(null, null, "warn", `Google Sheets gagal: ${e.message}`); return false; }
}

const now = () => new Date().toISOString().slice(0, 16).replace("T", " ");

export function syncIdeas(p, r, content) {
  return pushSheet({
    sheet: "Papan Ide",
    header: ["Tanggal", "Proyek", "Konten #", "Judul", "Angle", "Gap", "Hook terbaik", "Skor", "Dipilih"],
    rows: (content.ideas || []).map((i, n) => [now(), p.name, r.id, i.judul, i.angle, i.gap, i.hooks?.[0]?.teks || "", i.hooks?.[0]?.skor || "", n === content.pilihan ? "YA" : ""]),
  }, p);
}

export function syncRun(p, r, stage, approved, dir) {
  const n = approved.naskah || {}, s = approved.seo || {}, e = approved.editing || {};
  const tt = s.platform?.tiktok || Object.values(s.platform || {})[0] || {};
  return pushSheet({
    sheet: "Konten", key: true,
    header: ["Kode", "Proyek", "Topik", "Tahap terakhir", "Diperbarui", "Hook", "Jumlah kata", "Durasi video (dtk)", "Caption", "Hashtag", "Folder"],
    rows: [[`${p.slug}#${r.id}`, p.name, r.topic, stage, now(), n.hook || "", n.jumlah_kata || "", e.durasi_akhir || "", tt.caption || "", (tt.hashtag || []).join(" "), dir]],
  }, p);
}
