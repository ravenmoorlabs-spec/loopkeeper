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

// Uygulama açılırken: Google Play'deki geçerli satın almaları kontrol et
export async function refreshEntitlement() {
  const s = await getService();
  if (!s) { if (!devHost()) prefs.set('pro', null); return isPro(); }
  try {
    const owned = await s.listPurchases();
    const match = owned.find(x => PLANS.some(p => p.sku === x.itemId));
    prefs.set('pro', match ? { sku: match.itemId, checkedAt: Date.now() } : null);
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
    await res.complete('success');
    // NOT: Google Play, onaylanmayan satın almaları 3 gün içinde iade eder.
    // Play Console'da test satın almasıyla onay (acknowledge) adımı mutlaka doğrulanmalı.
    prefs.set('pro', { sku, purchasedAt: Date.now() });
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: e?.name === 'AbortError' ? 'cancelled' : 'error' };
  }
}

/* ---------- Sınır kontrolleri ---------- */
const own = ps => ps.filter(p => !p.sample);
export async function canAddProject() { return isPro() || own(await allProjects()).length < FREE.projects; }
export const canAddCounter = p => isPro() || (p.counters || []).length < FREE.counters;
export const canAddReminder = p => isPro() || (p.reminders || []).length < FREE.reminders;
