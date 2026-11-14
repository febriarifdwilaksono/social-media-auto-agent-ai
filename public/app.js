// Dashboard Social Media Auto Agent Ai — vanilla JS, tanpa build.
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const api = async (url, opt = {}) => {
  let r;
  try { r = await fetch(url, { method: opt.method || "GET", headers: { "content-type": "application/json" }, body: opt.body ? JSON.stringify(opt.body) : undefined }); }
  catch { throw new Error("Server Social Media Auto Agent Ai tidak tersambung — tunggu beberapa detik, atau klik dua kali start.bat kalau jendela hitamnya tertutup"); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || r.statusText);
  return j;
};
const post = (u, b) => api(u, { method: "POST", body: b || {} });
function toast(msg, err) { const t = $("#toast"); t.textContent = msg; t.className = "toast" + (err ? " err" : ""); clearTimeout(t._t); t._t = setTimeout(() => t.classList.add("hidden"), 4200); }
const guard = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message, true); } };

let META = null;
const STATUS = { queued: "Antre", working: "Dikerjakan AI", waiting: "Perlu kamu", done: "Selesai", failed: "Gagal", stopped: "Dihentikan" };
const MODES = [["auto", "Full AI"], ["hybrid", "AI + cek kamu"], ["manual", "Manual"]];
// resep cepat: tahap mana yang dipakai
const RECIPES = [
  ["semua", "Semua tahap", ["riset", "naskah", "take", "editing", "seo", "upload"]],
  ["hook", "Riset & hook saja", ["riset"]],
  ["ide_naskah", "Riset + naskah", ["riset", "naskah"]],
  ["naskah", "Naskah saja (dari topik)", ["naskah"]],
  ["naskah_edit", "Naskah + editing", ["naskah", "take", "editing"]],
  ["edit", "Editing saja (video sudah ada)", ["take", "editing"]],
  ["edit_caption", "Editing + caption", ["take", "editing", "seo"]],
  ["edit_upload", "Editing + caption + upload", ["take", "editing", "seo", "upload"]],
  ["caption", "Caption & hashtag saja", ["seo"]],
];
const stepsOn = (cfgOn = {}, over = {}) => { const on = Object.fromEntries(META.stages.map((s) => [s.id, (over[s.id] ?? cfgOn[s.id]) !== false])); if (on.editing) on.take = true; return on; };
const ENGINE_STAGES = [["riset", "Riset & Hook"], ["naskah", "Naskah"], ["guidebook", "Guidebook editing video"], ["editing", "Editing (pilih gaya, grafis, revisi)"], ["seo", "Caption & Hashtag"], ["komentar", "Balas Komentar"], ["analis", "Analis & laporan"]];
const engineSelect = (attr, key, cur, label0 = "Ikut proyek") => `<select ${attr}="${key}">${[["project", label0], ["local", "Lokal (laptop)"], ["openai", "OpenAI (ChatGPT)"], ["anthropic", "Claude (Cloud AI)"]].map(([v, l]) => `<option value="${v}" ${(cur || "project") === v ? "selected" : ""}>${l}</option>`).join("")}</select>`;
const ENGINES = [["local", "Lokal (laptop)"], ["openai", "OpenAI (ChatGPT)"], ["anthropic", "Claude (Cloud AI)"]];
const normEngine = (v, s) => (v === "cloud" ? (s?.cloud_provider === "openai" ? "openai" : "anthropic") : v);
const DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const stageName = (id) => META.stages.find((s) => s.id === id)?.name || id;
const statusPill = (s) => `<span class="status s-${s}">${STATUS[s] || s}</span>`;

// ---------- header & sidebar ----------
async function refreshStatus() {
  try {
    const s = await api("/api/status");
    const l = $("#engineLabel");
    l.textContent = { running: "Mesin: Jalan", paused: "Mesin: Dijeda", stopped: "Mesin: Berhenti" }[s.engine];
    l.className = `pill st-${s.engine}`;
    document.querySelectorAll("[data-engine]").forEach((b) => b.classList.toggle("active", b.dataset.engine === s.engine));
    const c = s.counts;
    $("#counts").innerHTML = `<span>Proyek <b>${s.projects}</b></span><span>Antre <b>${(c.queued || 0) + (c.working || 0)}</b></span><span>Perlu dicek <b>${(c.waiting || 0) + (c.failed || 0)}</b></span><span>Selesai <b>${c.done || 0}</b></span>`;
    $("#inboxBadge").textContent = (c.waiting || 0) + (c.failed || 0) || "";
    let w = $("#stuckWarn");
    if (!w) { w = document.createElement("div"); w.id = "stuckWarn"; w.style.cssText = "background:var(--amber);color:#000;padding:8px 14px;border-radius:10px;margin:8px 0;font-size:13px"; $("#counts").after(w); }
    const msgs = [];
    if (s.engine !== "running" && (c.queued || 0)) msgs.push(`Ada ${c.queued} konten antre, tapi mesin ${s.engine === "paused" ? "dijeda" : "berhenti"}. Klik ▶ Mulai.`);
    for (const p of s.stuck || []) msgs.push(`${p.n} konten di proyek "${esc(p.name)}" tidak jalan karena proyeknya dijeda. <a href="#" data-unpause="${p.id}" style="color:#000;font-weight:700">Aktifkan proyek</a>`);
    w.innerHTML = msgs.join("<br>"); w.style.display = msgs.length ? "" : "none";
    w.querySelectorAll("[data-unpause]").forEach((x) => x.onclick = guard(async (e) => { e.preventDefault(); await api(`/api/projects/${x.dataset.unpause}`, { method: "PUT", body: { status: "active" } }); toast("Proyek diaktifkan — antrean mulai dikerjakan"); refreshStatus(); loadProjects(); }));
  } catch {}
}
document.querySelectorAll("[data-engine]").forEach((b) => b.onclick = guard(async () => {
  if (b.dataset.engine === "stopped" && !confirm("Stop akan mengosongkan antrean (konten yang belum dikerjakan jadi 'Dihentikan'). Lanjut?")) return;
  await post("/api/engine", { state: b.dataset.engine }); refreshStatus();
  toast({ running: "Mesin jalan — antrean mulai dikerjakan", paused: "Mesin dijeda", stopped: "Mesin dihentikan" }[b.dataset.engine]);
}));

let currentProject = null;
async function loadProjects() {
  const list = await api("/api/projects?q=" + encodeURIComponent($("#search").value));
  $("#projectList").innerHTML = list.length ? list.map((p) => `
    <div class="pitem ${p.id === currentProject ? "on" : ""}" data-id="${p.id}">
      <div class="n"><span>${esc(p.name)}</span>${p.waiting ? `<span class="badge">${p.waiting}</span>` : ""}</div>
      <div class="s">${esc(p.niche || "—")} · ${p.accounts} akun${p.status !== "active" ? " · dijeda" : ""}${p.active ? ` · ${p.active} antre` : ""}</div>
    </div>`).join("") : `<div class="muted small">Belum ada proyek.</div>`;
  document.querySelectorAll(".pitem").forEach((el) => el.onclick = () => (location.hash = `#/p/${el.dataset.id}`));
}
$("#search").oninput = () => loadProjects();
$("#newProject").onclick = () => newProjectModal();

// ---------- modal ----------
function openModal(html) { $("#modalBox").innerHTML = html; $("#modal").classList.remove("hidden"); }
function closeModal() { $("#modal").classList.add("hidden"); $("#modalBox").innerHTML = ""; }
$("#modal").onclick = (e) => { if (e.target.id === "modal") closeModal(); };

function newProjectModal() {
  openModal(`<h1>Proyek baru</h1><p class="muted">Satu proyek = satu brand/akun dengan niche & gaya sendiri. Bisa dibuat sampai ribuan.</p>
    <div class="field"><label>Nama proyek</label><input id="np_name" placeholder="mis. Jurnal Ebi"></div>
    <div class="field"><label>Niche</label><input id="np_niche" placeholder="mis. curhat kehidupan anak muda, keuangan pribadi, resep"></div>
    <div class="field"><label>Target penonton</label><input id="np_aud" placeholder="mis. 20-30 tahun, baru kerja, sering overthinking"></div>
    <div class="field"><label>Persona / gaya bicara</label><textarea id="np_persona" placeholder="mis. Ebi, ngomong pakai gue-lo, tenang, jujur, hangat, tidak menggurui"></textarea></div>
    <div class="row"><span class="spacer"></span><button class="btn" id="np_cancel">Batal</button><button class="btn go" id="np_ok">Buat proyek</button></div>`);
  $("#np_cancel").onclick = closeModal;
  $("#np_ok").onclick = guard(async () => {
    const r = await post("/api/projects", { name: $("#np_name").value, niche: $("#np_niche").value, audience: $("#np_aud").value, persona: $("#np_persona").value });
    closeModal(); await loadProjects(); location.hash = `#/p/${r.id}/sumber`; toast("Proyek dibuat — mulai dengan upload DNA Brand");
  });
}

// ---------- router ----------
async function route() {
  const h = location.hash || "#/inbox";
  document.querySelectorAll("[data-nav]").forEach((a) => a.classList.toggle("on", h.startsWith("#/" + a.dataset.nav)));
  const m = h.match(/^#\/p\/(\d+)(?:\/(\w+))?/);
  currentProject = m ? Number(m[1]) : null;
  loadProjects();
  try {
    if (m) await viewProject(Number(m[1]), m[2] || "konten");
    else if (h.startsWith("#/settings")) await viewSettings();
    else if (h.startsWith("#/activity")) await viewActivity();
    else if (h.startsWith("#/guide")) viewGuide();
    else await viewInbox();
  } catch (e) { $("#main").innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}
window.addEventListener("hashchange", route);

// ---------- Perlu dicek (inbox lintas proyek) ----------
async function viewInbox() {
  const rows = await api("/api/runs/waiting");
  $("#main").innerHTML = `<h1>Perlu dicek</h1><p class="muted">Semua konten dari semua proyek yang sedang menunggu keputusan kamu.</p>
    ${rows.length ? `<div class="card"><table><tr><th>Proyek</th><th>Konten</th><th>Tahap</th><th>Status</th><th>Catatan</th></tr>
    ${rows.map((r) => `<tr class="click" data-run="${r.id}"><td>${esc(r.project_name)}</td><td>${esc(r.topic || "#" + r.id)}</td><td>${stageName(r.stage)}</td><td>${statusPill(r.status)}</td><td class="small muted">${esc(r.note)}</td></tr>`).join("")}
    </table></div>` : `<div class="card empty">Tidak ada yang perlu dicek. ${META && !document.querySelector(".pitem") ? `Mulai dengan <a href="#" id="np2">membuat proyek pertama</a>.` : ""}</div>`}`;
  bindRunRows();
  $("#np2") && ($("#np2").onclick = (e) => { e.preventDefault(); newProjectModal(); });
}
function bindRunRows() { document.querySelectorAll("[data-run]").forEach((tr) => tr.onclick = () => openRun(Number(tr.dataset.run))); }

// ---------- Proyek ----------
async function viewProject(id, tab) {
  const p = await api(`/api/projects/${id}`);
  const tabs = [["konten", "Konten"], ["sumber", "DNA Brand & Sumber"], ["memori", "Memori"], ["identitas", "Identitas & Instruksi"], ["otomasi", "Mode & Toggle"], ["jadwal", "Jadwal Produksi"], ["tayang", "Jadwal Tayang"], ["komentar", "Komentar"], ["analis", "Analis"], ["akun", "Akun Sosmed"]];
  $("#main").innerHTML = `
    <div class="row"><div><h1 class="pname">${esc(p.name)} <button class="iconbtn" id="pRename" title="Ganti nama proyek">✎</button></h1><div class="muted">${esc(p.niche || "Niche belum diisi")}</div></div><span class="spacer"></span>
      <button class="btn" id="pFolder">Buka folder hasil</button>
      <button class="btn" id="pToggle">${p.status === "active" ? "Jeda proyek ini" : "Aktifkan proyek"}</button>
      <button class="btn go" id="pNew">+ Buat konten</button></div>
    ${p.status !== "active" ? `<div class="note">Proyek ini sedang dijeda — kontennya tidak akan dikerjakan sampai diaktifkan lagi.</div>` : ""}
    <div class="tabs">${tabs.map(([k, n]) => `<button class="${k === tab ? "on" : ""}" data-tab="${k}">${n}</button>`).join("")}</div>
    <div id="tabBody"></div>`;
  document.querySelectorAll("[data-tab]").forEach((b) => b.onclick = () => (location.hash = `#/p/${id}/${b.dataset.tab}`));
  $("#pFolder").onclick = guard(() => post("/api/open-folder", { project_id: id }));
  $("#pRename").onclick = guard(async () => {
    const nm = prompt("Nama baru untuk proyek ini:", p.name);
    if (!nm || !nm.trim() || nm.trim() === p.name) return;
    await api(`/api/projects/${id}`, { method: "PUT", body: { name: nm.trim() } });
    toast("Nama proyek diganti"); await loadProjects(); route();
  });
  $("#pToggle").onclick = guard(async () => { await api(`/api/projects/${id}`, { method: "PUT", body: { status: p.status === "active" ? "paused" : "active" } }); route(); });
  $("#pNew").onclick = () => newRunModal(p);
  const body = $("#tabBody");
  if (tab === "konten") return tabKonten(p, body);
  if (tab === "otomasi") return tabOtomasi(p, body);
  if (tab === "identitas") return tabIdentitas(p, body);
  if (tab === "jadwal") return tabJadwal(p, body);
  if (tab === "akun") return tabAkun(p, body);
  if (tab === "tayang") return tabTayang(p, body);
  if (tab === "komentar") return tabKomentar(p, body);
  if (tab === "sumber") return tabSumber(p, body);
  if (tab === "memori") return tabMemori(p, body);
  if (tab === "analis") return tabAnalis(p, body);
}

function newRunModal(p) {
  openModal(`<h1>Buat konten — ${esc(p.name)}</h1>
    <div class="field"><label>Topik (opsional, satu per baris)</label><div class="hint">Kosongkan kalau mau Agen Riset yang cari topik sendiri sesuai niche.</div><textarea id="nr_topics" placeholder="mis. kenapa kita takut mulai lagi setelah gagal"></textarea></div>
    <div class="field"><label>Jumlah konten (kalau topik kosong)</label><input id="nr_count" type="number" min="1" max="50" value="1"></div>
    <div class="field"><label>Tahap untuk konten ini</label><div class="hint">Default ikut proyek. Klik resep atau centang sendiri.</div>
      <div class="recipes">${RECIPES.map(([k, l, ids]) => `<button class="btn small" data-nrrecipe="${ids.join(",")}">${l}</button>`).join("")}</div>
      <div class="steppick">${(() => { const on = stepsOn(p.config.stages_on); return META.stages.map((s) => `<label class="mchip ${on[s.id] ? "on" : ""}"><input type="checkbox" data-nrstep="${s.id}" ${on[s.id] ? "checked" : ""}><b>${s.name}</b><span>${s.agent}</span></label>`).join(""); })()}</div></div>
    <div class="field"><label>Video untuk konten ini</label><select id="nr_take"><option value="">Ikut pengaturan proyek (${(p.config.take || "manual") === "manual" ? "rekam sendiri" : "Video AI"})</option><option value="manual">Rekam sendiri</option><option value="ai_video">Video AI dari naskah</option></select></div>
    <details class="engdetails"><summary>Atur mesin AI untuk konten ini (opsional)</summary>
      <div class="hint" style="margin:6px 0">Hanya untuk konten yang dibuat sekarang. "Ikut pengaturan proyek" = pakai tabel Mesin AI per tahap di Mode & Toggle.</div>
      <div class="engtable">${ENGINE_STAGES.filter(([k]) => !["komentar", "analis"].includes(k)).map(([k, l]) => `<div class="engrow"><span>${l}</span>${engineSelect("data-nreng", k, "project", "Ikut pengaturan proyek")}</div>`).join("")}</div>
    </details>
    <div class="row"><span class="spacer"></span><button class="btn" id="nr_c">Batal</button><button class="btn go" id="nr_ok">Masukkan ke antrean</button></div>`);
  $("#nr_c").onclick = closeModal;
  const syncPick = () => document.querySelectorAll("[data-nrstep]").forEach((x) => { if (x.dataset.nrstep === "take" && document.querySelector('[data-nrstep="editing"]').checked) x.checked = true; x.closest(".mchip").classList.toggle("on", x.checked); });
  document.querySelectorAll("[data-nrstep]").forEach((x) => (x.onchange = syncPick));
  document.querySelectorAll("[data-nrrecipe]").forEach((b) => (b.onclick = () => { const ids = b.dataset.nrrecipe.split(","); document.querySelectorAll("[data-nrstep]").forEach((x) => (x.checked = ids.includes(x.dataset.nrstep))); syncPick(); }));
  $("#nr_ok").onclick = guard(async () => {
    const engines = Object.fromEntries([...document.querySelectorAll("[data-nreng]")].filter((s) => s.value !== "project").map((s) => [s.dataset.nreng, s.value]));
    const steps = Object.fromEntries([...document.querySelectorAll("[data-nrstep]")].map((x) => [x.dataset.nrstep, x.checked]));
    if ($("#nr_take").value) engines.take_mode = $("#nr_take").value;
    if ((engines.take_mode || p.config.take) === "ai_video" && steps.take && !steps.naskah) return toast("Video AI dibuat dari naskah — nyalakan tahap Naskah juga", true);
    if (!Object.values(steps).some(Boolean)) return toast("Pilih minimal satu tahap", true);
    if (!steps.riset && !$("#nr_topics").value.trim() && (steps.naskah || steps.seo)) return toast("Tanpa Riset, isi topiknya dulu supaya Naskah/Caption tahu bahas apa", true);
    const r = await post(`/api/projects/${p.id}/runs`, { topics: $("#nr_topics").value, count: $("#nr_count").value, engines, steps });
    closeModal(); route();
    const st = (await api("/api/status")).engine;
    toast(`${r.ids.length} konten masuk antrean.` + (st !== "running" ? " Tekan ▶ Mulai di atas supaya dikerjakan." : ""));
  });
}

async function tabKonten(p, el) {
  const runs = await api(`/api/projects/${p.id}/runs`);
  el.innerHTML = runs.length ? `<div class="card"><table><tr><th>#</th><th>Konten</th><th>Tahap</th><th>Status</th><th>Catatan</th><th>Dibuat</th></tr>
    ${runs.map((r) => `<tr class="click" data-run="${r.id}"><td>${r.id}</td><td>${esc(r.topic || "(topik dicari AI)")}</td><td>${stageName(r.stage)}</td><td>${statusPill(r.status)}</td><td class="small muted">${esc(r.note)}</td><td class="small muted">${r.created_at.slice(5, 16)}${r.trigger === "jadwal" ? " · jadwal" : ""}</td></tr>`).join("")}</table></div>`
    : `<div class="card empty">Belum ada konten. Klik <b>+ Buat konten</b>.</div>`;
  bindRunRows();
}

const seg = (name, val, opts) => `<div class="seg" data-seg="${name}">${opts.map(([v, l]) => `<button data-v="${v}" class="${v === val ? "on" : ""}">${l}</button>`).join("")}</div>`;
function bindSegs(el, onChange) {
  el.querySelectorAll("[data-seg]").forEach((s) => s.querySelectorAll("button").forEach((b) => b.onclick = () => {
    s.querySelectorAll("button").forEach((x) => x.classList.remove("on")); b.classList.add("on"); onChange(s.dataset.seg, b.dataset.v);
  }));
}

// ---------- Studio Gaya Editing (galeri preset + kustom) ----------
let STY = null;
async function loadStyles() {
  if (STY) return STY;
  STY = await api("/api/styles");
  if (!document.querySelector("#gfonts")) {
    const l = document.createElement("link"); l.id = "gfonts"; l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?" + STY.fonts.map((f) => "family=" + f.css).join("&") + "&display=swap";
    document.head.appendChild(l);
  }
  return STY;
}
const fam = (id) => { const f = STY.fonts.find((x) => x.id === id) || STY.fonts[0]; const n = f.css.split(":")[0].replace(/\+/g, " "); const it = /ital/.test(f.css) ? "italic" : "normal"; const w = (f.css.match(/ital,wght@\d,(\d+)/) || f.css.match(/wght@(\d+)/) || f.css.match(/,(\d+)$/) || [0, /Black/.test(f.name) ? 900 : /ExtraBold/.test(f.name) ? 800 : /SemiBold/.test(f.name) ? 600 : 400])[1]; return `font-family:'${n}';font-style:${it};font-weight:${w}`; };
function stylePreview(s, opts = {}) {
  const g = STY.grades[s.grade] || STY.grades.none;
  const words = (opts.text || "gue pernah gagal total").split(" ");
  const sub = words.map((w, i) => `<span class="pw${i === 1 ? " on" : ""}" style="--d:${i * 0.35}s">${esc(s.sub_case === "kapital" || ["hype", "twotone", "retro", "shake", "outline_only", "pop"].includes(s.sub_style) ? w.toUpperCase() : w)}</span>`).join(" ");
  return `<div class="pv pv-${s.sub_style}" style="--acc:${s.accent};--txt:${s.text};--out:${s.outline};background:linear-gradient(160deg,${g.sw[0]},${g.sw[1]})">
    ${s.motions.includes("progress") ? `<div class="pv-prog"></div>` : ""}${s.motions.includes("frame") ? `<div class="pv-frame"></div>` : ""}${s.motions.includes("letterbox") ? `<div class="pv-lb"></div>` : ""}
    <div class="pv-title k-${s.kinetic}" style="${fam(s.font_title)}">${esc(opts.title || "JUDUL HOOK")}</div>
    <div class="pv-person"></div>
    <div class="pv-sub ${s.sub_pos === "tengah" ? "mid" : ""}" style="${fam(s.font_sub)}">${sub}</div>
  </div>`;
}

// ---------- Galeri TEMA → SUB TEMA → GAYA (contoh gambar dirender mesin asli) ----------
const presetSpec = (id) => { if (!id || id === "auto") return null; if (String(id).startsWith("sub:")) { const sid = String(id).slice(4); for (const t of STY.themes) { const sb = t.subs.find((x) => x.id === sid); if (sb) return STY.theme_styles[`${sb.id}.${sb.styles[0]}`]; } return null; } return STY.theme_styles[id] || STY.presets[id] || null; };
const presetName = (id) => { if (!id || id === "auto") return "Otomatis (AI)"; if (String(id).startsWith("sub:")) { const sid = String(id).slice(4); for (const t of STY.themes) { const sb = t.subs.find((x) => x.id === sid); if (sb) return `${t.label} › ${sb.label} › AI pilih`; } } const s = STY.theme_styles[id]; return s ? `${s.theme_label} › ${s.sub_label} › ${s.label}` : (STY.presets[id]?.label || id); };
const thumb = (id) => `/themes/st/${id}.jpg`;
const lbl = (o, k) => o[k]?.label || k;
function styleChips(s) {
  const f = (id) => (STY.fonts.find((x) => x.id === id) || {}).label || id;
  return `<div class="tchips"><span title="Font judul / subtitle">Aa ${esc(f(s.font_title))}${s.font_sub !== s.font_title ? " + " + esc(f(s.font_sub)) : ""}</span><span title="Subtitle">${esc(lbl(STY.sub_styles, s.sub_style))}</span><span title="Kinetic typography">${esc(lbl(STY.kinetic, s.kinetic))}</span><span title="Kamera / 3D">${esc(lbl(STY.cameras, s.camera))}</span><span title="Grading">${esc(lbl(STY.grades, s.grade))}</span>${s.motions.map((m) => `<span class="mo" title="Motion graphic">${esc(lbl(STY.motions, m))}</span>`).join("")}</div>`;
}
function themeGallery(preset) {
  const q = (renderStudio.q || "").toLowerCase().trim();
  const cur = presetSpec(preset);
  const openT = renderStudio.theme, openS = renderStudio.sub;
  const match = (t, sb) => !q || [t.label, t.desc, sb.label, sb.desc, ...sb.styles.map((a) => STY.theme_styles[`${sb.id}.${a}`].label)].join(" ").toLowerCase().includes(q);
  const themes = STY.themes.filter((t) => t.subs.some((sb) => match(t, sb)));
  const total = Object.keys(STY.theme_styles).length;
  const head = `<div class="tg-head">
      <div class="tg-now">${cur && preset !== "auto" ? `<img src="${thumb(String(preset).startsWith("sub:") ? `${cur.sub}.${cur.arch}` : preset)}" onerror="this.style.display='none'">` : `<div class="tg-ai">AI</div>`}
        <div><div class="small muted">Gaya aktif proyek ini</div><b>${esc(presetName(preset))}</b>${cur ? `<div class="small muted">${esc(cur.desc || "")}</div>` : `<div class="small muted">AI membaca naskah lalu memilih tema, sub tema & gaya paling cocok tiap video</div>`}</div></div>
      <div class="tg-tools"><input id="tgQ" placeholder="Cari tema / sub tema / gaya…" value="${esc(renderStudio.q || "")}"><button class="btn small ${preset === "auto" ? "go" : ""}" data-preset="auto">${preset === "auto" ? "✓ " : ""}Otomatis (AI)</button></div>
    </div>
    <div class="small muted" style="margin:6px 2px 12px">${STY.themes.length} tema · ${STY.themes.reduce((a, t) => a + t.subs.length, 0)} sub tema · ${total} gaya editing — tiap contoh gambar dirender mesin editing asli (font, subtitle, kinetic, motion, kamera, grading).</div>`;
  const cards = themes.map((t, i) => {
    const first = `${t.subs[0].id}.${t.subs[0].styles[0]}`;
    const isOpen = openT === t.id || (q && themes.length <= 3);
    const hasSel = cur && cur.theme === t.id;
    return `<div class="tcard ${isOpen ? "open" : ""} ${hasSel ? "sel" : ""}" data-theme="${t.id}" style="--tc:${t.color}">
      <div class="tcov"><img loading="lazy" src="/themes/bg/${t.subs[0].id}.jpg" onerror="this.style.opacity=0"><div class="tnum">${String(STY.themes.indexOf(t) + 1).padStart(2, "0")}</div></div>
      <div class="tmeta"><b>${esc(t.label)}</b><span>${esc(t.desc)}</span><em>${t.subs.length} sub · ${t.subs.reduce((a, s) => a + s.styles.length, 0)} gaya</em></div>
      <div class="tcaret">${isOpen ? "▴" : "▾"}</div></div>`;
  });
  const t = STY.themes.find((x) => x.id === openT) || (q && themes.length <= 3 ? themes[0] : null);
  const panel = !t ? "" : `<div class="tpanel" style="--tc:${t.color}">
      <div class="tpanel-h"><div><div class="small muted">Tema</div><h2>${esc(t.label)}</h2><div class="muted small">${esc(t.desc)} — pilih sub tema, lalu pilih gaya editingnya.</div></div><button class="btn small" data-theme-close>Tutup</button></div>
      ${t.subs.filter((sb) => match(t, sb)).map((sb) => {
        const isOpen = openS === sb.id || (q && match(t, sb) && !openS);
        const subSel = preset === `sub:${sb.id}`;
        return `<div class="sacc ${isOpen ? "open" : ""}">
          <div class="sacc-h" data-sub-open="${sb.id}">
            <div class="sacc-strip">${sb.styles.slice(0, 4).map((a) => `<img loading="lazy" src="${thumb(`${sb.id}.${a}`)}">`).join("")}</div>
            <div class="sacc-t"><b>${esc(sb.label)}</b><span>${esc(sb.desc)} · ${sb.styles.length} gaya</span></div>
            ${cur && cur.sub === sb.id ? `<span class="status s-done">dipakai</span>` : ""}
            <div class="sacc-c">${isOpen ? "▴" : "▾"}</div>
          </div>
          ${isOpen ? `<div class="sacc-b">
            <div class="sgrid">
              <div class="scard sai ${subSel ? "sel" : ""}" data-preset="sub:${sb.id}"><div class="sai-in"><div class="tg-ai">AI</div><b>AI pilih di sub ini</b><span>AI memilih gaya terbaik di "${esc(sb.label)}" sesuai isi tiap video</span></div></div>
              ${sb.styles.map((a, k) => { const id = `${sb.id}.${a}`, s = STY.theme_styles[id]; return `<div class="scard ${preset === id ? "sel" : ""}" data-preset="${id}">
                <div class="simg"><img loading="lazy" src="${thumb(id)}" onerror="this.parentNode.classList.add('noimg')">${k === 0 ? `<div class="srec">Rekomendasi</div>` : ""}${preset === id ? `<div class="sok">✓ Dipakai</div>` : ""}</div>
                <div class="smeta"><b>${esc(s.label)}</b><span>${esc(s.desc)}</span>${styleChips(s)}</div></div>`; }).join("")}
            </div></div>` : ""}
        </div>`;
      }).join("")}
    </div>`;
  const classic = `<details class="classic"><summary>Preset klasik (${Object.keys(STY.presets).length})</summary><div class="pgrid">${Object.entries(STY.presets).map(([k, v]) => `<div class="pcard ${preset === k ? "sel" : ""}" data-preset="${k}">${stylePreview({ ...v, sub_pos: "bawah", sub_case: "asli" }, { title: v.label.toUpperCase().slice(0, 18) })}<div class="pmeta"><b>${esc(v.label)}</b><span>${esc(v.desc)}</span></div></div>`).join("")}</div></details>`;
  // panel sub tema = item grid selebar penuh tepat setelah kartu tema yang dibuka (grid dense mengisi celah)
  const at = t ? themes.indexOf(t) : -1;
  if (at >= 0) cards.splice(at + 1, 0, panel);
  return head + `<div class="tgrid">${cards.join("")}</div>` + classic;
}

async function renderStudio(p, host) {
  await loadStyles();
  const c = p.config, cus = { ...(c.style_custom || {}) };
  let preset = c.style_preset || "auto";
  const merged = () => { const b = presetSpec(preset) || STY.presets.curhat_moody; const o = { ...b, ...Object.fromEntries(Object.entries(cus).filter(([, v]) => v !== "" && v != null)) }; o.motions = cus.motions || b.motions; o.sub_pos = cus.sub_pos || "bawah"; o.sub_case = cus.sub_case || "asli"; return o; };
  const save = async (toastMsg = "Gaya tersimpan") => { await api(`/api/projects/${p.id}`, { method: "PUT", body: { config: { style_preset: preset, style_custom: cus } } }); c.style_preset = preset; c.style_custom = { ...cus }; toast(toastMsg); };
  const opt = (obj, cur, withPreset = true) => (withPreset ? `<option value="">— ikut preset —</option>` : "") + Object.entries(obj).map(([k, v]) => `<option value="${k}" ${cur === k ? "selected" : ""}>${esc(v.label)}</option>`).join("");
  const draw = () => {
    const m = merged();
    host.innerHTML = `<div class="card studio"><div class="row" style="justify-content:space-between;align-items:flex-end"><div><h2 style="margin:0">Studio gaya editing</h2>
        <div class="muted small">${Object.keys(STY.presets).length} preset jenis konten · ${STY.fonts.length} font · ${Object.keys(STY.sub_styles).length} gaya subtitle · ${Object.keys(STY.kinetic).length} kinetic typography · ${Object.keys(STY.motions).length} motion graphic · ${STY.icons.length} ilustrasi ikon · ${Object.keys(STY.cameras).length} gerak kamera/3D · ${Object.keys(STY.grades).length} grading</div></div>
        <div class="seg-mini">${["galeri", "kustom"].map((k) => `<button class="${(renderStudio.tab || "galeri") === k ? "on" : ""}" data-stab="${k}">${k === "galeri" ? "Galeri tema" : "Kustom detail"}</button>`).join("")}</div></div>
      <div class="srcsw"><div><b>Sumber motion editing</b><div class="muted small">${c.edit_source === "guidebook" ? "Editing mengikuti GUIDEBOOK yang ditulis Agen Naskah untuk tiap video (font, warna, subtitle, grading, motion). Kalau guidebook kosong, pakai Studio di bawah." : "Editing memakai preset / kustom di Studio di bawah ini."}</div></div>
        <div class="seg-mini">${[["studio", "Studio gaya editing"], ["guidebook", "Ikuti guidebook naskah"]].map(([k, l]) => `<button class="${(c.edit_source || "studio") === k ? "on" : ""}" data-esrc="${k}">${l}</button>`).join("")}</div></div>
      ${(renderStudio.tab || "galeri") === "galeri" ? themeGallery(preset) : `
      <div class="studio-grid">
        <div class="studio-prev">${stylePreview(m)}<div class="small muted" style="margin-top:8px;text-align:center">Pratinjau perkiraan · hasil asli dirender ffmpeg</div>
          <button class="btn small" id="stReset" style="margin-top:10px;width:100%">Kembalikan semua ke preset</button></div>
        <div class="studio-ctl">
          <div class="field"><label>Dasar preset</label><select id="stPreset"><option value="auto" ${preset === "auto" ? "selected" : ""}>Otomatis (AI pilih)</option>${STY.themes.map((t) => t.subs.map((sb) => `<optgroup label="${esc(t.label)} › ${esc(sb.label)}"><option value="sub:${sb.id}" ${preset === "sub:" + sb.id ? "selected" : ""}>AI pilih di ${esc(sb.label)}</option>${sb.styles.map((a) => `<option value="${sb.id}.${a}" ${preset === sb.id + "." + a ? "selected" : ""}>${esc(STY.theme_styles[sb.id + "." + a].label)}</option>`).join("")}</optgroup>`).join("")).join("")}<optgroup label="Preset klasik">${Object.entries(STY.presets).map(([k, v]) => `<option value="${k}" ${preset === k ? "selected" : ""}>${esc(v.label)}</option>`).join("")}</optgroup></select></div>
          <h3>Tipografi</h3>
          <div class="grid2">
            <div class="field"><label>Font judul & teks besar</label><select data-cus="font_title"><option value="">— ikut preset —</option>${STY.fonts.map((f) => `<option value="${f.id}" ${cus.font_title === f.id ? "selected" : ""} style="${fam(f.id)}">${esc(f.label)} · ${esc(f.kat)}</option>`).join("")}</select></div>
            <div class="field"><label>Font subtitle</label><select data-cus="font_sub"><option value="">— ikut preset —</option>${STY.fonts.map((f) => `<option value="${f.id}" ${cus.font_sub === f.id ? "selected" : ""}>${esc(f.label)} · ${esc(f.kat)}</option>`).join("")}</select></div>
          </div>
          <div class="fontstrip">${STY.fonts.map((f) => `<button class="fchip ${m.font_sub === f.id ? "on" : ""}" data-font="${f.id}" title="${esc(f.label)} — klik: font subtitle · shift+klik: font judul" style="${fam(f.id)}">Aa ${esc(f.label)}</button>`).join("")}</div>
          <h3>Subtitle</h3>
          <div class="substrip">${Object.entries(STY.sub_styles).map(([k, v]) => `<button class="schip ${m.sub_style === k ? "on" : ""}" data-sub="${k}" title="${esc(v.desc)}"><b>${esc(v.label)}</b><span>${esc(v.desc)}</span></button>`).join("")}</div>
          <div class="grid3">
            <div class="field"><label>Posisi</label><select data-cus="sub_pos"><option value="bawah" ${m.sub_pos !== "tengah" ? "selected" : ""}>Bawah (aman)</option><option value="tengah" ${m.sub_pos === "tengah" ? "selected" : ""}>Tengah</option></select></div>
            <div class="field"><label>Huruf</label><select data-cus="sub_case">${[["asli", "Sesuai ucapan"], ["kapital", "KAPITAL"], ["kecil", "huruf kecil"]].map(([v, l]) => `<option value="${v}" ${m.sub_case === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
            <div class="field"><label>Ukuran (0 = otomatis)</label><input type="number" data-cus="sub_size" min="0" max="160" value="${cus.sub_size || 0}"></div>
          </div>
          <h3>Warna</h3>
          <div class="grid3">
            <div class="field"><label>Teks</label><input type="color" data-cus="text" value="${m.text}"></div>
            <div class="field"><label>Aksen / sorot</label><input type="color" data-cus="accent" value="${m.accent}"></div>
            <div class="field"><label>Garis luar</label><input type="color" data-cus="outline" value="${m.outline}"></div>
          </div>
          <h3>Gerak & efek</h3>
          <div class="grid2">
            <div class="field"><label>Kinetic typography (judul hook & penekanan)</label><select data-cus="kinetic">${opt(STY.kinetic, cus.kinetic)}</select></div>
            <div class="field"><label>Kamera & gerak 3D</label><select data-cus="camera">${opt(STY.cameras, cus.camera)}</select></div>
          </div>
          <div class="field"><label>Grading warna</label><div class="gradestrip">${Object.entries(STY.grades).map(([k, v]) => `<button class="gchip ${m.grade === k ? "on" : ""}" data-grade="${k}" title="${esc(v.desc)}"><i style="background:linear-gradient(135deg,${v.sw[0]},${v.sw[1]})"></i>${esc(v.label)}</button>`).join("")}</div></div>
          <div class="field"><label>Motion graphic & ilustrasi</label><div class="motgrid">${Object.entries(STY.motions).map(([k, v]) => `<label class="mchip ${m.motions.includes(k) ? "on" : ""}"><input type="checkbox" data-mot="${k}" ${m.motions.includes(k) ? "checked" : ""}><b>${esc(v.label)}</b><span>${esc(v.desc)}</span></label>`).join("")}</div></div>
          <div class="toggle-row"><div><b>Judul hook beranimasi</b><div class="muted small">Teks cover/hook muncul dengan kinetic typography di 3 detik pertama.</div></div>${seg("kinetic_hook", String(c.kinetic_hook !== false), [["true", "Hidup"], ["false", "Mati"]])}</div>
        </div>
      </div>`}
    </div>`;
    host.querySelectorAll("[data-esrc]").forEach((b) => (b.onclick = guard(async () => { c.edit_source = b.dataset.esrc; await api(`/api/projects/${p.id}`, { method: "PUT", body: { config: { edit_source: c.edit_source } } }); toast(c.edit_source === "guidebook" ? "Editing mengikuti guidebook naskah" : "Editing memakai Studio gaya"); draw(); })));
    host.querySelectorAll("[data-stab]").forEach((b) => (b.onclick = () => { renderStudio.tab = b.dataset.stab; draw(); }));
    host.querySelectorAll("[data-preset]").forEach((d) => (d.onclick = guard(async () => { preset = d.dataset.preset; await save(`Gaya: ${presetName(preset)}`); draw(); })));
    const set = guard(async (k, v) => { if (v === "" || v == null) delete cus[k]; else cus[k] = v; await save(); draw(); });
    host.querySelectorAll("[data-theme]").forEach((d) => (d.onclick = () => { renderStudio.theme = renderStudio.theme === d.dataset.theme ? null : d.dataset.theme; renderStudio.sub = null; draw(); setTimeout(() => host.querySelector(".tpanel")?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 30); }));
    host.querySelector("[data-theme-close]") && (host.querySelector("[data-theme-close]").onclick = () => { renderStudio.theme = null; renderStudio.sub = null; draw(); });
    host.querySelectorAll("[data-sub-open]").forEach((d) => (d.onclick = () => { renderStudio.sub = renderStudio.sub === d.dataset.subOpen ? null : d.dataset.subOpen; draw(); }));
    const tq = host.querySelector("#tgQ"); if (tq) { tq.oninput = () => { clearTimeout(renderStudio._qt); renderStudio._qt = setTimeout(() => { renderStudio.q = tq.value; renderStudio.theme = null; renderStudio.sub = null; draw(); const n = host.querySelector("#tgQ"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); }; }
    host.querySelector("#stPreset") && (host.querySelector("#stPreset").onchange = guard(async (e) => { preset = e.target.value; await save(); draw(); }));
    host.querySelectorAll("[data-cus]").forEach((i) => (i.onchange = () => set(i.dataset.cus, i.type === "number" ? Number(i.value) || "" : i.value)));
    host.querySelectorAll("[data-font]").forEach((b) => (b.onclick = (e) => set(e.shiftKey ? "font_title" : "font_sub", b.dataset.font)));
    host.querySelectorAll("[data-sub]").forEach((b) => (b.onclick = () => set("sub_style", b.dataset.sub)));
    host.querySelectorAll("[data-grade]").forEach((b) => (b.onclick = () => set("grade", b.dataset.grade)));
    host.querySelectorAll("[data-mot]").forEach((i) => (i.onchange = () => { const list = [...host.querySelectorAll("[data-mot]:checked")].map((x) => x.dataset.mot); set("motions", list); }));
    host.querySelector("#stReset") && (host.querySelector("#stReset").onclick = guard(async () => { for (const k of Object.keys(cus)) delete cus[k]; await save("Kembali ke preset"); draw(); }));
    bindSegs(host, guard(async (k, v) => { c[k] = v === "true"; await api(`/api/projects/${p.id}`, { method: "PUT", body: { config: { [k]: v === "true" } } }); toast("Tersimpan"); }));
  };
  draw();
}

function tabOtomasi(p, el) {
  const c = p.config;
  el.innerHTML = `
    <div class="card"><h2 style="margin-top:0">Tahap & mode</h2>
      <p class="muted small">Nyalakan hanya tahap yang lo butuhkan — tahap yang mati dilewati. <b>Full AI</b> = langsung lanjut · <b>AI + cek kamu</b> = berhenti menunggu Setujui/Edit/Generate ulang · <b>Manual</b> = kamu yang isi. Editing butuh video, jadi tahap Take otomatis ikut nyala.</p>
      <div class="recipes">${RECIPES.map(([k, l, ids]) => `<button class="btn small" data-recipe="${ids.join(",")}">${l}</button>`).join("")}</div>
      ${(() => { const on = stepsOn(c.stages_on); return META.stages.map((s) => `<div class="toggle-row stagerow ${on[s.id] ? "" : "off"}"><label class="sw"><input type="checkbox" data-stepon="${s.id}" ${on[s.id] ? "checked" : ""} ${s.id === "take" && on.editing ? "disabled title=\"Wajib selama Editing nyala\"" : ""}><i></i></label><div style="flex:1"><b>${s.name}</b><div class="muted small">${s.agent}${s.id === "take" && on.editing ? " · wajib untuk Editing" : ""}</div></div>${seg("mode:" + s.id, c.modes[s.id], MODES)}</div>`).join(""); })()}
      <div class="row" style="margin-top:10px"><button class="btn small" data-all="auto">Semua Full AI</button><button class="btn small" data-all="hybrid">Semua AI + cek</button><button class="btn small" data-all="manual">Semua Manual</button></div>
    </div>
    <div class="card"><h2 style="margin-top:0">Mesin AI & pelatihan</h2>
      <div class="toggle-row"><div><b>Mesin AI</b><div class="muted small">Lokal = Ollama di laptop (gratis, offline, kualitas terbatas). OpenAI / Claude = API berbayar, jauh lebih pintar. Isi API key-nya di Pengaturan.</div></div>${seg("compute", normEngine(c.compute, { cloud_provider: "anthropic" }), [["global", "Ikut pengaturan umum"], ...ENGINES])}</div>
      <div class="field" style="margin-top:10px"><label>Mesin AI per tahap</label><div class="hint">Pilih mesin berbeda untuk tiap tahap sesuai kebutuhan, mis. Riset pakai OpenAI, Naskah pakai Claude, Guidebook pakai OpenAI. "Ikut proyek" = pakai pilihan Mesin AI di atas. Bisa diubah lagi per konten saat klik + Buat konten.</div>
        <div class="engtable">${ENGINE_STAGES.map(([k, l]) => `<div class="engrow"><span>${l}</span>${engineSelect("data-eng", k, (c.stage_engines || {})[k] || (k === "komentar" && c.reply_compute !== "project" ? c.reply_compute : ""))}</div>`).join("")}</div></div>
      <div class="toggle-row"><div><b>AI dilatih?</b><div class="muted small">Dilatih = AI wajib ikut pedoman/sumber kamu + meniru contoh hasil yang sudah kamu setujui di proyek ini.</div></div>${seg("training", c.training, [["pretrained", "Tidak usah dilatih"], ["trained", "Dilatih"]])}</div>
      <div class="toggle-row"><div><b>QC & Take video</b><div class="muted small">Rekam sendiri = upload/isi video rekaman lo. Video AI = dibuat otomatis dari naskah: narasi suara AI + visual AI tiap adegan (dari kolom visual naskah) + gerak kamera, lalu masuk Editing seperti biasa.</div></div>${seg("take", c.take === "avatar" ? "ai_video" : c.take, [["manual", "Rekam sendiri"], ["ai_video", "Video AI dari naskah"]])}</div>
      <div id="aiVideoBox"></div>
      <div class="row" style="margin-top:8px"><button class="btn small" id="tAI">Tes mesin AI proyek ini</button><span id="tAIres" class="muted small"></span></div>
    </div>
    <div id="styleStudio"><div class="card"><div class="muted small">Memuat studio gaya…</div></div></div>
    <div class="card"><h2 style="margin-top:0">Editing video & sensor folder</h2>
      <div class="toggle-row"><div><b>Gaya editing</b><div class="muted small">Sinematik = rantai suara Jurnal Ebi + grading moody + subtitle per kata (kata aktif amber) + cover dari momen jeda dengan teks.</div></div>${seg("edit_style", c.edit_style, [["dasar", "Dasar"], ["sinematik", "Sinematik"]])}</div>
      <div class="toggle-row"><div><b>Mic rekaman</b><div class="muted small">Menentukan EQ & noise reduction.</div></div>${seg("mic", c.mic, [["lav", "Clip-on (lav)"], ["phone", "Mic HP"]])}</div>
      <div class="toggle-row"><div><b>Grading moody</b></div>${seg("grade", String(c.grade), [["true", "Hidup"], ["false", "Mati"]])}</div>
      <div class="toggle-row"><div><b>Subtitle</b><div class="muted small">Transkrip Whisper lokal. Pertama kali akan download model (±3 GB).</div></div>${seg("subtitles", String(c.subtitles), [["true", "Hidup"], ["false", "Mati"]])}</div>
      <div class="toggle-row"><div><b>Teks 3D di belakang kepala</b><div class="muted small">AI memilih 1–4 kata paling bermakna; orang dipotong (MODNet) supaya huruf tampak di belakang kepala.</div></div>${seg("behind_text", String(c.behind_text), [["true", "Hidup"], ["false", "Mati"]])}</div>
      <div class="toggle-row"><div><b>Kartu & pill grafis</b><div class="muted small">Kartu glass (dengan dim), pill dada, dan mockup HP (chat / notifikasi / catatan / cari) — hanya untuk yang diucapkan, animasi slide/rise/focus.</div></div>${seg("cards", String(c.cards), [["true", "Hidup"], ["false", "Mati"]])}</div>
      <div class="toggle-row"><div><b>Backsound</b><div class="muted small">Instrumental dari folder pustaka sesuai mood (kalau kosong: pad piano-ambient otomatis). Hening di momen paling nyakit, fade out 2 dtk.</div></div>${seg("backsound", String(c.backsound), [["true", "Hidup"], ["false", "Mati"]])}</div>
      <div class="toggle-row"><div><b>Mood musik</b><div class="muted small">Otomatis = AI membaca transkrip & guidebook naskah.</div></div>${seg("music_mood", c.music_mood, [["auto", "Otomatis"], ["sedih", "Sedih"], ["harapan", "Harapan"], ["tenang", "Tenang"]])}</div>
      <div class="grid2" style="margin-top:8px"><div class="field"><label>Volume di hook (%)</label><div class="hint">Guidebook: 0–5%</div><input type="number" id="o_mh" min="0" max="30" value="${c.music_hook_pct}"></div>
        <div class="field"><label>Volume di badan (%)</label><div class="hint">Guidebook: 10–12%</div><input type="number" id="o_mb" min="0" max="40" value="${c.music_body_pct}"></div></div>
      <div class="row" style="margin-bottom:8px"><button class="btn small" id="o_music">Buka folder backsound</button><button class="btn small" id="o_vsave">Simpan volume</button><span id="o_tracks" class="muted small"></span></div>
      <div class="toggle-row"><div><b>Sensor folder</b><div class="muted small">Taruh video di folder <b>_MASUKKAN_VIDEO</b> proyek ini → otomatis dipasangkan ke konten yang menunggu Take (atau dibuatkan konten baru) lalu langsung diedit.</div></div>${seg("watch", String(c.watch), [["true", "Hidup"], ["false", "Mati"]])}</div>
      <div class="field" style="margin-top:10px"><label>Folder pantauan tambahan (opsional)</label><div class="hint">mis. folder Google Drive tempat HP kamu upload rekaman: G:\My Drive\Rekaman Ebi</div><input id="o_watch" value="${esc(c.watch_dir)}"></div>
      <div class="row"><button class="btn small" id="o_inbox">Buka folder _MASUKKAN_VIDEO</button><button class="btn small" id="o_wsave">Simpan folder pantauan</button></div>
    </div>
    <div class="card"><h2 style="margin-top:0">Balas Komentar & Analis</h2>
      <div class="toggle-row"><div><b>Agen Balas Komentar</b><div class="muted small">Tiap 15 menit (saat mesin Jalan) tarik komentar baru YouTube & Instagram. Full AI = langsung dibalas, kecuali kritik/negatif/sensitif yang selalu menunggu kamu.</div></div>${seg("reply_mode", c.reply_mode, [["off", "Mati"], ["manual", "Manual"], ["hybrid", "AI + cek kamu"], ["auto", "Full AI"]])}</div>
      <div class="toggle-row"><div><b>Mesin AI untuk balasan</b><div class="muted small">Balasan komentar tampil publik — disarankan OpenAI atau Claude. Lokal sering mengarang fakta.</div></div>${seg("reply_compute", c.reply_compute || "project", [["project", "Ikut proyek"], ...ENGINES])}</div>
      <div class="field" style="margin-top:8px"><label>Gaya balasan</label><div class="hint">Kosong = hangat, singkat 1–2 kalimat, personal, boleh tanya balik.</div><input id="o_rstyle" value="${esc(c.reply_style)}"></div>
      <div class="toggle-row"><div><b>Laporan Analis mingguan</b><div class="muted small">Metrik ditarik tiap 3 jam. Laporan dikirim ke Telegram/WhatsApp & folder _LAPORAN. Pelajarannya otomatis dipakai Agen Riset.</div></div>${seg("analyst_weekly", String(c.analyst_weekly), [["true", "Hidup"], ["false", "Mati"]])}</div>
      <div class="grid2"><div class="field"><label>Hari laporan</label><select id="o_aday">${DAYS.map((d, i) => `<option value="${i + 1}" ${Number(c.analyst_day) === i + 1 ? "selected" : ""}>${d}</option>`).join("")}</select></div>
        <div class="field"><label>Jam laporan</label><input id="o_atime" type="time" value="${esc(c.analyst_time)}"></div></div>
      <button class="btn small" id="o_rsave">Simpan</button>
    </div>
    <div class="card"><h2 style="margin-top:0">Naskah & platform</h2>
      <div class="grid2">
        <div class="field"><label>Target durasi (detik)</label><input type="number" id="o_dur" value="${c.duration_sec}"></div>
        <div class="field"><label>Kecepatan bicara (kata/menit)</label><input type="number" id="o_wpm" value="${c.words_per_min}"><div class="hint">Batas kata = durasi × kecepatan ÷ 60 = <b id="o_max"></b> kata</div></div>
        <div class="field"><label>Bahasa</label><input id="o_lang" value="${esc(c.language)}"></div>
        <div class="field"><label>Kata yang dilarang</label><input id="o_ban" value="${esc(c.banned_words)}" placeholder="pisahkan dengan koma"></div>
      </div>
      <div class="field"><label>Platform tujuan</label><div class="row">${META.platforms.map((pl) => `<label class="row small"><input type="checkbox" style="width:auto" data-pl="${pl}" ${c.platforms.includes(pl) ? "checked" : ""}>${pl}</label>`).join("")}</div></div>
      <div class="field"><label>Notifikasi Telegram / WhatsApp</label><div class="row">${[["done", "Selesai"], ["waiting", "Perlu dicek"], ["failed", "Gagal"]].map(([k, l]) => `<label class="row small"><input type="checkbox" style="width:auto" data-nt="${k}" ${c.notify[k] ? "checked" : ""}>${l}</label>`).join("")}</div></div>
      <button class="btn go" id="o_save">Simpan</button>
    </div>`;
  const save = (cfg) => api(`/api/projects/${p.id}`, { method: "PUT", body: { config: cfg } }).then(() => toast("Tersimpan")).catch((e) => toast(e.message, true));
  renderStudio(p, $("#styleStudio")).catch((e) => ($("#styleStudio").innerHTML = `<div class="card small" style="color:var(--red)">${esc(e.message)}</div>`));
  bindSegs(el, (name, v) => {
    if (name.startsWith("mode:")) { c.modes[name.slice(5)] = v; save({ modes: c.modes }); }
    else { const val = v === "true" ? true : v === "false" ? false : v; c[name] = val; save({ [name]: val }); if (name === "take") renderAiVideoBox(p, c); }
  });
  $("#o_inbox").onclick = guard(() => post("/api/open-inbox", { project_id: p.id }));
  $("#o_music").onclick = guard(() => post("/api/open-music"));
  $("#o_vsave").onclick = () => save({ music_hook_pct: Number($("#o_mh").value), music_body_pct: Number($("#o_mb").value) });
  api("/api/music").then((t) => ($("#o_tracks").textContent = "Pustaka: " + Object.entries(t).map(([k, v]) => `${k} ${v.length} lagu`).join(" · ")));
  $("#o_rsave").onclick = () => save({ reply_style: $("#o_rstyle").value.trim(), analyst_day: Number($("#o_aday").value), analyst_time: $("#o_atime").value || "08:00" });
  $("#o_wsave").onclick = () => save({ watch_dir: $("#o_watch").value.trim().replace(/^"|"$/g, "") });
  el.querySelectorAll("[data-all]").forEach((b) => b.onclick = () => { for (const s of META.stages) c.modes[s.id] = b.dataset.all; save({ modes: c.modes }).then(() => tabOtomasi(p, el)); });
  const upd = () => ($("#o_max").textContent = Math.round(($("#o_dur").value * $("#o_wpm").value) / 60)); upd();
  $("#o_dur").oninput = upd; $("#o_wpm").oninput = upd;
  const saveSteps = (so) => { c.stages_on = so; save({ stages_on: so }).then(() => tabOtomasi(p, el)); };
  el.querySelectorAll("[data-stepon]").forEach((x) => (x.onchange = () => { const so = { ...(c.stages_on || {}) }; so[x.dataset.stepon] = x.checked; saveSteps(so); }));
  el.querySelectorAll("[data-recipe]").forEach((b) => (b.onclick = () => { const ids = b.dataset.recipe.split(","); saveSteps(Object.fromEntries(META.stages.map((s) => [s.id, ids.includes(s.id)]))); }));
  renderAiVideoBox(p, c);
  el.querySelectorAll("[data-eng]").forEach((s) => (s.onchange = () => { const se = { ...(c.stage_engines || {}) }; if (s.value === "project") delete se[s.dataset.eng]; else se[s.dataset.eng] = s.value; c.stage_engines = se; save({ stage_engines: se, ...(s.dataset.eng === "komentar" ? { reply_compute: s.value } : {}) }); }));
  $("#tAI").onclick = guard(async () => { $("#tAIres").textContent = "menguji…"; const r = await post("/api/test-ai", { compute: c.compute === "global" ? undefined : c.compute }); $("#tAIres").textContent = `OK (${r.mode}, ${r.ms} ms): "${r.reply}"`; });
  $("#o_save").onclick = () => save({
    duration_sec: Number($("#o_dur").value), words_per_min: Number($("#o_wpm").value), language: $("#o_lang").value, banned_words: $("#o_ban").value,
    platforms: [...el.querySelectorAll("[data-pl]:checked")].map((x) => x.dataset.pl),
    notify: Object.fromEntries([...el.querySelectorAll("[data-nt]")].map((x) => [x.dataset.nt, x.checked])),
  });
}

function tabIdentitas(p, el) {
  el.innerHTML = `<div class="card">
    <div class="grid2">
      <div class="field"><label>Nama proyek</label><input id="i_name" value="${esc(p.name)}"></div>
      <div class="field"><label>Niche</label><input id="i_niche" value="${esc(p.niche)}"></div>
    </div>
    <div class="field"><label>Target penonton</label><input id="i_aud" value="${esc(p.audience)}"></div>
    <div class="field"><label>Persona / gaya bicara</label><textarea id="i_persona">${esc(p.persona)}</textarea></div>
    <div class="field"><label>Instruksi khusus</label><div class="hint">Aturan yang selalu dipatuhi semua agen: apa yang boleh/tidak, gaya editing, signature, dll.</div><textarea id="i_ins" style="min-height:140px">${esc(p.instructions)}</textarea></div>
    <div class="field"><label>Spreadsheet khusus proyek ini (opsional)</label><div class="hint">Isi URL Web App Apps Script milik proyek/klien ini supaya Papan Ide & daftar kontennya masuk ke Spreadsheet sendiri, tidak campur dengan proyek lain. Kosong = Spreadsheet umum di Pengaturan.</div><input id="i_sheet" value="${esc(p.config.sheets_webhook || "")}" placeholder="https://script.google.com/macros/s/…/exec"></div>
    <div class="card" style="margin:12px 0;background:transparent"><h3 style="margin-top:0">Notifikasi proyek ini</h3>
      <p class="small muted">Kirim kabar proyek ini (perlu dicek, selesai, gagal, terposting, laporan) ke Telegram / WhatsApp pemilik proyek ini. Kosong = ke penerima umum di Pengaturan. Data proyek lain tidak pernah dikirim ke sini.</p>
      <div class="grid2"><div class="field"><label>Telegram chat ID</label><div class="hint">Pemilik buka bot lo di Telegram, kirim "halo", lalu klik Deteksi.</div><input id="n_tg" value="${esc(p.config.notif_tg_chat || "")}"></div>
        <div class="field"><label>Token bot khusus (opsional)</label><div class="hint">Kosong = pakai bot umum.</div><input id="n_tgtok" type="password" value="${esc(p.config.notif_tg_token || "")}"></div></div>
      <div class="field"><label>WhatsApp</label><select id="n_wap">${[["off", "Mati"], ["callmebot", "CallMeBot (gratis)"], ["cloud", "WhatsApp Cloud API"]].map(([v, l]) => `<option value="${v}" ${(p.config.notif_wa_provider || "off") === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="grid2"><div class="field"><label>Nomor WhatsApp pemilik</label><input id="n_wan" value="${esc(p.config.notif_wa_phone || "")}" placeholder="6281234567890"></div>
        <div class="field"><label>API key CallMeBot nomor ini</label><input id="n_wak" type="password" value="${esc(p.config.notif_wa_apikey || "")}"></div></div>
      <label class="row small"><input type="checkbox" style="width:auto" id="n_copy" ${p.config.notif_owner_copy ? "checked" : ""}> Kirim salinan juga ke penerima umum (gue sebagai pengelola)</label>
      <div class="row" style="margin-top:8px"><button class="btn small" id="n_detect">Deteksi chat ID</button><button class="btn small" id="n_test">Kirim tes ke proyek ini</button><span id="n_res" class="small muted"></span></div>
    </div>
    <p class="small muted">Referensi, data pesaing, guidebook & file pendukung sekarang ada di tab <a href="#/p/${p.id}/sumber">DNA Brand & Sumber</a> (bisa upload file & link Google Drive).</p>
    <div class="row"><button class="btn go" id="i_save">Simpan</button><button class="btn" id="i_dup" title="Salin mode, gaya editing & jadwal saja. Identitas, DNA Brand, sumber, akun & konten tidak ikut.">Duplikat pengaturan</button><span class="spacer"></span><button class="btn danger" id="i_del">Hapus proyek</button></div>
  </div>`;
  $("#i_save").onclick = guard(async () => {
    await api(`/api/projects/${p.id}`, { method: "PUT", body: { name: $("#i_name").value, niche: $("#i_niche").value, audience: $("#i_aud").value, persona: $("#i_persona").value, instructions: $("#i_ins").value, config: { sheets_webhook: $("#i_sheet").value.trim(), ...notifCfg() } } });
    toast("Tersimpan"); loadProjects();
  });
  function notifCfg() { return { notif_tg_chat: $("#n_tg").value.trim(), notif_tg_token: $("#n_tgtok").value.trim(), notif_wa_provider: $("#n_wap").value, notif_wa_phone: $("#n_wan").value.trim(), notif_wa_apikey: $("#n_wak").value.trim(), notif_owner_copy: $("#n_copy").checked }; }
  $("#n_detect").onclick = guard(async () => { const r = await post(`/api/projects/${p.id}/telegram-chatid`, { token: $("#n_tgtok").value.trim() }); $("#n_tg").value = r.chat_id; toast(`Chat ID ${r.chat_id} (${r.name}) — klik Simpan`); });
  $("#n_test").onclick = guard(async () => { await api(`/api/projects/${p.id}`, { method: "PUT", body: { config: notifCfg() } }); const r = await post(`/api/projects/${p.id}/test-notify`); $("#n_res").textContent = r.hasil.join(" · "); });
  $("#i_dup").onclick = guard(async () => { const nm = prompt("Nama proyek baru (pengaturan saja yang disalin, data tidak ikut):", ""); if (!nm) return; const r = await post(`/api/projects/${p.id}/duplicate`, { name: nm }); await loadProjects(); location.hash = `#/p/${r.id}/identitas`; toast("Pengaturan disalin ke proyek baru — isi identitas & DNA Brand-nya sendiri"); });
  $("#i_del").onclick = guard(async () => {
    if (prompt(`Ketik nama proyek "${p.name}" untuk menghapus permanen beserta semua kontennya di database (file di folder hasil tidak dihapus):`) !== p.name) return;
    await api(`/api/projects/${p.id}`, { method: "DELETE" }); location.hash = "#/inbox"; toast("Proyek dihapus");
  });
}

// ---------- Sumber & Konteks (pustaka per proyek) ----------
const KIND = { file: "File", drive: "Google Drive", gdoc: "Google Docs", gsheet: "Google Sheets", gslides: "Google Slides", url: "Web", link: "Link" };
const fmtK = (n) => (n >= 1000 ? Math.round(n / 1000) + " rb" : n) + " karakter";
async function tabSumber(p, el) {
  const rows = await api(`/api/projects/${p.id}/sources`);
  const dna = rows.filter((r) => r.role === "dna"), ref = rows.filter((r) => r.role !== "dna");
  const sum = (a) => a.filter((r) => r.active && !r.error).reduce((s, r) => s + r.chars, 0);
  const drop = (role, title, hint) => `<div class="drop" data-drop="${role}" style="border:2px dashed ${role === "dna" ? "var(--amber)" : "var(--line)"};border-radius:14px;padding:22px;text-align:center;cursor:pointer">
      <b>${title}</b><div class="small muted">${hint}</div>
      <input type="file" data-files="${role}" multiple style="display:none" accept=".pdf,.docx,.txt,.md,.csv,.tsv,.json,.srt,.vtt,.html,.htm,.xml,.yaml,.yml"></div>
    <div class="field" style="margin-top:12px"><label>Atau tempel link Google Drive / Docs / Sheets / Slides / folder / web</label>
      <div class="hint">Satu link per baris. Wajib dibagikan: <b>Siapa saja yang memiliki link → Pelihat</b>.</div>
      <textarea data-links="${role}" style="min-height:70px" placeholder="https://drive.google.com/drive/folders/...&#10;https://docs.google.com/document/d/..."></textarea></div>
    <div class="row"><button class="btn ${role === "dna" ? "go" : ""}" data-addlinks="${role}">Ambil dari link</button><span class="muted small" data-busy="${role}"></span></div>`;
  const table = (list, role) => list.length ? `<table style="margin-top:12px"><tr><th></th><th>Nama</th><th>Jenis</th><th>Isi</th><th></th></tr>${list.map((r) => `<tr>
      <td><input type="checkbox" style="width:auto" data-sact="${r.id}" ${r.active ? "checked" : ""} title="Dipakai agen"></td>
      <td>${esc(r.name)}${r.origin ? `<div class="small muted" style="word-break:break-all">${esc(r.origin.slice(0, 80))}</div>` : ""}${r.error ? `<div class="small" style="color:var(--red)">${esc(r.error)}</div>` : ""}</td>
      <td class="small">${KIND[r.kind] || r.kind}</td><td class="small">${r.error ? "—" : fmtK(r.chars)}</td>
      <td class="row"><button class="btn small" data-srole="${r.id}" data-to="${role === "dna" ? "ref" : "dna"}">${role === "dna" ? "Jadikan referensi" : "Jadikan DNA"}</button>${r.origin ? `<button class="btn small" data-sref="${r.id}">Perbarui</button>` : ""}<button class="btn small danger" data-sdel="${r.id}">Hapus</button></td></tr>`).join("")}</table>` : "";
  el.innerHTML = `<div class="card" style="border-color:var(--amber)"><div class="row" style="justify-content:space-between"><h2 style="margin:0">DNA Brand — patokan utama</h2><span class="muted small">${dna.length} file · ${fmtK(sum(dna))}</span></div>
      <p class="small" style="margin:6px 0"><b>Terpisah per proyek:</b> DNA, sumber, akun sosmed, konten, komentar, laporan, dan file di folder proyek ini hanya dipakai untuk proyek ini — tidak pernah dibaca proyek lain.</p>
      <p class="muted small">Taruh di sini semua yang jadi <b>pegangan wajib</b> pembuatan video: DNA personal branding, data & cerita hidup lo, nilai yang dipegang, gaya bicara, contoh naskah/video yang lo mau, dan larangan. Isinya <b>selalu dibaca penuh</b> oleh semua agen (Riset, Naskah, Caption, Balas Komentar) di setiap konten, dan didahulukan di atas instruksi lain.</p>
      ${drop("dna", "Tarik & lepas file DNA Brand ke sini, atau klik untuk pilih (bisa banyak)", "PDF, Word, TXT, MD, CSV, JSON · disarankan total di bawah ±25 ribu karakter supaya terbaca utuh")}
      ${table(dna, "dna") || `<div class="empty" style="margin-top:12px">Belum ada DNA Brand. Ini bagian terpenting — mulai dari sini.</div>`}
      ${sum(dna) > 24000 ? `<div class="small" style="color:var(--amber);margin-top:8px">Total DNA ${fmtK(sum(dna))} melebihi ±24 rb karakter — sebagian ujung tiap file akan dipotong. Ringkas atau pindahkan yang kurang penting ke Referensi.</div>` : ""}
    </div>
    <div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Referensi tambahan</h2><span class="muted small">${ref.length} sumber · ${fmtK(sum(ref))}</span></div>
      <p class="muted small">Bahan pendukung yang banyak: riset, data pesaing, artikel, buku, transkrip. Agen hanya mengambil <b>bagian yang relevan</b> dengan topik tiap konten (hemat & tetap nyambung).</p>
      ${drop("ref", "Tarik & lepas file referensi ke sini, atau klik untuk pilih (bisa banyak)", "PDF, Word, TXT, MD, CSV, JSON, SRT, HTML · maks ±40 MB per file")}
      ${table(ref, "ref") || `<div class="empty" style="margin-top:12px">Belum ada referensi.</div>`}
    </div>
    <div class="card"><h2 style="margin-top:0">Catatan cepat</h2><div class="hint">Teks bebas tanpa file, ikut dipakai agen.</div><textarea id="i_src" style="min-height:110px">${esc(p.sources)}</textarea>
      <button class="btn small" id="srcNoteSave" style="margin-top:8px">Simpan catatan</button></div>`;
  const busy = (role, m) => (el.querySelector(`[data-busy="${role}"]`).textContent = m);
  const upload = async (files, role) => {
    files = [...files]; if (!files.length) return;
    let ok = 0; const bad = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (f.size > 40 * 1024 * 1024) { bad.push(f.name + " (terlalu besar)"); continue; }
      busy(role, `Mengunggah ${i + 1}/${files.length}: ${f.name}…`);
      const data = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(",")[1] || ""); fr.onerror = rej; fr.readAsDataURL(f); });
      const r = await post(`/api/projects/${p.id}/sources/files`, { files: [{ name: f.name, type: f.type, data }], role });
      r.forEach((x) => (x.error ? bad.push(`${x.name}: ${x.error}`) : ok++));
    }
    toast(`${ok} file masuk ke ${role === "dna" ? "DNA Brand" : "Referensi"}${bad.length ? " · gagal: " + bad.join("; ") : ""}`, !!bad.length); tabSumber(p, el);
  };
  el.querySelectorAll("[data-drop]").forEach((d) => {
    const role = d.dataset.drop, inp = d.querySelector("input");
    d.onclick = (e) => { if (e.target !== inp) inp.click(); };
    inp.onchange = guard(() => upload(inp.files, role));
    d.ondragover = (e) => { e.preventDefault(); d.style.background = "rgba(245,181,55,.08)"; };
    d.ondragleave = () => (d.style.background = "");
    d.ondrop = guard(async (e) => { e.preventDefault(); d.style.background = ""; await upload(e.dataTransfer.files, role); });
  });
  el.querySelectorAll("[data-addlinks]").forEach((b) => b.onclick = guard(async () => {
    const role = b.dataset.addlinks;
    busy(role, "Mengambil isi link… (folder besar bisa beberapa menit)"); b.disabled = true;
    try { const r = await post(`/api/projects/${p.id}/sources/links`, { links: el.querySelector(`[data-links="${role}"]`).value, role }); const bad = r.filter((x) => x.error);
      toast(`${r.length - bad.length} sumber masuk${bad.length ? ` · ${bad.length} gagal (lihat daftar)` : ""}`, !!bad.length); }
    finally { b.disabled = false; }
    tabSumber(p, el);
  }));
  el.querySelectorAll("[data-sact]").forEach((c) => c.onchange = guard(async () => { await post(`/api/sources/${c.dataset.sact}`, { action: "toggle", active: c.checked }); tabSumber(p, el); }));
  el.querySelectorAll("[data-srole]").forEach((b) => b.onclick = guard(async () => { await post(`/api/sources/${b.dataset.srole}`, { action: "role", role: b.dataset.to }); tabSumber(p, el); }));
  el.querySelectorAll("[data-sdel]").forEach((b) => b.onclick = guard(async () => { if (!confirm("Hapus sumber ini dari proyek?")) return; await post(`/api/sources/${b.dataset.sdel}`, { action: "delete" }); tabSumber(p, el); }));
  el.querySelectorAll("[data-sref]").forEach((b) => b.onclick = guard(async () => { b.disabled = true; await post(`/api/sources/${b.dataset.sref}`, { action: "refresh" }); toast("Isi diperbarui dari link"); tabSumber(p, el); }));
  $("#srcNoteSave").onclick = guard(async () => { await api(`/api/projects/${p.id}`, { method: "PUT", body: { sources: $("#i_src").value } }); toast("Catatan tersimpan"); });
}

// ---------- Pengaturan Video AI ----------
async function renderAiVideoBox(p, c) {
  const box = $("#aiVideoBox"); if (!box) return;
  if ((c.take || "manual") === "manual") { box.innerHTML = ""; return; }
  const o = await api("/api/ai-video/options");
  const v = { voice: "onyx", tts_model: "gpt-4o-mini-tts", image_model: "gpt-image-1-mini", image_quality: "low", visual_style: "sinematik", ...(c.ai_video || {}) };
  const STYLE_LBL = { sinematik: "Sinematik realistis", realistis: "Foto realistis", ilustrasi: "Ilustrasi editorial", anime: "Anime", "3d": "3D animasi", cat_air: "Cat air", minimal: "Minimalis simbolik", noir: "Hitam putih noir" };
  box.innerHTML = `<div class="aivbox">
    <div class="grid2">
      <div class="field"><label>Suara narator</label><div class="modelpick"><select data-av="voice">${Object.entries(o.voices).map(([k, l]) => `<option value="${k}" ${v.voice === k ? "selected" : ""}>${esc(l)}</option>`).join("")}</select><button class="btn small" type="button" id="avPlay" title="Dengar contoh suara">▶ Contoh</button></div><audio id="avAudio"></audio></div>
      <div class="field"><label>Gaya visual</label><select data-av="visual_style">${o.visual_styles.map((k) => `<option value="${k}" ${v.visual_style === k ? "selected" : ""}>${STYLE_LBL[k] || k}</option>`).join("")}</select></div>
      <div class="field"><label>Model gambar</label><select data-av="image_model">${[["gpt-image-1-mini", "gpt-image-1-mini · paling hemat"], ["gpt-image-1.5", "gpt-image-1.5 · seimbang"], ["gpt-image-2", "gpt-image-2 · paling bagus"]].map(([k, l]) => `<option value="${k}" ${v.image_model === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="field"><label>Kualitas gambar</label><select data-av="image_quality">${[["low", "Rendah · paling murah, cepat"], ["medium", "Sedang"], ["high", "Tinggi · paling tajam, mahal"]].map(([k, l]) => `<option value="${k}" ${v.image_quality === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    </div>
    <div class="hint">Pakai API key OpenAI. Biaya kira-kira per video 45–60 dtk (8–12 adegan): suara beberapa ratus rupiah + gambar (rendah ≈ Rp100–300/gambar, tinggi jauh lebih mahal). Teks 3D di belakang kepala otomatis dimatikan untuk Video AI karena tidak ada orang di gambar.</div>
  </div>`;
  box.querySelectorAll("[data-av]").forEach((s) => (s.onchange = guard(async () => { c.ai_video = { ...v, [s.dataset.av]: s.value }; Object.assign(v, c.ai_video); await api(`/api/projects/${p.id}`, { method: "PUT", body: { config: { ai_video: c.ai_video } } }); toast("Pengaturan Video AI tersimpan"); })));
  $("#avPlay").onclick = guard(async () => { const a = $("#avAudio"); $("#avPlay").textContent = "…"; a.src = `/api/voice-sample/${box.querySelector('[data-av="voice"]').value}`; a.oncanplay = () => ($("#avPlay").textContent = "▶ Contoh"); a.onerror = () => { $("#avPlay").textContent = "▶ Contoh"; toast("Contoh suara gagal dimuat (cek API key OpenAI)", true); }; await a.play().catch(() => {}); });
}

// ---------- Memori proyek ----------
async function tabMemori(p, el) {
  const { items, kinds, stages } = await api(`/api/projects/${p.id}/memory`);
  const sel = (name, obj, cur) => `<select data-mf="${name}">${Object.entries(obj).map(([k, v]) => `<option value="${k}" ${cur === k ? "selected" : ""}>${v}</option>`).join("")}</select>`;
  el.innerHTML = `<div class="card"><h2 style="margin-top:0">Memori proyek ini</h2>
      <p class="muted small">Hal-hal yang diingat AI <b>khusus untuk proyek "${esc(p.name)}"</b> — tidak pernah dipakai proyek lain. Terisi otomatis setiap lo menulis catatan <b>Generate ulang</b> / <b>Revisi editing</b>, atau mengganti balasan komentar buatan AI. Semua agen membacanya sebelum bekerja, supaya kesalahan yang sama tidak terulang.</p>
      <div class="memadd">
        <textarea id="mmText" placeholder="Tambah memori manual, mis. &quot;Jangan pakai kata 'guys'&quot; atau &quot;Ebi tidak pernah pakai musik upbeat&quot;"></textarea>
        <div class="row">${sel("kind", kinds, "preferensi").replace('data-mf="kind"', 'id="mmKind"')}${sel("stage", stages, "umum").replace('data-mf="stage"', 'id="mmStage"')}<button class="btn go" id="mmAdd">Simpan memori</button><button class="btn" id="mmLearn" title="AI menyaring jadi beberapa pelajaran">AI rangkum dari teks ini</button></div>
      </div></div>
    <div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Yang diingat (${items.filter((m) => m.active).length} aktif)</h2><span class="muted small">Matikan sementara dengan saklar, atau edit teksnya langsung</span></div>
      ${items.length ? items.map((m) => `<div class="memrow ${m.active ? "" : "off"}">
        <label class="sw"><input type="checkbox" data-mact="${m.id}" ${m.active ? "checked" : ""}><i></i></label>
        <div class="memtxt"><input data-mtext="${m.id}" value="${esc(m.text)}"><div class="small muted">${esc(kinds[m.kind] || m.kind)} · ${esc(stages[m.stage] || m.stage)} · ${esc(m.source)}${m.hits > 1 ? ` · diingatkan ${m.hits}×` : ""}</div></div>
        <button class="btn small danger" data-mdel="${m.id}">Hapus</button></div>`).join("") : `<div class="empty">Belum ada memori. Akan terisi otomatis saat lo memberi koreksi, atau tambah manual di atas.</div>`}
    </div>`;
  $("#mmAdd").onclick = guard(async () => { const text = $("#mmText").value.trim(); if (!text) return; const r = await post(`/api/projects/${p.id}/memory`, { text, kind: $("#mmKind").value, stage: $("#mmStage").value }); toast(r.merged ? "Sudah ada yang mirip — diperkuat" : "Memori tersimpan"); tabMemori(p, el); });
  $("#mmLearn").onclick = guard(async () => { const text = $("#mmText").value.trim(); if (!text) return; $("#mmLearn").disabled = true; const r = await post(`/api/projects/${p.id}/memory/learn`, { text, stage: $("#mmStage").value }); toast(r.added.length ? `${r.added.length} pelajaran disimpan` : "Tidak ada pelajaran umum yang bisa disimpan dari teks ini", !r.added.length); tabMemori(p, el); });
  el.querySelectorAll("[data-mact]").forEach((x) => (x.onchange = guard(async () => { await post(`/api/memory/${x.dataset.mact}`, { active: x.checked }); tabMemori(p, el); })));
  el.querySelectorAll("[data-mtext]").forEach((x) => (x.onchange = guard(async () => { await post(`/api/memory/${x.dataset.mtext}`, { text: x.value }); toast("Memori diperbarui"); })));
  el.querySelectorAll("[data-mdel]").forEach((b) => (b.onclick = guard(async () => { if (!confirm("Hapus memori ini?")) return; await post(`/api/memory/${b.dataset.mdel}`, { action: "delete" }); tabMemori(p, el); })));
}

function tabJadwal(p, el) {
  const s = p.schedule;
  el.innerHTML = `<div class="card">
    <div class="toggle-row"><div><b>Jadwal otomatis</b><div class="muted small">Di hari & jam ini, sistem otomatis membuat 1 konten baru dan memasukkannya ke antrean. Mesin harus dalam status Jalan.</div></div>${seg("enabled", String(!!s.enabled), [["false", "Mati (manual)"], ["true", "Hidup"]])}</div>
    <h3>Hari</h3><div class="row">${DAYS.map((d, i) => `<label class="row small"><input type="checkbox" style="width:auto" data-day="${i + 1}" ${s.days.includes(i + 1) ? "checked" : ""}>${d}</label>`).join("")}</div>
    <h3>Jam (format 24 jam, pisahkan koma)</h3><input id="j_times" value="${esc(s.times.join(", "))}" placeholder="09:00, 19:30">
    <div class="row" style="margin-top:12px"><button class="btn go" id="j_save">Simpan jadwal</button><span class="muted small">${s.last_fired ? "Terakhir jalan: " + esc(s.last_fired) : ""}</span></div>
    <p class="muted small">Catatan: ini jadwal <b>produksi</b> konten. Jadwal tayang (upload) diatur Agen Distributor di fase berikutnya.</p>
  </div>`;
  let enabled = !!s.enabled;
  bindSegs(el, (_, v) => (enabled = v === "true"));
  $("#j_save").onclick = guard(async () => {
    const times = $("#j_times").value.split(",").map((t) => t.trim()).filter(Boolean).map((t) => { const m = t.match(/^(\d{1,2})[:.](\d{2})$/); if (!m || +m[1] > 23 || +m[2] > 59) throw new Error(`Jam tidak valid: ${t}`); return `${m[1].padStart(2, "0")}:${m[2]}`; });
    await api(`/api/projects/${p.id}`, { method: "PUT", body: { schedule: { enabled, times, days: [...el.querySelectorAll("[data-day]:checked")].map((x) => +x.dataset.day) } } });
    toast("Jadwal tersimpan");
  });
}

async function tabAkun(p, el) {
  const acc = await api(`/api/projects/${p.id}/accounts`);
  el.innerHTML = `<div class="card">
    <p class="muted">Satu proyek bisa punya banyak akun di banyak platform. Klik <b>Hubungkan</b> → login di halaman resmi platform → otomatis kembali ke sini. Password kamu tidak pernah disimpan, hanya token resmi. Isi dulu kredensial aplikasi di <a href="#/settings">Pengaturan → Koneksi Platform</a>.</p>
    <table><tr><th>Platform</th><th>Username</th><th>Koneksi API</th><th></th></tr>
      ${acc.map((a) => `<tr><td>${a.platform}</td><td>@${esc(a.handle)}</td><td>${a.connected ? `<span class="status s-done">Tersambung</span> <span class="small muted">${esc(a.name || "")}</span>` : ["youtube", "instagram", "facebook", "tiktok"].includes(a.platform) ? '<span class="status">Belum</span>' : '<span class="small muted">upload otomatis belum didukung</span>'}</td>
        <td class="row">${["youtube", "instagram", "facebook", "tiktok"].includes(a.platform) ? `<button class="btn small ${a.connected ? "" : "go"}" data-conn="${a.id}">${a.connected ? "Hubungkan ulang" : "Hubungkan"}</button>` : ""}${a.connected ? `<button class="btn small" data-disc="${a.id}">Putuskan</button>` : ""}<button class="btn small danger" data-del="${a.id}">Hapus</button></td></tr>`).join("") || `<tr><td colspan="4" class="muted">Belum ada akun.</td></tr>`}
    </table>
    <div class="row" style="margin-top:12px"><select id="a_pl" style="width:160px">${META.platforms.map((x) => `<option>${x}</option>`).join("")}</select><input id="a_h" placeholder="@username" style="width:220px"><button class="btn go" id="a_add">Tambah akun</button></div>
  </div>`;
  el.querySelectorAll("[data-del]").forEach((b) => b.onclick = guard(async () => { await api(`/api/accounts/${b.dataset.del}`, { method: "DELETE" }); tabAkun(p, el); loadProjects(); }));
  $("#a_add").onclick = guard(async () => { await post(`/api/projects/${p.id}/accounts`, { platform: $("#a_pl").value, handle: $("#a_h").value }); tabAkun(p, el); loadProjects(); });
  el.querySelectorAll("[data-conn]").forEach((b) => b.onclick = guard(async () => { const r = await post(`/api/accounts/${b.dataset.conn}/connect`); location.href = r.url; }));
  el.querySelectorAll("[data-disc]").forEach((b) => b.onclick = guard(async () => { if (!confirm("Putuskan akun ini? Token dihapus dari laptop.")) return; await post(`/api/accounts/${b.dataset.disc}/disconnect`); tabAkun(p, el); }));
}

// ---------- Jadwal tayang (antrean posting) ----------
const POST_ST = { approval: "Menunggu persetujuan", scheduled: "Terjadwal", posting: "Mengupload…", posted: "Terposting", failed: "Gagal", cancelled: "Dibatalkan" };
const POST_CLS = { approval: "waiting", scheduled: "queued", posting: "working", posted: "done", failed: "failed", cancelled: "stopped" };
async function tabTayang(p, el) {
  const rows = await api(`/api/projects/${p.id}/posts`);
  const info = await api("/api/oauth-info");
  const c = p.config;
  el.innerHTML = `<div class="card"><h2 style="margin-top:0">Smart Timing</h2>
      <p class="muted small">Konten yang disetujui di tahap Upload otomatis dijadwalkan ke jam ramai berikutnya yang masih kosong untuk tiap akun. Jam default (WIB) adalah pola umum audiens Indonesia — ganti sesuai data akunmu. Mesin harus <b>Jalan</b> dan laptop menyala saat jam tayang.</p>
      <div class="grid2">${["tiktok", "instagram", "youtube", "facebook"].map((pl) => `<div class="field"><label>${pl}</label><input data-slot="${pl}" value="${esc((c.post_slots?.[pl] || info.slots[pl]).join(", "))}"></div>`).join("")}</div>
      <div class="toggle-row"><div><b>Posting langsung</b><div class="muted small">Abaikan Smart Timing: posting ±1 menit setelah disetujui.</div></div>${seg("post_now", String(!!c.post_now), [["false", "Pakai jadwal"], ["true", "Langsung"]])}</div>
      <button class="btn go" id="sl_save">Simpan jam tayang</button></div>
    <div class="card"><h2 style="margin-top:0">Antrean tayang</h2>
    ${rows.length ? `<table><tr><th>Jadwal</th><th>Platform</th><th>Konten</th><th>Status</th><th></th></tr>
      ${rows.map((r) => `<tr><td><input type="datetime-local" data-time="${r.id}" value="${r.scheduled_at.slice(0, 16)}" style="width:190px" ${["posted", "posting"].includes(r.status) ? "disabled" : ""}></td>
        <td>${r.platform}<div class="small muted">@${esc(r.handle || "?")}</div></td><td>${esc(r.topic || "#" + r.run_id)}<div class="small muted">${esc(r.caption.slice(0, 70))}…</div></td>
        <td><span class="status s-${POST_CLS[r.status]}">${POST_ST[r.status] || r.status}</span>${r.url ? `<div><a class="small" href="${esc(r.url)}" target="_blank">buka</a></div>` : ""}${r.error ? `<div class="small" style="color:${r.status === "posted" ? "var(--amber)" : "var(--red)"}">${esc(r.error.slice(0, 160))}</div>` : ""}</td>
        <td class="row">${["scheduled", "failed", "approval"].includes(r.status) ? `<button class="btn small" data-pa="now" data-id="${r.id}">Posting sekarang</button>` : ""}${r.status === "failed" ? `<button class="btn small" data-pa="retry" data-id="${r.id}">Coba lagi</button>` : ""}${["scheduled", "approval", "failed"].includes(r.status) ? `<button class="btn small danger" data-pa="cancel" data-id="${r.id}">Batal</button>` : ""}</td></tr>`).join("")}</table>`
      : `<div class="empty">Belum ada postingan. Konten masuk ke sini setelah tahap <b>Upload & Jadwal</b> disetujui.</div>`}</div>`;
  let postNow = !!c.post_now;
  bindSegs(el, (_, v) => (postNow = v === "true"));
  $("#sl_save").onclick = guard(async () => {
    const slots = {};
    el.querySelectorAll("[data-slot]").forEach((i) => { slots[i.dataset.slot] = i.value.split(",").map((t) => t.trim()).filter((t) => /^\d{1,2}:\d{2}$/.test(t)).map((t) => t.padStart(5, "0")); });
    await api(`/api/projects/${p.id}`, { method: "PUT", body: { config: { post_slots: slots, post_now: postNow } } }); toast("Jam tayang tersimpan");
  });
  el.querySelectorAll("[data-pa]").forEach((b) => b.onclick = guard(async () => {
    if (b.dataset.pa === "now" && !confirm("Posting sekarang ke akun asli? Ini akan tampil di publik (sesuai izin aplikasi).")) return;
    await post(`/api/posts/${b.dataset.id}`, { action: b.dataset.pa }); tabTayang(p, el);
  }));
  el.querySelectorAll("[data-time]").forEach((i) => i.onchange = guard(async () => { await post(`/api/posts/${i.dataset.time}`, { action: "time", at: i.value }); toast("Jadwal diubah"); }));
}

// ---------- Agen 8 · Komentar ----------
const CM_ST = { new: "Baru", approval: "Perlu kamu", ready: "Siap kirim", replied: "Dibalas", ignored: "Diabaikan", failed: "Gagal" };
const CM_CLS = { new: "queued", approval: "waiting", ready: "working", replied: "done", ignored: "stopped", failed: "failed" };
let cmFilter = "approval";
async function tabKomentar(p, el) {
  const rows = await api(`/api/projects/${p.id}/comments`);
  const count = (s) => rows.filter((r) => r.status === s).length;
  const list = cmFilter ? rows.filter((r) => r.status === cmFilter) : rows;
  el.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between"><div><h2 style="margin:0">Balas Komentar</h2>
      <div class="muted small">Mode: <b>${{ off: "Mati", manual: "Manual", hybrid: "AI + cek kamu", auto: "Full AI" }[p.config.reply_mode]}</b> (ubah di Mode & Toggle). Komentar yang sudah kamu balas langsung di aplikasi tidak ditarik lagi.</div></div>
      <button class="btn go" id="cm_pull">Tarik komentar sekarang</button></div>
    <div class="row" style="margin-top:10px">${[["approval", "Perlu kamu"], ["new", "Baru"], ["failed", "Gagal"], ["replied", "Dibalas"], ["ignored", "Diabaikan"], ["", "Semua"]].map(([k, l]) => `<button class="btn small ${cmFilter === k ? "go" : ""}" data-cf="${k}">${l}${k ? " (" + count(k) + ")" : ""}</button>`).join("")}</div></div>
    <div class="card">${list.length ? list.map((c) => `<div class="cm" style="border-bottom:1px solid var(--line);padding:12px 0">
        <div class="row" style="justify-content:space-between"><div><b>@${esc(c.author)}</b> <span class="muted small">· ${c.platform} · ${esc((c.at || "").slice(0, 16).replace("T", " "))} · ${esc(c.media_title || "")}</span></div>
          <span class="status s-${CM_CLS[c.status]}">${CM_ST[c.status] || c.status}${c.kategori ? " · " + esc(c.kategori) : ""}</span></div>
        <div style="margin:6px 0">${esc(c.text)}</div>
        ${["replied", "ignored"].includes(c.status) ? (c.reply ? `<div class="small muted">Balasan: ${esc(c.reply)}</div>` : "") : `
          <textarea data-cr="${c.id}" style="min-height:60px" placeholder="Tulis balasan…">${esc(c.reply)}</textarea>
          ${c.error ? `<div class="small" style="color:var(--red)">${esc(c.error)}</div>` : ""}
          <div class="row" style="margin-top:6px"><button class="btn small go" data-ca="send" data-id="${c.id}">Kirim balasan</button><button class="btn small" data-ca="redraft" data-id="${c.id}">AI susun ulang</button><button class="btn small" data-ca="ignore" data-id="${c.id}">Abaikan</button></div>`}
      </div>`).join("") : `<div class="empty">Tidak ada komentar di sini. Klik <b>Tarik komentar sekarang</b>.</div>`}</div>`;
  el.querySelectorAll("[data-cf]").forEach((b) => b.onclick = () => { cmFilter = b.dataset.cf; tabKomentar(p, el); });
  $("#cm_pull").onclick = guard(async () => {
    $("#cm_pull").textContent = "Menarik & menyusun balasan…"; $("#cm_pull").disabled = true;
    const r = await post(`/api/projects/${p.id}/comments/pull`);
    const err = r.hasil.filter((x) => x.error);
    toast(`${r.hasil.reduce((s, x) => s + (x.baru || 0), 0)} komentar baru, ${r.draf} balasan disusun AI${err.length ? " · " + err.map((x) => x.platform + ": " + x.error).join(" | ") : ""}`, !!err.length);
    cmFilter = "approval"; tabKomentar(p, el);
  });
  el.querySelectorAll("[data-ca]").forEach((b) => b.onclick = guard(async () => {
    const id = b.dataset.id, reply = el.querySelector(`[data-cr="${id}"]`)?.value;
    if (b.dataset.ca === "send" && !confirm("Kirim balasan ini ke publik?")) return;
    b.disabled = true;
    await post(`/api/comments/${id}`, { action: b.dataset.ca, reply });
    toast({ send: "Balasan terkirim", ignore: "Diabaikan", redraft: "Balasan baru disusun" }[b.dataset.ca]); tabKomentar(p, el);
  }));
}

// ---------- Agen 7 · Analis ----------
const fmt = (n) => Number(n || 0).toLocaleString("id-ID");
async function tabAnalis(p, el) {
  const { media, reports } = await api(`/api/projects/${p.id}/analytics`);
  const r = reports[0]?.content;
  const tot = media.reduce((a, m) => ({ v: a.v + m.views, l: a.l + m.likes, c: a.c + m.comments, s: a.s + m.shares + m.saves }), { v: 0, l: 0, c: 0, s: 0 });
  const L = (t, a) => (a?.length ? `<h3>${t}</h3><ul>${a.map((x) => `<li>${esc(typeof x === "string" ? x : Object.values(x).join(" — "))}</li>`).join("")}</ul>` : "");
  el.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between"><div><h2 style="margin:0">Analis & Auditor</h2>
      <div class="muted small">Data ditarik dari semua video akun yang tersambung (bukan cuma yang diupload dari sini). Otomatis tiap 3 jam saat mesin Jalan.</div></div>
      <div class="row"><button class="btn" id="an_pull">Tarik data sekarang</button><button class="btn go" id="an_rep">Buat laporan AI</button></div></div>
    <div class="kv" style="margin-top:12px;grid-template-columns:repeat(4,1fr)"><div><div class="muted small">Total views</div><b style="font-size:22px">${fmt(tot.v)}</b></div><div><div class="muted small">Like</div><b style="font-size:22px">${fmt(tot.l)}</b></div><div><div class="muted small">Komentar</div><b style="font-size:22px">${fmt(tot.c)}</b></div><div><div class="muted small">Share + simpan</div><b style="font-size:22px">${fmt(tot.s)}</b></div></div></div>
    ${r ? `<div class="card"><h2 style="margin-top:0">Laporan terbaru <span class="muted small">${esc(reports[0].created_at)}</span></h2><p>${esc(r.ringkasan || "")}</p>
      ${L("Yang berhasil", r.yang_berhasil)}${L("Yang kurang", r.yang_kurang)}${L("Audit", r.audit)}${L("Rekomendasi minggu ini", r.rekomendasi)}${L("Ide berikutnya (berdasarkan data)", r.ide_berikutnya)}
      ${r.ide_berikutnya?.length ? `<div class="row" style="margin-top:8px">${r.ide_berikutnya.slice(0, 5).map((x, i) => `<button class="btn small" data-idea="${i}">+ Buat konten: ${esc(x.judul.slice(0, 40))}</button>`).join("")}</div>` : ""}</div>` : ""}
    <div class="card"><h2 style="margin-top:0">Video</h2>${media.length ? `<table><tr><th>Video</th><th>Tayang</th><th>Views</th><th>Like</th><th>Komen</th><th>Share/Simpan</th><th>ER</th></tr>
      ${media.map((m) => `<tr><td><a href="${esc(m.url)}" target="_blank">${esc(m.title || m.remote_id)}</a><div class="small muted">${m.platform} · @${esc(m.handle)}${m.privacy && m.privacy !== "public" ? " · " + m.privacy : ""}</div></td>
        <td class="small">${esc((m.published_at || "").slice(0, 10))}</td><td>${fmt(m.views)}${m.views_kemarin != null && m.views > m.views_kemarin ? `<div class="small" style="color:var(--green)">+${fmt(m.views - m.views_kemarin)} 24j</div>` : ""}</td>
        <td>${fmt(m.likes)}</td><td>${fmt(m.comments)}</td><td>${fmt(m.shares + m.saves)}</td><td>${m.views ? (((m.likes + m.comments + m.shares + m.saves) / m.views) * 100).toFixed(1) + "%" : "—"}</td></tr>`).join("")}</table>`
      : `<div class="empty">Belum ada data. Klik <b>Tarik data sekarang</b>.</div>`}</div>`;
  $("#an_pull").onclick = guard(async () => {
    $("#an_pull").textContent = "Menarik…"; $("#an_pull").disabled = true;
    const x = await post(`/api/projects/${p.id}/analytics/pull`);
    const err = x.hasil.filter((h) => h.error);
    toast(x.hasil.map((h) => `${h.platform}: ${h.error ? "gagal — " + h.error : h.video + " video"}`).join(" · ") || "Belum ada akun tersambung", !!err.length); tabAnalis(p, el);
  });
  $("#an_rep").onclick = guard(async () => { $("#an_rep").textContent = "AI menganalisis…"; $("#an_rep").disabled = true; await post(`/api/projects/${p.id}/analytics/report`); toast("Laporan selesai"); tabAnalis(p, el); });
  el.querySelectorAll("[data-idea]").forEach((b) => b.onclick = guard(async () => {
    const idea = r.ide_berikutnya[Number(b.dataset.idea)];
    await post(`/api/projects/${p.id}/runs`, { topic: idea.judul }); toast("Konten baru dibuat — tekan Mulai di atas kalau mesin belum jalan");
  }));
}

// ---------- Detail konten ----------
let openRunId = null;
async function openRun(id) {
  openRunId = id;
  const { run: r, outputs, logs } = await api(`/api/runs/${id}`);
  const byStage = {}; for (const o of outputs) (byStage[o.stage] ||= []).push(o);
  const curIdx = META.stages.findIndex((s) => s.id === r.stage);
  const viewStage = openRun.view && byStage[openRun.view] ? openRun.view : r.stage;
  const vers = byStage[viewStage] || [];
  const latest = vers.at(-1);
  const isCur = viewStage === r.stage;
  const canDecide = isCur && r.status === "waiting";
  openModal(`
    <div class="row"><div><h1>${esc(r.topic || "Konten #" + r.id)}</h1><div class="muted small">Konten #${r.id} · ${statusPill(r.status)} · ${esc(r.note)}</div></div><span class="spacer"></span><button class="btn" id="rClose">Tutup</button></div>
    <div class="stepper">${META.stages.map((s, i) => `<div class="step ${i < curIdx || r.status === "done" ? "done" : ""} ${s.id === viewStage ? "cur" : ""}" data-step="${s.id}"><b>${s.name}</b>${byStage[s.id] ? `${byStage[s.id].length} versi` : i === curIdx ? STATUS[r.status] : "—"}</div>`).join("")}</div>
    <div class="card">
      <div class="row"><h2 style="margin:0">${stageName(viewStage)}</h2>${latest ? `<span class="pill small">v${latest.version} · ${latest.source === "ai" ? "AI" : latest.source} · ${{ draft: "draf", approved: "disetujui", rejected: "ditolak" }[latest.status]}</span>` : ""}<span class="spacer"></span>
        ${vers.length > 1 ? `<select id="rVer" style="width:auto">${vers.map((o) => `<option value="${o.version}" ${o === latest ? "selected" : ""}>Versi ${o.version}</option>`).join("")}</select>` : ""}</div>
      <div id="rOut" style="margin-top:12px">${latest ? renderOutput(viewStage, latest.content) : `<div class="muted">Belum ada hasil di tahap ini.</div>`}</div>
    </div>
    <div class="row">
      ${canDecide && latest && latest.status === "draft" ? `<button class="btn go" id="rApprove">✓ Setujui & lanjut</button>` : ""}
      ${canDecide ? `<button class="btn" id="rManual">${latest && latest.status === "draft" ? "Edit" : "Isi manual"}</button>` : ""}
      ${latest || (canDecide && !["take", "upload"].includes(viewStage)) ? `<button class="btn ${viewStage === "editing" ? "go" : ""}" id="rRegen">${viewStage === "editing" ? "✎ Revisi editing" : "↻ Generate ulang"}</button>` : ""}
      ${canDecide && !latest && !["take", "upload"].includes(viewStage) ? `<button class="btn" id="rAI">Minta AI kerjakan</button>` : ""}
      <span class="spacer"></span>
      ${r.status === "failed" ? `<button class="btn" data-act="retry">Coba lagi</button>` : ""}
      ${["stopped"].includes(r.status) ? `<button class="btn" data-act="resume">Lanjutkan</button>` : ""}
      ${["queued", "waiting", "working", "failed"].includes(r.status) ? `<button class="btn danger" data-act="stop">Hentikan konten ini</button>` : ""}
      <button class="btn danger small" id="rDel">Hapus</button>
    </div>
    <h3>Log</h3><div class="log">${logs.map((l) => `<div class="${l.level}">${l.at.slice(11, 19)} · ${esc(l.msg)}</div>`).join("") || "—"}</div>`);
  $("#rClose").onclick = () => { closeModal(); openRunId = null; openRun.view = null; route(); };
  document.querySelectorAll("[data-step]").forEach((s) => s.onclick = () => { openRun.view = s.dataset.step; openRun(id); });
  $("#rVer") && ($("#rVer").onchange = (e) => { const o = vers.find((v) => v.version === +e.target.value); $("#rOut").innerHTML = renderOutput(viewStage, o.content); });
  $("#rApprove") && ($("#rApprove").onclick = guard(async () => { await post(`/api/runs/${id}/approve`); openRun.view = null; toast("Disetujui — lanjut ke tahap berikutnya"); openRun(id); }));
  $("#rManual") && ($("#rManual").onclick = () => manualForm(r, viewStage, latest));
  $("#rRegen") && ($("#rRegen").onclick = () => regenForm(r, viewStage));
  if (["take", "editing"].includes(viewStage)) subtitleRefCard(r, viewStage);
  const ptimes = document.querySelectorAll("#rOut [data-ptime]");
  ptimes.forEach((i) => (i.onchange = guard(async () => { await post(`/api/posts/${i.dataset.ptime}`, { action: "time", at: i.value }); toast("Jadwal diubah"); })));
  if (ptimes.length) api(`/api/projects/${r.project_id}/posts`).then((rows) => { const m = new Map(rows.map((x) => [String(x.id), x])); ptimes.forEach((i) => { const x = m.get(i.dataset.ptime); if (x && document.activeElement !== i) i.value = x.scheduled_at.slice(0, 16); }); }).catch(() => {});
  if (viewStage === "take" && latest && !latest.content?.ai_video) videoPathCard(r, latest.content);
  $("#rAI") && ($("#rAI").onclick = guard(async () => { await post(`/api/runs/${id}/action`, { action: "ai" }); toast("Dimasukkan ke antrean AI"); openRun(id); }));
  document.querySelectorAll("[data-act]").forEach((b) => b.onclick = guard(async () => { await post(`/api/runs/${id}/action`, { action: b.dataset.act }); openRun(id); }));
  $("#rDel").onclick = guard(async () => { if (!confirm("Hapus konten ini dari database? (file hasil di folder tetap ada)")) return; await api(`/api/runs/${id}`, { method: "DELETE" }); closeModal(); route(); });
}

function regenForm(r, stage) {
  if (stage === "editing") return revisionForm(r);
  const box = document.createElement("div");
  box.className = "card";
  box.innerHTML = `<h3 style="margin-top:0">Generate ulang — ${stageName(stage)}</h3>
    <div class="field"><label>Apa yang kurang? (opsional)</label><div class="hint">Tulis kekurangannya saja — AI hanya memperbaiki itu. Kosongkan untuk sudut pandang baru total.</div><textarea id="rg_fb" placeholder="mis. hook kurang nyakit, terlalu formal, kepanjangan"></textarea></div>
    <div class="row"><button class="btn go" id="rg_ok">Generate ulang</button></div>`;
  $("#rOut").after(box);
  $("#rg_ok").onclick = guard(async () => { await post(`/api/runs/${r.id}/regenerate`, { stage, feedback: $("#rg_fb").value }); openRun.view = null; toast("Masuk antrean generate ulang"); openRun(r.id); });
}

// Ganti path video take (salah tempel) → editing diulang otomatis
function videoPathCard(r, c) {
  document.querySelector("#vidPathBox")?.remove();
  const box = document.createElement("div"); box.className = "card subref"; box.id = "vidPathBox";
  box.innerHTML = `<h3 style="margin:0 0 6px">Ganti file video</h3><p class="small muted">Salah path / mau pakai rekaman lain? Tempel path baru (klik kanan file → Copy as path). Editing langsung diulang, tahap lain tidak perlu diulang.</p>
    <div class="field"><label>Video / folder footage</label><input id="vpNew" value="${esc(c.video_path || "")}"></div><div class="field"><label>Audio VO (opsional, untuk konten voice-over)</label><input id="vpAud" placeholder="kosongkan kalau suara dari video" value="${esc(c.audio_path || "")}"></div><button class="btn go small" id="vpSave">Simpan & edit ulang</button>`;
  $("#rOut").after(box);
  $("#vpSave").onclick = guard(async () => { const x = await post(`/api/runs/${r.id}/video`, { path: $("#vpNew").value, audio: $("#vpAud").value }); toast(x.rerun ? "Path diganti — editing diulang" : "Path video diganti"); openRun.view = null; openRun(r.id); });
}

// Subtitle acuan: SRT dari video (bertimestamp) + naskah asli → tahu mana baris yang salah/diulang, dipotong
function subtitleRefCard(r, viewStage) {
  document.querySelector("#subRefBox")?.remove();
  const has = (r.subtitle_ref || "").trim(), hasN = (r.naskah_ref || "").trim();
  const box = document.createElement("div");
  box.className = "card subref"; box.id = "subRefBox";
  box.innerHTML = `<div class="row" style="justify-content:space-between"><h3 style="margin:0">Subtitle & naskah acuan <span class="small muted">(opsional)</span></h3>${has || hasN ? `<span class="status s-done">dipakai</span>` : `<span class="status s-stopped">belum ada</span>`}</div>
    <p class="small muted">1) Upload <b>.srt</b> dari video lo (mis. auto-caption CapCut, dari video MENTAH yang sama). Baris yang cuma awal kalimat lalu diulang lengkap (false start), atau diulang (take ulang), otomatis dibuang — yang dipakai take terakhir yang lengkap. 2) Tempel <b>naskah asli</b> (opsional): ejaan subtitle ikut naskah, dan omongan di luar naskah ikut dipotong.</p>
    <div class="row" style="margin-bottom:8px"><label class="btn small" style="cursor:pointer">📄 Pilih file .srt / .txt<input type="file" id="srFile" accept=".srt,.txt,.vtt" style="display:none"></label><span class="small muted" id="srName"></span></div>
    <label class="small"><b>Subtitle / SRT video</b></label>
    <textarea id="srText" style="min-height:100px" placeholder="tempel isi .srt di sini…">${esc(has)}</textarea>
    <label class="small" style="margin-top:8px;display:block"><b>Naskah asli</b> <span class="muted">(kalimat yang benar)</span></label>
    <textarea id="srNaskah" style="min-height:80px" placeholder="anak gua lahir hari Selasa, dan hari Kamis gua udah masuk kerja…">${esc(hasN)}</textarea>
    <div id="srCheck" class="small" style="margin-top:8px"></div>
    <div class="row" style="margin-top:8px"><button class="btn small" id="srTest">Cek mana yang salah</button><button class="btn go small" id="srSave">Simpan</button>${has || hasN ? `<button class="btn small" id="srClear">Hapus</button>` : ""}${viewStage === "editing" ? `<button class="btn small" id="srRender">Simpan & render ulang</button>` : ""}</div>`;
  $("#rOut").after(box);
  const show = (cues) => { $("#srCheck").innerHTML = !cues ? `<span class="muted">Bukan SRT bertimestamp — dipakai sebagai teks acuan ejaan saja.</span>` : `<b>${cues.filter((c) => !c.keep).length} baris dibuang</b> dari ${cues.length}<div style="max-height:220px;overflow:auto;margin-top:4px">${cues.map((c) => `<div style="${c.keep ? "" : "color:#f08a7a;text-decoration:line-through"}">${c.keep ? "✓" : "✗"} ${c.s.toFixed(1)}s · ${esc(c.text)}${c.keep ? "" : ` <span class="muted" style="text-decoration:none">— ${esc(c.why)}</span>`}</div>`).join("")}</div>`; };
  $("#srFile").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; $("#srName").textContent = f.name; $("#srText").value = await f.text(); $("#srTest").click(); };
  $("#srTest").onclick = guard(async () => show((await post("/api/subtitle/check", { text: $("#srText").value, naskah: $("#srNaskah").value })).cues));
  const save = async () => { const x = await post(`/api/runs/${r.id}/subtitle`, { text: $("#srText").value, naskah: $("#srNaskah").value }); toast("Subtitle & naskah acuan tersimpan"); return x; };
  $("#srSave").onclick = guard(async () => { await save(); openRun(r.id); });
  $("#srClear") && ($("#srClear").onclick = guard(async () => { await post(`/api/runs/${r.id}/subtitle`, { clear: true }); toast("Acuan dihapus"); openRun(r.id); }));
  $("#srRender") && ($("#srRender").onclick = guard(async () => { await save(); await post(`/api/runs/${r.id}/regenerate`, { stage: "editing", feedback: "Render ulang memakai SRT & naskah acuan (baris salah/diulang dipotong, ejaan ikut naskah)." }); openRun.view = null; toast("Render ulang masuk antrean"); openRun(r.id); }));
  if (has) $("#srTest").click();
}

// Revisi editing: catatan bebas + penanda detik dari video + contoh cepat
function revisionForm(r) {
  document.querySelector("#revBox")?.remove();
  const box = document.createElement("div");
  box.className = "card"; box.id = "revBox";
  const chips = ["Buang bagian detik … sampai …", "Subtitle lebih besar", "Ganti font jadi tulisan tangan", "Subtitle pindah ke tengah", "Pakai gaya Hype / komedi", "Grading lebih terang & hangat", "Tambah teks \"…\" di detik …", "Kata \"…\" di subtitle salah, harusnya \"…\"", "Matikan backsound", "Backsound lebih pelan", "Kamera punch-in di kata penting", "Tambah progress bar & ikon", "Hapus teks 3D", "Ganti teks cover jadi \"…\"", "Cover pakai frame detik …"];
  box.innerHTML = `<h3 style="margin-top:0">Revisi editing → render versi baru</h3>
    <p class="small muted">Tulis apa saja yang mau diubah, pakai detik dari video di atas. Boleh banyak sekaligus, satu per baris. AI menerjemahkan jadi perintah edit — versi lama tidak ditimpa (hasil baru jadi _v2, _v3…). Revisi sebelumnya tetap dipertahankan.</p>
    <div class="row" style="margin-bottom:8px"><button class="btn small" id="rvTime">⏱ Sisipkan detik video sekarang</button><span class="small muted" id="rvNow"></span></div>
    <textarea id="rvText" style="min-height:140px" placeholder="Contoh:&#10;detik 3.2–5.0 buang, ada kata dobel&#10;subtitle terlalu kecil, pakai gaya pop satu kata&#10;di detik 12 tambah teks &quot;JANGAN DITIRU&quot; animasi slam di atas&#10;kata &quot;mancink&quot; harusnya &quot;mancing&quot;&#10;backsound lebih pelan, mood harapan"></textarea>
    <div class="chips" style="display:flex;flex-wrap:wrap;gap:6px;margin:10px 0">${chips.map((c) => `<button class="btn small chip" data-chip="${esc(c)}">+ ${esc(c)}</button>`).join("")}</div>
    <div class="row"><button class="btn go" id="rvOk">Render revisi</button><span class="small muted">±2–6 menit tergantung panjang video</span></div>`;
  $("#rOut").after(box);
  const vid = $("#rOut video");
  const ta = $("#rvText");
  const ins = (s) => { const p = ta.selectionStart ?? ta.value.length; ta.value = ta.value.slice(0, p) + s + ta.value.slice(p); ta.focus(); ta.selectionStart = ta.selectionEnd = p + s.length; };
  if (vid) vid.ontimeupdate = () => ($("#rvNow").textContent = `posisi video: ${vid.currentTime.toFixed(1)} dtk`);
  $("#rvTime").onclick = () => ins(vid ? `detik ${vid.currentTime.toFixed(1)} ` : "detik … ");
  box.querySelectorAll("[data-chip]").forEach((b) => (b.onclick = () => ins((ta.value && !ta.value.endsWith("\n") ? "\n" : "") + b.dataset.chip)));
  $("#rvOk").onclick = guard(async () => {
    if (!ta.value.trim()) return toast("Tulis dulu bagian yang mau direvisi", true);
    await post(`/api/runs/${r.id}/regenerate`, { stage: "editing", feedback: ta.value.trim() });
    openRun.view = null; toast("Revisi masuk antrean render"); openRun(r.id);
  });
  ta.focus();
}

// Form manual / edit per tahap (ramah orang awam, bukan JSON)
function manualForm(r, stage, latest) {
  const c = latest?.content || {};
  const F = {
    riset: () => `<div class="field"><label>Judul / topik</label><input id="m_a" value="${esc(c.ideas?.[c.pilihan ?? 0]?.judul || r.topic)}"></div>
                  <div class="field"><label>Angle (sudut pandang)</label><input id="m_b" value="${esc(c.ideas?.[c.pilihan ?? 0]?.angle || "")}"></div>
                  <div class="field"><label>Hook (3 detik pertama)</label><input id="m_c" value="${esc(c.ideas?.[c.pilihan ?? 0]?.hooks?.[0]?.teks || "")}"></div>`,
    naskah: () => `<div class="field"><label>Judul</label><input id="m_a" value="${esc(c.judul || r.topic)}"></div>
                   <div class="field"><label>Naskah (satu kalimat per baris; baris pertama = hook)</label><textarea id="m_b" style="min-height:260px">${esc((c.baris || []).map((b) => b.teks).join("\n"))}</textarea></div>`,
    take: () => `<div class="field"><label>Path file video rekaman</label><div class="hint">Klik kanan file di File Explorer → "Copy as path", lalu tempel di sini.</div><input id="m_a" placeholder='D:\\rekaman\\video1.mov' value="${esc(c.video_path || "")}"></div>
      <div class="field"><label>Audio VO (opsional)</label><div class="hint">Untuk konten voice-over: isi file suara (.mp3 / .wav / .m4a). Kolom video di atas boleh satu file footage atau satu FOLDER berisi banyak klip — diurutkan sesuai nama file dan diulang kalau lebih pendek dari VO. Folder footage yang berisi file audio otomatis dianggap VO.</div><input id="m_b" placeholder='D:\\rekaman\\vo.mp3' value="${esc(c.audio_path || "")}"></div>`,
    editing: () => `<div class="field"><label>Path video final (kalau kamu edit sendiri)</label><input id="m_a" value="${esc(c.video_final || "")}"></div><div class="field"><label>Path cover</label><input id="m_b" value="${esc(c.cover || "")}"></div>`,
    seo: () => (META.stages && (Object.keys(c.platform || {}).length ? Object.keys(c.platform) : ["tiktok", "instagram"])).map((pl, i) =>
      `<h3>${pl}</h3><div class="field"><label>Caption</label><textarea data-pl="${pl}" class="m_cap">${esc(c.platform?.[pl]?.caption || "")}</textarea></div><div class="field"><label>Hashtag (pisah spasi)</label><input data-pl="${pl}" class="m_tag" value="${esc((c.platform?.[pl]?.hashtag || []).join(" "))}"></div>`).join("") +
      `<div class="field"><label>Pinned comment</label><input id="m_pin" value="${esc(c.pinned_comment || "")}"></div>`,
    upload: () => `<div class="field"><label>Link postingan (satu per baris)</label><textarea id="m_a">${esc((c.links || []).join("\n"))}</textarea></div>`,
  };
  const box = document.createElement("div");
  box.className = "card";
  box.innerHTML = `<h3 style="margin-top:0">${latest?.status === "draft" ? "Edit" : "Isi manual"} — ${stageName(stage)}</h3>${F[stage]()}<div class="row"><button class="btn go" id="m_ok">Simpan & lanjut</button></div>`;
  $("#rOut").after(box);
  $("#m_ok").onclick = guard(async () => {
    const v = (s) => $(s)?.value?.trim() || "";
    let content;
    if (stage === "riset") {
      const ideas = (c.ideas || [{}]).map((x) => ({ ...x }));
      const i = c.pilihan ?? 0; ideas[i] = { ...ideas[i], judul: v("#m_a"), angle: v("#m_b"), hooks: [{ teks: v("#m_c"), skor: ideas[i]?.hooks?.[0]?.skor || "-", pemicu: "manual", alasan: "" }, ...(ideas[i]?.hooks || []).slice(1)] };
      content = { ...c, ideas, pilihan: i };
    } else if (stage === "naskah") {
      const lines = v("#m_b").split("\n").map((s) => s.trim()).filter(Boolean);
      const old = c.baris || [];
      const baris = lines.map((t, i) => ({ ...(old[i] || {}), bagian: old[i]?.bagian || (i ? "cerita" : "hook"), teks: t }));
      const words = lines.join(" ").split(/\s+/).filter(Boolean).length;
      content = { ...c, judul: v("#m_a"), hook: lines[0] || "", baris, teleprompter: lines.join("\n"), jumlah_kata: words };
    } else if (stage === "take") { if (!v("#m_a")) throw new Error("Isi path video"); content = { video_path: v("#m_a").replace(/^"|"$/g, "") }; const au = String(v("#m_b") || "").replace(/^"|"$/g, "").trim(); if (au) content.audio_path = au; }
    else if (stage === "editing") content = { ...c, video_final: v("#m_a").replace(/^"|"$/g, ""), cover: v("#m_b").replace(/^"|"$/g, "") };
    else if (stage === "seo") {
      const platform = {};
      document.querySelectorAll(".m_cap").forEach((t) => (platform[t.dataset.pl] = { ...(c.platform?.[t.dataset.pl] || {}), caption: t.value.trim() }));
      document.querySelectorAll(".m_tag").forEach((t) => (platform[t.dataset.pl].hashtag = t.value.split(/\s+/).filter(Boolean)));
      content = { ...c, platform, pinned_comment: v("#m_pin") };
    } else content = { links: v("#m_a").split("\n").map((s) => s.trim()).filter(Boolean) };
    const isEdit = latest?.status === "draft";
    await post(`/api/runs/${r.id}/${isEdit ? "approve" : "manual"}`, { content });
    openRun.view = null; toast("Tersimpan — lanjut ke tahap berikutnya"); openRun(r.id);
  });
}

const fileUrl = (p) => `/api/file?path=${encodeURIComponent(p)}`;
function renderOutput(stage, c) {
  if (stage === "riset") return `
    ${c.tren?.length ? `<h3>Tren</h3><ul>${c.tren.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
    ${c.pesaing?.length ? `<h3>Pesaing</h3><ul>${c.pesaing.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
    <h3>Ide & Hook Matrix</h3>
    ${(c.ideas || []).map((i, n) => `<div class="idea ${n === c.pilihan ? "pick" : ""}"><b>${n === c.pilihan ? "★ " : ""}${esc(i.judul)}</b>
      <div class="small muted">Angle: ${esc(i.angle)} · Gap: ${esc(i.gap)} · Emosi: ${esc(i.emosi)}</div>
      ${(i.hooks || []).map((h) => `<div class="hook"><span class="score">${esc(h.skor)}/10</span><div>“${esc(h.teks)}”<div class="small muted">${esc(h.pemicu)} — ${esc(h.alasan)}</div></div></div>`).join("")}</div>`).join("")}
    ${c.alasan_pilihan ? `<div class="note">Dipilih: ${esc(c.alasan_pilihan)}</div>` : ""}`;
  if (stage === "naskah") {
    const g = c.guidebook || {};
    return `<div class="row small muted">${c.jumlah_kata ?? "?"} kata · ±${c.perkiraan_durasi ?? "?"} detik${c.batas_kata ? ` · batas ${c.batas_kata} kata` : ""}</div>
      <h3>Hook</h3><div><b>${esc(c.hook)}</b></div>
      <h3>Naskah</h3><table>${(c.baris || []).map((b) => `<tr><td class="small muted" style="width:80px">${esc(b.bagian)}</td><td>${esc(b.teks)}</td><td class="small muted">${esc(b.visual || "")}</td></tr>`).join("")}</table>
      ${c.cta ? `<p><b>CTA:</b> ${esc(c.cta)}</p>` : ""}
      ${Object.keys(g).length ? `<h3>Guidebook editing</h3><div class="kv">${Object.entries(g).map(([k, v]) => `<div>${esc(k.replace(/_/g, " "))}</div><div>${esc(typeof v === "string" ? v : Array.isArray(v) ? v.map((x) => typeof x === "string" ? x : Object.values(x).join(" — ")).join(" · ") : Object.entries(v).map(([a, b]) => `${a}: ${b}`).join(" · "))}</div>`).join("")}</div>` : ""}`;
  }
  if (stage === "take") return `<div class="row" style="align-items:flex-start">${c.video_path && /\.(mp4|mov|mkv|webm)$/i.test(c.video_path) ? `<video src="${fileUrl(c.video_path)}" controls></video>` : ""}
      <div class="kv">${Object.entries(c).filter(([k]) => !["video_path", "gambar", "ai_video"].includes(k)).map(([k, v]) => `<div>${esc(k.replace(/_/g, " "))}</div><div>${esc(v)}</div>`).join("")}<div>video</div><div class="small">${esc(c.video_path || "")}</div></div></div>
      ${c.gambar?.length ? `<h3>Visual tiap adegan</h3><div class="aigal">${c.gambar.map((g, i) => `<a href="${fileUrl(g)}" target="_blank"><img src="${fileUrl(g)}" title="Adegan ${i + 1}"></a>`).join("")}</div>` : ""}`;
  if (stage === "editing") return `<div class="row" style="align-items:flex-start">${c.video_final ? `<video src="${fileUrl(c.video_final)}" controls></video>` : ""}${c.cover ? `<img class="cover" src="${fileUrl(c.cover)}">` : ""}
      <div class="kv">${Object.entries(c).filter(([k]) => !["video_final", "cover"].includes(k) && !k.startsWith("_")).map(([k, v]) => `<div>${esc(k.replace(/_/g, " "))}</div><div>${esc(v)}</div>`).join("")}<div>file</div><div class="small">${esc(c.video_final || "")}</div></div></div>`;
  if (stage === "seo") return `${c.kata_kunci?.length ? `<div class="small muted">Kata kunci: ${esc(c.kata_kunci.join(", "))}</div>` : ""}
      ${Object.entries(c.platform || {}).map(([pl, v]) => `<h3>${esc(pl)}</h3>${v.judul ? `<div><b>${esc(v.judul)}</b></div>` : ""}<div class="out">${esc(v.caption)}</div><div class="small" style="color:var(--blue)">${esc((v.hashtag || []).join(" "))}</div>`).join("")}
      ${c.pinned_comment ? `<h3>Pinned comment</h3><div>${esc(c.pinned_comment)}</div>` : ""}${c.jam_posting_saran ? `<p class="small muted">Saran jam posting: ${esc(c.jam_posting_saran)}</p>` : ""}`;
  if (stage === "upload") {
    const plat = { youtube: "YouTube", instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok" };
    const posts = c.posts || [];
    return (posts.length ? `<table class="ptable"><tr><th>Platform</th><th>Akun</th><th>Jadwal tayang</th><th>Status</th></tr>${posts.map((p) => `<tr><td><b>${esc(plat[p.platform] || p.platform)}</b></td><td>${esc(p.akun || "")}</td>
        <td><input type="datetime-local" data-ptime="${p.id}" value="${esc(String(p.jadwal || "").replace(" ", "T"))}"></td><td><span class="status ${p.status === "approval" ? "s-wait" : "s-done"}">${p.status === "approval" ? "menunggu disetujui" : "masuk antrean"}</span></td></tr>`).join("")}</table>
        <p class="small muted">${esc(c.catatan || "")} Ubah jam di kolom jadwal kalau perlu, lalu klik <b>Setujui</b> supaya masuk antrean tayang. Semua jadwal juga bisa diatur di tab <b>Jadwal Tayang</b>.</p>` : "") +
      ((c.links || []).length ? `<ul>${c.links.map((l) => `<li>${/^https?:/.test(l) ? `<a href="${esc(l)}" target="_blank">${esc(l)}</a>` : esc(l)}</li>`).join("")}</ul>` : "") ||
      `<p class="muted">Belum ada jadwal. Klik <b>Generate ulang</b> supaya mesin menyusun jadwal untuk tiap akun yang tersambung.</p>`;
  }
  return `<pre class="out">${esc(JSON.stringify(c, null, 2))}</pre>`;
}

// ---------- Aktivitas ----------
async function viewActivity() {
  const logs = await api("/api/logs");
  $("#main").innerHTML = `<h1>Aktivitas</h1><div class="card log">${logs.map((l) => `<div class="${l.level}">${l.at.slice(5, 19)} · ${esc(l.project_name || "sistem")}${l.run_id ? ` #${l.run_id}` : ""} · ${esc(l.msg)}</div>`).join("") || "Belum ada aktivitas."}</div>`;
}

// ---------- Pengaturan ----------
async function viewSettings() {
  const s = await api("/api/settings");
  const f = (k, label, hint = "", type = "text") => `<div class="field"><label>${label}</label>${hint ? `<div class="hint">${hint}</div>` : ""}<input data-k="${k}" type="${type}" value="${esc(s[k])}"></div>`;
  $("#main").innerHTML = `<h1>Pengaturan</h1>
    <div class="card"><h2 style="margin-top:0">Mesin AI (umum)</h2>
      <div class="toggle-row"><div><b>Mode default</b><div class="muted small">Tiap proyek bisa memaksa mode sendiri di tab "Mode & Toggle".</div></div>${seg("compute_mode", normEngine(s.compute_mode, s), ENGINES)}</div>
      <div class="grid2" style="margin-top:12px">
        <div><h3>Lokal · Ollama</h3>${f("ollama_url", "Alamat Ollama")}${f("ollama_model", "Model", "Yang terpasang di laptop ini: qwen3:4b, qwen3.5:4b. Model lebih besar = lebih pintar tapi lebih lambat.")}</div>
        <div><h3>OpenAI · ChatGPT</h3>${f("openai_key", "API key OpenAI", "platform.openai.com → API keys", "password")}${f("openai_model", "Model OpenAI")}</div>
        <div><h3>Claude · Cloud AI</h3>${f("anthropic_key", "API key Anthropic", "console.anthropic.com → API Keys", "password")}${f("anthropic_model", "Model Claude", "claude-haiku-5-5 = paling murah · claude-sonnet-5-5 = lebih pintar · claude-opus-5-5 = paling pintar")}<div class="field"><label>Tingkat berpikir (effort)</label><div class="hint">Low = paling hemat & cepat. High = lebih teliti, lebih mahal.</div><select data-k="anthropic_effort">${[["low", "Low (paling hemat)"], ["medium", "Medium"], ["high", "High"]].map(([v, l]) => `<option value="${v}" ${(s.anthropic_effort || "low") === v ? "selected" : ""}>${l}</option>`).join("")}</select></div></div>
      </div>
      <div class="row"><button class="btn small" data-test="local">Tes Lokal</button><button class="btn small" data-test="openai">Tes OpenAI</button><button class="btn small" data-test="anthropic">Tes Claude</button><button class="btn small go" id="aiClip">Tempel API key dari clipboard</button><span id="testRes" class="muted small"></span></div>
    </div>
    <div class="card"><h2 style="margin-top:0">Antrean</h2>${f("concurrency", "Berapa konten dikerjakan bersamaan", "Laptop ini: 2 aman untuk mode lokal. Cloud bisa 4–8.", "number")}</div>
    <div class="card"><h2 style="margin-top:0">Penyimpanan & Google Drive</h2>
      ${f("export_dir", "Folder hasil", "Semua riset, naskah, teleprompter, video & caption disimpan di sini, per proyek. Supaya otomatis tersimpan di Google kamu: pasang <b>Google Drive for Desktop</b>, lalu isi dengan folder di drive-nya (mis. G:\\My Drive\\SocialMediaAgent). PAPAN_IDE.csv bisa dibuka di Google Sheets.")}
      <button class="btn small" id="openRoot">Buka folder hasil</button>
      ${f("ffmpeg", "Path ffmpeg", "Biarkan 'ffmpeg' kalau sudah terpasang (sudah terdeteksi di laptop ini).")}
    </div>
    <div class="card"><h2 style="margin-top:0">Google Sheets</h2>
      <p class="muted small">Papan Ide & daftar Konten otomatis masuk ke Spreadsheet kamu. 1) Buat Google Sheet baru. 2) Extensions → Apps Script → hapus isinya, tempel kode di bawah. 3) Deploy → New deployment → Web app, Execute as: <b>Me</b>, Who has access: <b>Anyone</b>. 4) Salin URL Web app ke kolom di bawah → Simpan → Kirim tes.</p>
      <textarea id="gsCode" readonly style="min-height:120px;font:12px Consolas,monospace"></textarea>
      <div class="row" style="margin:6px 0 12px"><button class="btn small" id="gsCopy">Salin kode</button></div>
      ${f("sheets_webhook", "URL Web App Apps Script", "Diawali https://script.google.com/macros/s/…")}
      <button class="btn small" id="gsTest">Kirim tes ke Sheets</button>
    </div>
    <div class="card"><h2 style="margin-top:0">Koneksi Platform (API resmi)</h2>
      <p class="muted small">Sekali saja: buat "aplikasi" developer di tiap platform (gratis), lalu tempel kredensialnya di sini. Setelah itu tiap akun cukup klik <b>Hubungkan</b> di tab Akun Sosmed. Daftarkan <b>Redirect URI</b> di bawah persis seperti tertulis.</p>
      <h3>YouTube — Google Cloud Console</h3>
      <p class="small muted">console.cloud.google.com → buat project → aktifkan "YouTube Data API v3" → OAuth consent screen (External, tambahkan email kamu sebagai Test user) → Credentials → OAuth client ID tipe <b>Web application</b> → Authorized redirect URI: <code id="ru_google"></code><br>Catatan: project yang belum diaudit Google → video hasil API dikunci <b>privat</b>; ajukan audit API YouTube agar bisa publik. Kuota default ±6 upload/hari per project.</p>
      <div class="note">Cara paling gampang: di Google Cloud klik <b>Download JSON</b> pada client kamu, lalu klik tombol ini — tidak perlu salin-tempel. <button class="btn small go" id="gImport">Ambil otomatis dari file Google</button> <button class="btn small" id="gClip">Ambil secret dari clipboard</button></div>
      <div class="grid2">${f("google_client_id", "Client ID")}${f("google_client_secret", "Client secret", "", "password")}</div><div class="field"><label>Privasi upload YouTube</label><div class="hint">Pakai Privat untuk tes. Project Google yang belum diaudit selalu dikunci Privat oleh YouTube.</div><select data-k="youtube_privacy">${[["public","Publik"],["unlisted","Tidak publik (link saja)"],["private","Privat"]].map(([v,l])=>`<option value="${v}" ${(s.youtube_privacy||"public")===v?"selected":""}>${l}</option>`).join("")}</select></div>
      <h3>Instagram & Facebook — Meta for Developers</h3>
      <p class="small muted">developers.facebook.com → Create App (tipe Business) → tambahkan produk <b>Facebook Login for Business</b> & <b>Instagram</b> → Valid OAuth Redirect URI: <code id="ru_meta"></code>. Akun IG harus akun <b>Profesional</b> yang terhubung ke Facebook Page. Selama app masih mode Development, hanya akun yang terdaftar sebagai admin/tester app yang bisa dihubungkan; untuk publik perlu App Review.</p>
      <div class="grid2">${f("meta_app_id", "App ID")}${f("meta_app_secret", "App secret", "", "password")}</div>${f("meta_config_id", "ID Konfigurasi (Facebook Login for Business)", "Dari menu Facebook Login for Business → Konfigurasi.")}${f("graph_version", "Versi Graph API", "Biarkan default kecuali Meta mengumumkan versi baru.")}
      <h3>TikTok — TikTok for Developers</h3>
      <p class="small muted">developers.tiktok.com → Manage apps → Create app (platform <b>Desktop</b>) → tambahkan <b>Login Kit</b> & <b>Content Posting API</b> (aktifkan Direct Post) → Redirect URI: <code id="ru_tiktok"></code>. Sebelum lolos audit TikTok, video hanya bisa diposting <b>privat (Only me)</b>.</p>
      <div class="grid2">${f("tiktok_client_key", "Client key")}${f("tiktok_client_secret", "Client secret", "", "password")}</div>
    </div>
    <div class="card"><h2 style="margin-top:0">Pustaka backsound</h2>${f("music_dir", "Folder musik", "Berisi subfolder sedih / harapan / tenang. Isi dengan musik instrumental berlisensi (YouTube Audio Library, Pixabay Music). Jangan lagu trending tanpa lisensi.")}</div>
    <div class="card"><h2 style="margin-top:0">Transkrip (subtitle)</h2>${f("whisper_model", "Model Whisper", "Default paling akurat: onnx-community/whisper-large-v3-turbo_timestamped. Lebih ringan: onnx-community/whisper-small_timestamped.")}</div>
    <div class="card"><h2 style="margin-top:0">Notifikasi Telegram (umum / pengelola)</h2><p class="small muted">Penerima umum: dipakai proyek yang tidak punya penerima sendiri. Penerima khusus tiap proyek diatur di tab <b>Identitas & Instruksi</b> proyeknya.</p>
      <p class="muted small">1) Di Telegram chat <b>@BotFather</b> → /newbot → salin token. 2) Tempel di bawah. 3) Kirim "halo" ke bot kamu. 4) Klik Deteksi chat ID.</p>
      ${f("telegram_token", "Token bot", "", "password")}${f("telegram_chat_id", "Chat ID")}
      <div class="row"><button class="btn small" id="tgDetect">Deteksi chat ID</button><button class="btn small" id="tgTest">Kirim tes</button></div>
    </div>
    <div class="card"><h2 style="margin-top:0">Notifikasi WhatsApp</h2>
      <p class="muted small"><b>CallMeBot (gratis, ke nomor sendiri):</b> 1) Buka callmebot.com/blog/free-api-whatsapp-messages, simpan nomor bot yang tertera di kontak HP (kalau tertulis bot sedang penuh, tunggu slot dibuka). 2) Kirim pesan WhatsApp ke nomor itu: <code>I allow callmebot to send me messages</code>. 3) Tunggu balasan berisi <b>apikey</b>. 4) Isi nomor kamu (format 628…) & apikey di bawah → Simpan → Kirim tes.<br><b>WhatsApp Cloud API (resmi Meta):</b> butuh nomor bisnis terdaftar di WhatsApp Manager; isi Phone number ID & token permanen.</p>
      <div class="field"><label>Layanan</label><select data-k="wa_provider">${[["off", "Mati"], ["callmebot", "CallMeBot (gratis)"], ["cloud", "WhatsApp Cloud API (resmi)"]].map(([v, l]) => `<option value="${v}" ${s.wa_provider === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="grid2">${f("wa_phone", "Nomor WhatsApp tujuan", "Format internasional, mis. 6281234567890")}${f("wa_apikey", "API key CallMeBot", "", "password")}</div>
      <div class="grid2">${f("wa_phone_id", "Phone number ID (Cloud API)")}${f("wa_token", "Token (Cloud API)", "", "password")}</div>
      <div class="row"><button class="btn small" id="waTest">Kirim tes</button></div>
    </div>
    <div class="card" id="updCard"><h2 style="margin-top:0">Versi & Update otomatis</h2><div class="muted small">Memuat status update…</div></div>
    <button class="btn go" id="sSave">Simpan pengaturan</button>`;
  const vals = {};
  bindSegs($("#main"), (k, v) => (vals[k] = v));
  const collect = () => { document.querySelectorAll("[data-k]").forEach((i) => (vals[i.dataset.k] = i.value)); return vals; };
  $("#sSave").onclick = guard(async () => { await post("/api/settings", collect()); toast("Pengaturan tersimpan"); viewSettings(); });
  updateCard();
  $("#aiClip").onclick = guard(async () => { const r = await post("/api/import-ai-clipboard"); toast(`API key ${r.provider} (…${r.tail}) diterima & tersimpan`); viewSettings(); });
  // kolom model → dropdown berisi semua model yang tersedia di akun (diambil langsung dari penyedia)
  const HINT = { anthropic: (id) => /haiku/.test(id) ? "paling murah & cepat" : /sonnet/.test(id) ? "seimbang" : /opus/.test(id) ? "sangat pintar" : /fable|mythos/.test(id) ? "paling canggih, paling mahal" : "", openai: (id) => /mini|nano|luna/.test(id) ? "hemat" : /pro/.test(id) ? "paling pintar, mahal" : "", ollama: () => "gratis, di laptop" };
  for (const [key, prov] of [["anthropic_model", "anthropic"], ["openai_model", "openai"], ["ollama_model", "ollama"]]) {
    const inp = document.querySelector(`[data-k="${key}"]`);
    if (!inp) continue;
    const cur = inp.value;
    const wrap = document.createElement("div"); wrap.className = "modelpick";
    wrap.innerHTML = `<select data-k="${key}"><option value="${esc(cur)}">${esc(cur || "—")} (memuat daftar…)</option></select><button class="btn small" type="button" title="Muat ulang daftar model">↻</button>`;
    inp.replaceWith(wrap);
    const sel = wrap.querySelector("select");
    const load = async () => {
      try {
        const list = await api(`/api/models/${prov}`);
        const has = list.some((m) => m.id === cur);
        sel.innerHTML = (has || !cur ? "" : `<option value="${esc(cur)}">${esc(cur)} (tidak ada di daftar)</option>`) + list.map((m) => { const h = HINT[prov](m.id); return `<option value="${esc(m.id)}" ${m.id === cur ? "selected" : ""}>${esc(m.name !== m.id ? `${m.name} — ${m.id}` : m.id)}${h ? ` · ${h}` : ""}</option>`; }).join("");
        sel.title = `${list.length} model tersedia`;
      } catch (e) { sel.innerHTML = `<option value="${esc(cur)}">${esc(cur || "—")}</option>`; sel.title = e.message; const n = document.createElement("div"); n.className = "hint"; n.textContent = `Daftar model belum bisa dimuat: ${e.message}`; wrap.after(n); }
    };
    wrap.querySelector("button").onclick = load;
    sel.onchange = guard(async () => { await post("/api/settings", { [key]: sel.value }); toast(`Model diganti: ${sel.value}`); });
    load();
  }
  document.querySelectorAll("[data-test]").forEach((b) => b.onclick = guard(async () => {
    await post("/api/settings", collect()); $("#testRes").textContent = "menguji…";
    try { const r = await post("/api/test-ai", { engine: b.dataset.test }); $("#testRes").textContent = `OK ${r.mode} · ${r.ms} ms · "${r.reply}"`; }
    catch (e) { $("#testRes").textContent = "Gagal: " + e.message; }
  }));
  $("#openRoot").onclick = guard(() => post("/api/open-folder"));
  api("/api/apps-script").then((r) => ($("#gsCode").value = r.code));
  $("#gImport").onclick = guard(async () => { const r = await post("/api/import-google"); toast(`Kredensial YouTube tersimpan dari ${r.file}${r.redirect_ok ? "" : " — tapi Redirect URI di Google belum cocok"}`); viewSettings(); });
  $("#gClip").onclick = guard(async () => { const r = await post("/api/import-google-clipboard"); toast(`Client secret YouTube tersimpan (…${r.tail}) & diterima Google`); viewSettings(); });
  api("/api/oauth-info").then((r) => { for (const k of ["google", "meta", "tiktok"]) $("#ru_" + k).textContent = r.redirect[k]; });
  $("#gsCopy").onclick = () => { navigator.clipboard.writeText($("#gsCode").value).then(() => toast("Kode disalin")); };
  $("#gsTest").onclick = guard(async () => { await post("/api/settings", collect()); const r = await post("/api/test-sheets"); toast(r.ok ? "Terkirim — cek tab 'Tes' di Spreadsheet" : "Gagal — cek URL & akses 'Anyone'", !r.ok); });
  $("#tgDetect").onclick = guard(async () => { const r = await post("/api/telegram-chatid", { token: $('[data-k="telegram_token"]').value }); toast(`Chat ID ${r.chat_id} (${r.name}) tersimpan`); viewSettings(); });
  $("#waTest").onclick = guard(async () => { await post("/api/settings", collect()); await post("/api/test-whatsapp"); toast("Pesan tes WhatsApp terkirim"); });
  $("#tgTest").onclick = guard(async () => { await post("/api/settings", collect()); const r = await post("/api/test-telegram"); toast(r.ok ? "Pesan tes terkirim" : "Gagal kirim — cek token & chat ID", !r.ok); });
}

function viewGuide() {
  $("#main").innerHTML = `<h1>Panduan singkat</h1>
  <div class="card" id="ready"><h2 style="margin-top:0">Cek kesiapan</h2><div class="muted small">Memeriksa mesin AI, alat video, akun, dan notifikasi…</div></div>
  <div class="card"><ol>
    <li><b>Buat proyek</b> (tombol + Baru). Isi niche, target penonton, persona.</li>
    <li>Di tab <b>Identitas & Instruksi</b>, tempel aturan & sumber (data pesaing, tren, guidebook).</li>
    <li>Di tab <b>Mode & Toggle</b>, pilih tiap tahap: Full AI / AI + cek kamu / Manual, mesin Lokal / OpenAI / Claude, dilatih atau tidak.</li>
    <li>Tab <b>Akun Sosmed</b>: tambah akun lalu <b>Hubungkan</b>. Tab <b>Jadwal Tayang</b>: atur jam posting.</li>
    <li>Tab <b>Komentar</b>: cek balasan yang disusun AI, edit, lalu Kirim. Tab <b>Analis</b>: lihat performa & laporan mingguan; tombol "+ Buat konten" dari ide berbasis data.</li>
    <li>Klik <b>+ Buat konten</b> (atau hidupkan <b>Jadwal</b>), lalu tekan <b>▶ Mulai</b> di atas.</li>
    <li>Buka <b>Perlu dicek</b>: Setujui, Edit, atau Generate ulang (tulis kekurangannya).</li>
    <li>Di tahap <b>Take</b>, rekam video sesuai naskah/teleprompter, lalu isi path file-nya. Agen Editing memotong dead-air, bikin 9:16, menormalkan suara, dan membuat cover.</li>
    <li>Semua hasil tersimpan di folder hasil (bisa diarahkan ke Google Drive).</li>
  </ol></div>
  <div class="card"><h2 style="margin-top:0">Status pembangunan</h2>
    <div class="kv">
      <div>Fase 1 — aktif</div><div>Dashboard multi-proyek, Start/Jeda/Stop, mode per tahap, Lokal/Cloud, dilatih/tidak, jadwal, generate ulang, Agen 1 Riset, Agen 2 Naskah + Guidebook + Teleprompter, Agen 3 Editing dasar + cover, Agen 4 Caption & Hashtag, Agen 6 Telegram, ekspor ke folder/Drive</div>
      <div>Fase 2 — aktif</div><div>Editing sinematik (rantai suara, grading moody, subtitle per kata, teks 3D di belakang kepala, kartu & pill, backsound per mood, cover dari momen jeda + teks), sensor folder _MASUKKAN_VIDEO + folder Drive, sinkron Google Sheets via Apps Script</div>
      <div>Fase 3 — aktif</div><div>Agen 5 Distributor: login OAuth resmi per akun, upload YouTube Shorts / Instagram Reels / Facebook Reels / TikTok, antrean tayang + Smart Timing, coba ulang otomatis, notifikasi Telegram</div>
      <div>Fase 4 — aktif</div><div>Agen 7 Analis & Auditor (metrik YouTube & Instagram, laporan mingguan AI, pelajaran dipakai Agen Riset), Agen 8 Balas Komentar (AI susun balasan sesuai persona, setujui/edit/kirim, Full AI dengan pengaman komentar sensitif), notifikasi WhatsApp</div>
    </div></div>`;
  api("/api/readiness").then((r) => {
    const grp = [...new Set(r.items.map((x) => x.grup))];
    $("#ready").innerHTML = `<div class="row" style="justify-content:space-between"><h2 style="margin:0">Cek kesiapan</h2><span class="status s-${r.siap ? "done" : "waiting"}">${r.siap ? "Siap pakai" : "Ada yang wajib dibereskan"} · ${r.ok}/${r.total}</span></div>
      ${grp.map((g) => `<h3>${esc(g)}</h3><table>${r.items.filter((x) => x.grup === g).map((x) => `<tr><td style="width:28px;font-weight:700;color:${x.ok ? "var(--green)" : x.wajib ? "var(--red)" : "var(--amber)"}">${x.ok ? "✓" : x.wajib ? "✗" : "!"}</td><td><b>${esc(x.nama)}</b><div class="small muted">${esc(x.info)}</div></td><td class="small">${x.ok ? "" : esc(x.aksi)}</td></tr>`).join("")}</table>`).join("")}
      <p class="small muted">✗ = wajib untuk pengaturanmu sekarang · ! = opsional / disarankan</p><button class="btn small" id="readyRe">Cek ulang</button>`;
    $("#readyRe").onclick = () => viewGuide();
  }).catch((e) => ($("#ready").innerHTML = `<h2 style="margin-top:0">Cek kesiapan</h2><div class="small" style="color:var(--red)">${esc(e.message)}</div>`));
}

// ---------- start ----------
(async () => {
  META = await api("/api/meta");
  await refreshStatus();
  route();
  setInterval(async () => {
    await refreshStatus();
    if (openRunId && !$("#modal").classList.contains("hidden") && !document.querySelector("#m_ok, #rg_ok, #rvOk") && !["srText", "srFile", "srNaskah", "vpNew", "vpAud", "m_a", "m_b"].includes(document.activeElement?.id) && !["#srText", "#srNaskah"].some((q) => $(q) && $(q).value !== ($(q).defaultValue || ""))) openRun(openRunId).catch(() => {});
    else if ($("#modal").classList.contains("hidden") && /^#\/(inbox|p\/\d+(\/konten)?$)|^$/.test(location.hash || "")) route();
  }, 4000);
})();

// ---------- Update otomatis dari GitHub ----------
function updHtml(u) {
  return `<h2 style="margin-top:0">Versi & Update otomatis</h2>
    <div class="row" style="justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
      <div><div class="small muted">Versi terpasang</div><b style="font-size:20px">v${esc(u.current)}</b>${u.available ? ` <span class="status s-wait">versi baru v${esc(u.latest)} tersedia</span>` : u.error ? "" : ` <span class="status s-done">terbaru</span>`}
        <div class="small muted">${u.checked_at ? "Dicek " + new Date(u.checked_at).toLocaleString("id-ID") : "Belum dicek"}${u.repo ? " · " + esc(u.repo) : ""}</div></div>
      <div class="row" style="gap:8px"><button class="btn small" id="updCheck">Cek sekarang</button>${u.available ? `<button class="btn go small" id="updApply">Update sekarang</button>` : ""}</div>
    </div>
    ${u.notes?.length ? `<div class="small" style="margin-top:8px"><b>Yang baru:</b><ul style="margin:4px 0 0 18px">${u.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>` : ""}
    ${u.error ? `<div class="note small" style="margin-top:8px">${esc(u.error)}</div>` : ""}
    <div class="toggle-row" style="margin-top:10px"><div><b>Update otomatis</b><div class="muted small">Cek GitHub tiap 6 jam. Versi baru dipasang sendiri saat mesin sedang tidak mengerjakan konten, lalu aplikasi memulai ulang. Data, API key & akun tidak tersentuh.</div></div>${seg("auto_update", String(u.auto), [["true", "Hidup"], ["false", "Mati"]])}</div>`;
}
async function updateCard() {
  const box = document.querySelector("#updCard"); if (!box) return;
  const draw = (u) => {
    box.innerHTML = updHtml(u);
    box.querySelector("#updCheck").onclick = guard(async () => { box.querySelector("#updCheck").textContent = "Mengecek…"; draw({ ...(await post("/api/update/check")), auto: u.auto }); });
    box.querySelector("#updApply") && (box.querySelector("#updApply").onclick = guard(async () => { if (!confirm("Pasang versi terbaru sekarang? Aplikasi akan memulai ulang ±10 detik.")) return; const r = await post("/api/update/apply"); toast(r.changed ? `Diperbarui ke v${r.version} — memulai ulang…` : "Sudah versi terbaru"); if (r.changed) setTimeout(() => location.reload(), 12000); }));
    bindSegs(box, guard(async (k, v) => { await post("/api/settings", { auto_update: v === "true" }); toast(v === "true" ? "Update otomatis hidup" : "Update otomatis mati"); }));
  };
  draw(await api("/api/update"));
}
// banner kecil di atas kalau ada versi baru
(async function updBanner() {
  try {
    const u = await api("/api/update");
    if (!u.available || document.querySelector("#updBanner")) return;
    const b = document.createElement("div"); b.id = "updBanner"; b.className = "updbanner";
    b.innerHTML = `Versi baru <b>v${esc(u.latest)}</b> tersedia. <button class="btn go small">Update sekarang</button>`;
    document.querySelector("header.top").after(b);
    b.querySelector("button").onclick = guard(async () => { const r = await post("/api/update/apply"); toast(`Diperbarui ke v${r.version} — memulai ulang…`); setTimeout(() => location.reload(), 12000); });
  } catch {}
  setTimeout(updBanner, 30 * 60 * 1000);
})();
