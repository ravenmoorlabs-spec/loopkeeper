// PRO ÜYELİK: planlar, ücretsiz sınırlar ve Google Play ödeme bağlantısı.
//
// Nasıl çalışır?
//  - Uygulama Play Store'dan yüklendiğinde (TWA içinde) tarayıcı "Digital Goods API"yi sunar.
//    Bununla Google Play'den fiyatları alır, satın alma başlatır ve önceki satın almaları kontrol ederiz.
//  - Tarayıcıda (web sürümünde) bu API yoktur; o zaman fiyatlar sabit dolar olarak gösterilir
//    ve satın alma butonu "Google Play sürümünde" uyarısı verir.
//  - Ürün kimlikleri (SKU) Play Console'da aynen bu adlarla oluşturulmalı.
import { prefs, allProjects } from './db.js';
import { locale } from './i18n.js';

const BILLING = 'https://play.google.com/billing';
// ONAY SUNUCUSU: Google Play, onaylanmayan (acknowledge) satın almaları 3 gün içinde iade eder.
// Onay, Google Play Developer API ile sunucudan yapılır. Ücretsiz bir Google Apps Script web uygulaması
// kullanıyoruz (kodu: tools/play-ack/Code.gs). Yayınlanan web uygulamasının adresi buraya yazılır.
export const ACK_URL = 'https://script.google.com/macros/s/AKfycbxjql4dZOZJs39eWkCs_PefrSTPoBd9PNIPR1zjguiPBv9gawbE22Rc6XTxbN5Xo_yH/exec';
const ACK_HOSTS = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;

export const PLANS = [
  { sku: 'pro_yearly',   kind: 'subs',   label: 'Yearly',   price: '$19.99', per: '/ year', note: '7-day free trial', monthly: '$1.67 / month', best: true },
  { sku: 'pro_monthly',  kind: 'subs',   label: 'Monthly',  price: '$3.99',  per: '/ month', note: 'Cancel anytime' },
  { sku: 'pro_lifetime', kind: 'inapp',  label: 'Lifetime', price: '$39.99', per: 'once', note: 'Pay once, keep forever' }
];

// Ücretsiz plan sınırları
export const FREE = { projects: 3, counters: 1, reminders: 1 };

/* ---------- Pro durumu ---------- */
// GÜVENLİK: Pro yalnızca Google Play üzerinden satın alınabilir ve Play sürümünde geçerlidir.
//  - Web sürümünde (tarayıcıda) ödeme yolu yoktur; orada Pro her zaman kapalıdır.
//    Böylece tarayıcı hafızasına elle "pro" yazmak işe yaramaz.
//  - Play sürümünde her açılışta Google Play'e sorulur; satın alma yoksa kayıt silinir.
//  - Geliştirici önizlemesi sadece bilgisayardaki test sunucusunda (localhost) çalışır.
const devHost = () => ['localhost', '127.0.0.1'].includes(location.hostname);
export const inPlayApp = () => 'getDigitalGoodsService' in window;
// Google'a göre bu kullanıcının yıllık planda deneme hakkı kalmadı mı? (son bilinen fiyat bilgisinden)
export const noTrial = () => { try { return (prefs.get('lastPrices', []) || []).find(x => x.itemId === 'pro_yearly')?.freeTrial === false; } catch (e) { return false; } };
export const isPro = () => (inPlayApp() && !!prefs.get('pro', null)) || (devHost() && prefs.get('proPreview', false));
export const proPlan = () => (inPlayApp() && prefs.get('pro', null)?.sku) || (devHost() && prefs.get('proPreview', false) ? 'preview' : null);

let service = null;
async function getService() {
  if (service) return service;
  if (!('getDigitalGoodsService' in window)) return null;
  try { service = await window.getDigitalGoodsService(BILLING); } catch (e) { service = null; }
  return service;
}
export const billingAvailable = async () => !!(await getService());

// Google Play'deki gerçek (yerel para birimli) fiyatları getirir
// Chrome bazen ödeme köprüsüne ilk denemede ulaşamıyor (ör. güncellemeden hemen sonra): birkaç kez dene
const wait = ms => new Promise(r => setTimeout(r, ms));
async function retry(fn, delays = [0, 1200, 3000]) {
  let err;
  for (const d of delays) { if (d) await wait(d); try { return await fn(); } catch (e) { err = e; } }
  throw err;
}
export let pricesLive = false;

// Google Play'deki gerçek (yerel para birimli) fiyatları getirir
export async function loadPrices() {
  const s = await getService(); if (!s) return PLANS;
  const fmt = (v, cur) => new Intl.NumberFormat(locale(), { style: 'currency', currency: cur }).format(v);
  const build = details => PLANS.map(p => {
    const d = details.find(x => x.itemId === p.sku);
    if (!d || !d.price) return p;
    const price = fmt(d.price.value, d.price.currency);
    let monthly = p.monthly;
    if (p.sku === 'pro_yearly') monthly = fmt(d.price.value / 12, d.price.currency) + ' / month';
    // trial: false → bu kullanıcının deneme hakkı yok (Google söyledi); undefined → bilinmiyor (eski sürüm)
    return { ...p, price, monthly, trial: d.freeTrial };
  });
  try {
    const details = await retry(() => s.getDetails(PLANS.map(p => p.sku)));
    const plain = details.map(d => ({ itemId: d.itemId, price: d.price && { value: d.price.value, currency: d.price.currency }, freeTrial: typeof d.freeTrial === 'boolean' ? d.freeTrial : undefined }));
    prefs.set('lastPrices', plain); pricesLive = true;
    return build(plain);
  } catch (e) {
    // Son bilinen Play fiyatlarını göster (yoksa varsayılanlar)
    pricesLive = false;
    return build(prefs.get('lastPrices', []) || []);
  }
}

// Satın almayı sunucuya gönderip Google Play'de onaylatır. Başarısız olursa bir sonraki açılışta tekrar denenir.
export async function acknowledge(sku, token) {
  if (!ACK_HOSTS.test(ACK_URL) || !token) return false;
  try {
    // text/plain: tarayıcı ön-izin (CORS preflight) istemez, Apps Script doğrudan kabul eder
    const r = await fetch(ACK_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ sku, token }), redirect: 'follow',
      signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined });
    const j = await r.json();
    try { prefs.set('lastAck', { at: new Date().toISOString(), sku, http: r.status, resp: JSON.stringify(j).slice(0, 400) }); } catch (x) {}
    if (j && j.ok) { const done = prefs.get('acked', []); if (!done.includes(token)) prefs.set('acked', [...done.slice(-20), token]); return true; }
  } catch (e) { try { prefs.set('lastAck', { at: new Date().toISOString(), sku, error: String(e?.name) + ': ' + String(e?.message).slice(0, 200) }); } catch (x) {} }
  return false;
}

// Uygulama açılırken: Google Play'deki geçerli satın almaları kontrol et ve onaylanmamışları onaylat
export async function refreshEntitlement() {
  const s = await getService();
  if (!s) { if (!devHost()) prefs.set('pro', null); return isPro(); }
  try {
    const owned = (await retry(() => s.listPurchases())).filter(x => PLANS.some(p => p.sku === x.itemId));
    const match = owned[0];
    prefs.set('pro', match ? { sku: match.itemId, checkedAt: Date.now() } : null);
    const acked = prefs.get('acked', []);
    for (const x of owned) if (!acked.includes(x.purchaseToken)) acknowledge(x.itemId, x.purchaseToken);
  } catch (e) { /* çevrimdışı: son bilinen durumu koru */ }
  return isPro();
}

// Satın alma: Google Play'in ödeme ekranını açar
export async function purchase(sku) {
  const s = await getService();
  if (!s) return { ok: false, reason: 'unavailable' };
  try {
    const req = new PaymentRequest([{ supportedMethods: BILLING, data: { sku } }],
      { total: { label: 'Total', amount: { currency: 'USD', value: '0' } } });   // tutar Google Play'den gelir, bu alan yok sayılır
    const res = await req.show();
    const token = res.details && res.details.purchaseToken;
    // Kullanıcı ödemeyi yaptı: Pro hemen açılır. Onay arka planda yapılır; olmazsa sonraki açılışta tekrar denenir.
    prefs.set('pro', { sku, purchasedAt: Date.now() });
    const acked = await acknowledge(sku, token);
    try { await res.complete('success'); } catch (e) { /* ödeme ekranı zaten kapandı */ }
    return { ok: true, acked };
  } catch (e) {
    try { prefs.set('lastPurchaseError', { at: new Date().toISOString(), sku, name: e?.name, message: String(e?.message || e).slice(0, 300) }); } catch (x) {}
    return { ok: false, reason: e?.name === 'AbortError' ? 'cancelled' : (!pricesLive || /clientAppUnavailable/i.test(String(e?.message))) ? 'unreachable' : 'error' };
  }
}

/* ---------- Sınır kontrolleri ---------- */
const own = ps => ps.filter(p => !p.sample);
export async function canAddProject() { return isPro() || own(await allProjects()).length < FREE.projects; }
export const canAddCounter = p => isPro() || (p.counters || []).length < FREE.counters;
export const canAddReminder = p => isPro() || (p.reminders || []).length < FREE.reminders;

// Tanılama: Ayarlar'da sürüm satırına 5 kez dokununca gösterilir (destek için)
// Tanılama: tam satın alma kodlarını kopyalamak için (yalnızca kullanıcı isterse, kendi satın almaları)
export async function purchaseTokens() {
  try { const s = await window.getDigitalGoodsService(BILLING); return (await s.listPurchases()).map(x => ({ itemId: x.itemId, token: x.purchaseToken })); }
  catch (e) { return []; }
}
export async function billingDebug() {
  const out = { ua: navigator.userAgent, hasDGAPI: 'getDigitalGoodsService' in window, hasPR: 'PaymentRequest' in window, ack: !!ACK_URL };
  try {
    const s = await window.getDigitalGoodsService(BILLING);
    out.service = !!s;
    try { out.details = await s.getDetails(PLANS.map(p => p.sku)); } catch (e) { out.detailsError = e.name + ': ' + e.message; }
    try { out.purchases = (await s.listPurchases()).map(x => ({ itemId: x.itemId, token: (x.purchaseToken || '').slice(0, 12) + '…' })); } catch (e) { out.purchasesError = e.name + ': ' + e.message; }
  } catch (e) { out.serviceError = (e && e.name) + ': ' + (e && e.message); }
  out.proPref = prefs.get('pro', null); out.lastPurchaseError = prefs.get('lastPurchaseError', null); out.lastAck = prefs.get('lastAck', null); out.acked = prefs.get('acked', []).length;
  return out;
}
