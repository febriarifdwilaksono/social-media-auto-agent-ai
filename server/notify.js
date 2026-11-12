// Agen 6 · Notifikasi: Telegram + WhatsApp (CallMeBot gratis untuk nomor sendiri, atau WhatsApp Cloud API resmi).
// Tiap proyek boleh punya penerima sendiri (klien/pemilik akun). Kosong = ke penerima umum di Pengaturan.
import { getSettings, log } from "./db.js";

const cfgOf = (p) => { try { return typeof p?.config === "string" ? JSON.parse(p.config || "{}") : p?.config || {}; } catch { return {}; } };

// Penerima untuk satu proyek: { tg: {token, chat}, wa: {provider, phone, apikey} }
export function targetsFor(p) {
  const s = getSettings(), c = cfgOf(p);
  const owner = { tg: { token: s.telegram_token, chat: s.telegram_chat_id }, wa: { provider: s.wa_provider, phone: s.wa_phone, apikey: s.wa_apikey } };
  if (!p) return [owner];
  const hasTg = !!c.notif_tg_chat, hasWa = c.notif_wa_provider && c.notif_wa_provider !== "off" && c.notif_wa_phone;
  if (!hasTg && !hasWa) return [owner];
  const own = {
    tg: hasTg ? { token: c.notif_tg_token || s.telegram_token, chat: c.notif_tg_chat } : null,
    wa: hasWa ? { provider: c.notif_wa_provider, phone: c.notif_wa_phone, apikey: c.notif_wa_apikey } : null,
  };
  return c.notif_owner_copy ? [own, owner] : [own];
}

export async function notify(text, p) {
  const res = await Promise.all(targetsFor(p).flatMap((t) => [t.tg && telegram(text, t.tg), t.wa && whatsapp(text, false, t.wa)].filter(Boolean)));
  return res.some(Boolean);
}

export async function whatsapp(text, force, target) {
  const s = getSettings();
  const t = target || { provider: s.wa_provider, phone: s.wa_phone, apikey: s.wa_apikey };
  const msg = String(text).slice(0, 1500);
  try {
    if (t.provider === "callmebot" && t.phone && t.apikey) {
      const r = await fetch("https://api.callmebot.com/whatsapp.php?" + new URLSearchParams({ phone: t.phone.replace(/[^0-9]/g, ""), text: msg, apikey: t.apikey }), { signal: AbortSignal.timeout(20000) });
      const b = await r.text();
      if (!r.ok || /error|invalid apikey|apikey is invalid/i.test(b)) throw new Error(b.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 200));
      return true;
    }
    if (t.provider === "cloud" && s.wa_phone_id && s.wa_token && t.phone) {
      const r = await fetch(`https://graph.facebook.com/${s.graph_version || "v23.0"}/${s.wa_phone_id}/messages`, { method: "POST", headers: { authorization: `Bearer ${s.wa_token}`, "content-type": "application/json" },
        body: JSON.stringify({ messaging_product: "whatsapp", to: t.phone.replace(/[^0-9]/g, ""), type: "text", text: { body: msg } }), signal: AbortSignal.timeout(20000) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error?.message || r.status);
      return true;
    }
    if (force) throw new Error("WhatsApp belum diatur (nomor / apikey kosong)");
    return false;
  } catch (e) { log(null, null, "warn", `WhatsApp gagal: ${e.message}`); if (force) throw e; return false; }
}

export async function telegram(text, target, force) {
  const s = getSettings();
  const t = target || { token: s.telegram_token, chat: s.telegram_chat_id };
  if (!t.token || !t.chat) { if (force) throw new Error("Telegram belum diatur (token bot / chat ID kosong)"); return false; }
  try {
    const r = await fetch(`https://api.telegram.org/bot${t.token}/sendMessage`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: t.chat, text: String(text).slice(0, 3900), disable_web_page_preview: true }),
      signal: AbortSignal.timeout(15000),
    });
    const j = await r.json();
    if (!j.ok) throw new Error(j.description);
    return true;
  } catch (e) { log(null, null, "warn", `Telegram gagal: ${e.message}`); if (force) throw e; return false; }
}

// Bantu cari chat_id: user kirim pesan apa saja ke bot, lalu klik "Deteksi chat ID"
export async function detectChatId(token) {
  const r = await fetch(`https://api.telegram.org/bot${token}/getUpdates`, { signal: AbortSignal.timeout(15000) });
  const j = await r.json();
  if (!j.ok) throw new Error(j.description || "Token bot tidak valid");
  const m = [...(j.result || [])].reverse().find((u) => u.message?.chat?.id);
  if (!m) throw new Error("Belum ada pesan. Buka bot kamu di Telegram, kirim 'halo', lalu coba lagi.");
  return { chat_id: String(m.message.chat.id), name: m.message.chat.first_name || m.message.chat.title || "" };
}
