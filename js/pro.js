// PRO ÜYELİK: planlar, ücretsiz sınırlar ve Google Play ödeme bağlantısı.
//
// Nasıl çalışır?
//  - Uygulama Play Store'dan yüklendiğinde (TWA içinde) tarayıcı "Digital Goods API"yi sunar.
//    Bununla Google Play'den fiyatları alır, satın alma başlatır ve önceki satın almaları kontrol ederiz.
//  - Tarayıcıda (web sürümünde) bu API yoktur; o zaman fiyatlar sabit dolar olarak gösterilir
//    ve satın alma butonu "Google Play sürümünde" uyarısı verir.
//  - Ürün kimlikleri (SKU) Play Console'da aynen bu adlarla oluşturulmalı.
import { prefs, allProjects } from './db.js';

const BILLING = 'https://play.google.com/billing';
// Satın almaları Google Play'de doğrulayıp onaylayan sunucu (server/worker.js).
// Cloudflare'de yayınladıktan sonra adresini buraya yaz.
export const BILLING_SERVER = 'https://loopkeeper-billing.YOUR-SUBDOMAIN.workers.dev';

export const PLANS = [
  { sku: 'pro_yearly',   kind: 'subs',   label: 'Yearly',   price: '$19.99', per: '/ year', note: '7-day free trial', monthly: '$1.67 / month', best: true },
  { sku: 'pro_monthly',  kind: 'subs',   label: 'Monthly',  price: '$3.99',  per: '/ month', note: 'Cancel anytime' },
  { sku: 'pro_lifetime', kind: 'inapp',  label: 'Lifetime', price: '$39.99', per: 'once', note: 'Pay once, keep forever' }
];

// Ücretsiz plan sınırları
export const FREE = { projects: 3, counters: 1, reminders: 1 };

/* ---------- Pro durumu ---------- */
// Son bilinen durum telefonda saklanır, böylece internet yokken de Pro açık kalır
export const isPro = () => !!prefs.get('pro', null);
export const proPlan = () => prefs.get('pro', null)?.sku || null;

/* ---------- Sunucu onayı ---------- */
// Google Play, onaylanmayan satın almaları 3 gün içinde iade eder. Onayı sunucu yapar.
// Sonuç: { ok, active, pending } ya da ağ hatasında null.
async function verifyOnServer(sku, token) {
  try {
    const r = await fetch(BILLING_SERVER + '/verify', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sku, token })
    });
    const j = await r.json();
    return j && j.ok ? j : null;
  } catch (e) { return null; }
}
// Onaylanmış satın alma kodları telefonda tutulur; aynı satın alma tekrar tekrar gönderilmez.
const ackedTokens = () => prefs.get('ackedTokens', []);
const markAcked = t => { const a = ackedTokens(); if (!a.includes(t)) prefs.set('ackedTokens', [...a, t].slice(-20)); };

let service = null;
async function getService() {
  if (service) return service;
  if (!('getDigitalGoodsService' in window)) return null;
  try { service = await window.getDigitalGoodsService(BILLING); } catch (e) { service = null; }
  return service;
}
export const billingAvailable = async () => !!(await getService());

// Google Play'deki gerçek (yerel para birimli) fiyatları getirir
export async function loadPrices() {
  const s = await getService(); if (!s) return PLANS;
  try {
    const details = await s.getDetails(PLANS.map(p => p.sku));
    return PLANS.map(p => {
      const d = details.find(x => x.itemId === p.sku);
      if (!d) return p;
      const price = new Intl.NumberFormat(undefined, { style: 'currency', currency: d.price.currency }).format(d.price.value);
      let monthly = p.monthly;
      if (p.sku === 'pro_yearly') monthly = new Intl.NumberFormat(undefined, { style: 'currency', currency: d.price.currency }).format(d.price.value / 12) + ' / month';
      return { ...p, price, monthly };
    });
  } catch (e) { return PLANS; }
}

// Uygulama açılırken: Google Play'deki geçerli satın almaları kontrol et.
// Henüz onaylanmamış bir satın alma varsa (ör. satın alırken internet koptuysa) sunucuya tekrar gönderilir.
export async function refreshEntitlement() {
  const s = await getService(); if (!s) return isPro();
  try {
    const owned = (await s.listPurchases()).filter(x => PLANS.some(p => p.sku === x.itemId));
    let match = null;
    for (const x of owned) {
      if (!ackedTokens().includes(x.purchaseToken)) {
        const v = await verifyOnServer(x.itemId, x.purchaseToken);
        if (v && v.active) markAcked(x.purchaseToken);
        if (v && !v.active) continue;          // beklemede ya da iptal: Pro verme
      }
      match = x; break;
    }
    prefs.set('pro', match ? { sku: match.itemId, checkedAt: Date.now() } : null);
  } catch (e) { /* çevrimdışı: son bilinen durumu koru */ }
  return isPro();
}

// Satın alma: Google Play'in ödeme ekranını açar, sonra sunucuya onaylatır
export async function purchase(sku) {
  const s = await getService();
  if (!s) return { ok: false, reason: 'unavailable' };
  let res;
  try {
    const req = new PaymentRequest([{ supportedMethods: BILLING, data: { sku } }],
      { total: { label: 'Total', amount: { currency: 'USD', value: '0' } } });   // tutar Google Play'den gelir, bu alan yok sayılır
    res = await req.show();
  } catch (e) {
    return { ok: false, reason: e?.name === 'AbortError' ? 'cancelled' : 'error' };
  }
  const token = res.details?.purchaseToken || res.details?.token;
  const v = token ? await verifyOnServer(sku, token) : null;
  if (v && !v.active) {
    await res.complete('fail');
    return { ok: false, reason: v.pending ? 'pending' : 'error' };
  }
  await res.complete('success');
  // v null ise sunucuya ulaşılamadı: ödeme Google'da tamamlandı, Pro'yu açıyoruz;
  // onay, uygulama bir sonraki açılışta refreshEntitlement ile tekrar denenir (3 gün süre var).
  if (v && v.active) markAcked(token);
  prefs.set('pro', { sku, purchasedAt: Date.now() });
  return { ok: true };
}

/* ---------- Sınır kontrolleri ---------- */
const own = ps => ps.filter(p => !(p.tags || []).includes('sample'));
export async function canAddProject() { return isPro() || own(await allProjects()).length < FREE.projects; }
export const canAddCounter = p => isPro() || (p.counters || []).length < FREE.counters;
export const canAddReminder = p => isPro() || (p.reminders || []).length < FREE.reminders;
