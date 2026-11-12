// Login resmi per akun (OAuth) — tanpa menyimpan password. Token tersimpan lokal di data/omni.db.
//  YouTube   : Google OAuth (scope youtube.upload, youtube.readonly)
//  Instagram : Facebook Login for Business → akun IG Business/Creator yang terhubung ke Page
//  Facebook  : Facebook Login → Page access token
//  TikTok    : Login Kit (desktop, PKCE hex) → Content Posting API
import crypto from "node:crypto";
import { get, run, getSettings, log } from "./db.js";

export const PORT = Number(process.env.PORT || 4317);
export const redirectUri = (prov) => `http://localhost:${PORT}/oauth/${prov}/callback${prov === "tiktok" ? "/" : ""}`;
export const providerOf = (platform) => ({ youtube: "google", instagram: "meta", facebook: "meta", tiktok: "tiktok" }[platform] || null);
const gv = () => getSettings().graph_version || "v23.0";
const pending = new Map(); // state -> {accountId, prov, verifier, at}

const form = (o) => new URLSearchParams(o).toString();
async function j(url, opt = {}) {
  const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(30000) });
  const t = await r.text();
  let d; try { d = JSON.parse(t); } catch { d = { raw: t }; }
  if (!r.ok || d.error) throw new Error(d.error?.message || d.error_description || d.error?.code || d.message || `HTTP ${r.status}: ${t.slice(0, 200)}`);
  return d;
}

export function authUrl(accountId) {
  const a = get("SELECT * FROM accounts WHERE id=?", accountId);
  if (!a) throw new Error("Akun tidak ada");
  const prov = providerOf(a.platform);
  if (!prov) throw new Error(`Platform ${a.platform} belum didukung untuk upload otomatis`);
  const s = getSettings();
  const state = crypto.randomBytes(16).toString("hex");
  const entry = { accountId, prov, at: Date.now() };
  pending.set(state, entry);
  if (prov === "google") {
    if (!s.google_client_id) throw new Error("Isi Google Client ID & Secret dulu di Pengaturan → Koneksi Platform");
    return "https://accounts.google.com/o/oauth2/v2/auth?" + form({
      client_id: s.google_client_id, redirect_uri: redirectUri("google"), response_type: "code", access_type: "offline", prompt: "consent",
      scope: "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/youtube.force-ssl", state,
    });
  }
  if (prov === "meta") {
    if (!s.meta_app_id) throw new Error("Isi Meta App ID & Secret dulu di Pengaturan → Koneksi Platform");
    const scope = a.platform === "instagram"
      ? "instagram_basic,instagram_content_publish,instagram_manage_comments,instagram_manage_insights,pages_show_list,pages_read_engagement,business_management"
      : "pages_show_list,pages_read_engagement,pages_manage_posts,pages_manage_engagement,read_insights,business_management";
    // Facebook Login for Business memakai config_id (daftar izin diatur di Konfigurasi app), bukan scope
    const extra = s.meta_config_id ? { config_id: s.meta_config_id, override_default_response_type: "true" } : { scope };
    return `https://www.facebook.com/${gv()}/dialog/oauth?` + form({ client_id: s.meta_app_id, redirect_uri: redirectUri("meta"), state, response_type: "code", ...extra });
  }
  // TikTok desktop: PKCE, challenge = SHA-256 hex (sesuai dokumentasi TikTok, bukan base64url)
  if (!s.tiktok_client_key) throw new Error("Isi TikTok Client Key & Secret dulu di Pengaturan → Koneksi Platform");
  const verifier = crypto.randomBytes(48).toString("base64url").replace(/[^A-Za-z0-9\-._~]/g, "").slice(0, 64);
  entry.verifier = verifier;
  return "https://www.tiktok.com/v2/auth/authorize/?" + form({
    client_key: s.tiktok_client_key, scope: "user.info.basic,video.publish,video.upload", response_type: "code",
    redirect_uri: redirectUri("tiktok"), state, code_challenge: crypto.createHash("sha256").update(verifier).digest("hex"), code_challenge_method: "S256",
  });
}

function saveAuth(accountId, auth) {
  run("UPDATE accounts SET auth=? WHERE id=?", JSON.stringify({ ...auth, connected_at: new Date().toISOString() }), accountId);
}

export async function handleCallback(prov, params) {
  const st = pending.get(params.get("state"));
  if (!st || st.prov !== prov || Date.now() - st.at > 15 * 60_000) throw new Error("Sesi login kedaluwarsa atau tidak valid. Ulangi dari dashboard.");
  pending.delete(params.get("state"));
  if (params.get("error")) throw new Error(params.get("error_description") || params.get("error"));
  const code = params.get("code");
  const s = getSettings();
  const a = get("SELECT * FROM accounts WHERE id=?", st.accountId);

  if (prov === "google") {
    const t = await j("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
      body: form({ code, client_id: s.google_client_id, client_secret: s.google_client_secret, redirect_uri: redirectUri("google"), grant_type: "authorization_code" }) });
    const ch = await j("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: { authorization: `Bearer ${t.access_token}` } });
    const c = ch.items?.[0];
    saveAuth(a.id, { access_token: t.access_token, refresh_token: t.refresh_token, expires_at: Date.now() + t.expires_in * 1000, channel_id: c?.id, name: c?.snippet?.title });
    return `YouTube tersambung: ${c?.snippet?.title || "channel"}`;
  }

  if (prov === "meta") {
    const short = await j(`https://graph.facebook.com/${gv()}/oauth/access_token?` + form({ client_id: s.meta_app_id, client_secret: s.meta_app_secret, redirect_uri: redirectUri("meta"), code }));
    const long = await j(`https://graph.facebook.com/${gv()}/oauth/access_token?` + form({ grant_type: "fb_exchange_token", client_id: s.meta_app_id, client_secret: s.meta_app_secret, fb_exchange_token: short.access_token }));
    const pages = await j(`https://graph.facebook.com/${gv()}/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}&limit=100&access_token=${long.access_token}`);
    const list = pages.data || [];
    if (!list.length) throw new Error("Tidak ada Facebook Page yang bisa diakses. Pastikan kamu admin Page dan memberi izin Page saat login.");
    const h = a.handle.toLowerCase();
    if (a.platform === "instagram") {
      const withIg = list.filter((p) => p.instagram_business_account);
      if (!withIg.length) throw new Error("Tidak ada akun Instagram Business/Creator yang terhubung ke Page kamu. Ubah IG ke akun Profesional & hubungkan ke Page.");
      const p = withIg.find((x) => x.instagram_business_account.username?.toLowerCase() === h) || withIg[0];
      saveAuth(a.id, { access_token: p.access_token, ig_user_id: p.instagram_business_account.id, page_id: p.id, name: "@" + p.instagram_business_account.username, user_token: long.access_token });
      return `Instagram tersambung: @${p.instagram_business_account.username}`;
    }
    const p = list.find((x) => x.name.toLowerCase().replace(/\s+/g, "") === h.replace(/\s+/g, "")) || list[0];
    saveAuth(a.id, { access_token: p.access_token, page_id: p.id, name: p.name, user_token: long.access_token });
    return `Facebook Page tersambung: ${p.name}`;
  }

  // tiktok
  const t = await j("https://open.tiktokapis.com/v2/oauth/token/", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: form({ client_key: s.tiktok_client_key, client_secret: s.tiktok_client_secret, code, grant_type: "authorization_code", redirect_uri: redirectUri("tiktok"), code_verifier: st.verifier }) });
  let name = "";
  try { const u = await j("https://open.tiktokapis.com/v2/user/info/?fields=display_name,username", { headers: { authorization: `Bearer ${t.access_token}` } }); name = u.data?.user?.display_name || ""; } catch {}
  saveAuth(a.id, { access_token: t.access_token, refresh_token: t.refresh_token, expires_at: Date.now() + t.expires_in * 1000, refresh_expires_at: Date.now() + (t.refresh_expires_in || 0) * 1000, open_id: t.open_id, name });
  return `TikTok tersambung${name ? ": " + name : ""}`;
}

// Token selalu segar sebelum dipakai
export async function freshAuth(account) {
  const auth = JSON.parse(account.auth || "{}");
  if (!auth.access_token) throw new Error(`Akun @${account.handle} (${account.platform}) belum dihubungkan`);
  if (!auth.expires_at || auth.expires_at - Date.now() > 120_000 || !auth.refresh_token) return auth;
  const s = getSettings();
  let t;
  if (account.platform === "youtube") {
    t = await j("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
      body: form({ client_id: s.google_client_id, client_secret: s.google_client_secret, refresh_token: auth.refresh_token, grant_type: "refresh_token" }) });
  } else if (account.platform === "tiktok") {
    t = await j("https://open.tiktokapis.com/v2/oauth/token/", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
      body: form({ client_key: s.tiktok_client_key, client_secret: s.tiktok_client_secret, refresh_token: auth.refresh_token, grant_type: "refresh_token" }) });
  } else return auth;
  const next = { ...auth, access_token: t.access_token, refresh_token: t.refresh_token || auth.refresh_token, expires_at: Date.now() + t.expires_in * 1000 };
  run("UPDATE accounts SET auth=? WHERE id=?", JSON.stringify(next), account.id);
  log(null, null, "info", `Token ${account.platform} @${account.handle} diperbarui`);
  return next;
}
