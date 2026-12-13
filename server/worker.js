// LOOPKEEPER ÖDEME ONAY SUNUCUSU (Cloudflare Worker)
//
// Ne yapar?
//  Uygulama bir satın alma yaptığında, satın alma kodunu (purchase token) buraya gönderir.
//  Bu sunucu Google Play'e sorar: "Bu satın alma gerçek ve geçerli mi?"
//  Geçerliyse ve henüz onaylanmamışsa onaylar (acknowledge). Onaylanmayan satın almaları
//  Google 3 gün sonra iade eder; bu sunucu bunu önler.
//
// Gerekli gizli ayar (Cloudflare panelinde Settings > Variables and Secrets):
//  GOOGLE_SA_JSON : Google Cloud hizmet hesabının JSON anahtar dosyasının TAMAMI
//
// Bu dosyada gizli bilgi yoktur; herkese açık olması sorun değildir.

const PACKAGE = 'com.ravenmoorlabs.loopkeeper';
const ALLOWED_ORIGINS = ['https://ravenmoorlabs-spec.github.io'];
// Play Console'daki ürün kimlikleri ve türleri (uygulamadaki js/pro.js ile aynı olmalı)
const PRODUCTS = { pro_yearly: 'subs', pro_monthly: 'subs', pro_lifetime: 'inapp' };
const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PACKAGE}/purchases`;

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin'
    };
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const path = new URL(request.url).pathname;
    if (request.method === 'GET' && path === '/') return reply(200, { ok: true, service: 'loopkeeper-billing' });
    if (request.method !== 'POST' || path !== '/verify') return reply(404, { ok: false, error: 'not_found' });

    let input;
    try { input = await request.json(); } catch (e) { return reply(400, { ok: false, error: 'bad_json' }); }
    const sku = String(input?.sku || '');
    const token = String(input?.token || '');
    const kind = PRODUCTS[sku];
    if (!kind || !token || token.length > 4096) return reply(400, { ok: false, error: 'bad_request' });
    if (!env.GOOGLE_SA_JSON) return reply(500, { ok: false, error: 'server_not_configured' });

    try {
      const access = await getAccessToken(env.GOOGLE_SA_JSON);
      const result = kind === 'subs' ? await checkSubscription(access, sku, token) : await checkProduct(access, sku, token);
      return reply(200, result);
    } catch (e) {
      return reply(502, { ok: false, error: 'google_error', detail: String(e?.message || e).slice(0, 300) });
    }
  }
};

/* ---------- Abonelikler ---------- */
async function checkSubscription(access, sku, token) {
  const r = await google(access, 'GET', `${API}/subscriptionsv2/tokens/${encodeURIComponent(token)}`);
  if (r.status === 404 || r.status === 410) return { ok: true, active: false, reason: 'not_found' };
  if (!r.ok) throw new Error(`subscriptionsv2.get ${r.status}: ${await r.text()}`);
  const sub = await r.json();
  const item = (sub.lineItems || []).find(li => li.productId === sku);
  if (!item) return { ok: true, active: false, reason: 'wrong_product' };
  const active = ['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD'].includes(sub.subscriptionState);
  if (sub.subscriptionState === 'SUBSCRIPTION_STATE_PENDING') return { ok: true, active: false, pending: true };
  if (active && sub.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_PENDING') {
    const a = await google(access, 'POST', `${API}/subscriptions/${encodeURIComponent(sku)}/tokens/${encodeURIComponent(token)}:acknowledge`, {});
    if (!a.ok) throw new Error(`subscriptions.acknowledge ${a.status}: ${await a.text()}`);
  }
  return { ok: true, active, sku, expires: item.expiryTime || null, state: sub.subscriptionState };
}

/* ---------- Tek seferlik ürün (Lifetime) ---------- */
async function checkProduct(access, sku, token) {
  const r = await google(access, 'GET', `${API}/products/${encodeURIComponent(sku)}/tokens/${encodeURIComponent(token)}`);
  if (r.status === 404 || r.status === 410) return { ok: true, active: false, reason: 'not_found' };
  if (!r.ok) throw new Error(`products.get ${r.status}: ${await r.text()}`);
  const p = await r.json();
  // purchaseState: 0 = satın alındı, 1 = iptal/iade, 2 = beklemede (ör. nakit ödeme bekleniyor)
  if (p.purchaseState === 2) return { ok: true, active: false, pending: true };
  if (p.purchaseState !== 0) return { ok: true, active: false, reason: 'cancelled' };
  if (p.acknowledgementState === 0) {
    const a = await google(access, 'POST', `${API}/products/${encodeURIComponent(sku)}/tokens/${encodeURIComponent(token)}:acknowledge`, {});
    if (!a.ok) throw new Error(`products.acknowledge ${a.status}: ${await a.text()}`);
  }
  return { ok: true, active: true, sku, expires: null };
}

function google(access, method, url, body) {
  return fetch(url, {
    method,
    headers: { Authorization: `Bearer ${access}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
}

/* ---------- Google erişim anahtarı (hizmet hesabıyla) ---------- */
let cached = null; // { token, exp }
async function getAccessToken(saJson) {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.exp - 60 > now) return cached.token;
  const sa = JSON.parse(saJson);
  const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const enc = obj => b64url(new TextEncoder().encode(JSON.stringify(obj)));
  const unsigned = enc({ alg: 'RS256', typ: 'JWT' }) + '.' + enc({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now, exp: now + 3600
  });
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  const jwt = unsigned + '.' + b64url(sig);
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + jwt
  });
  if (!r.ok) throw new Error(`oauth ${r.status}: ${await r.text()}`);
  const j = await r.json();
  cached = { token: j.access_token, exp: now + (j.expires_in || 3600) };
  return cached.token;
}
