/**
 * Loopkeeper – Google Play satın alma onay sunucusu (ücretsiz, Google Apps Script)
 *
 * Uygulama bir satın alma yaptığında { sku, token } gönderir. Bu betik:
 *   1) Satın almayı Google Play Developer API'den doğrular (sahte istekler reddedilir)
 *   2) Henüz onaylanmadıysa onaylar (acknowledge) — yoksa Google 3 gün içinde iade eder
 *   3) { ok: true, active: true/false } döndürür
 * Aynı satın alma tekrar gönderilirse sorun olmaz; yalnızca bekleyenler onaylanır.
 */
const PACKAGE = 'com.ravenmoorlabs.loopkeeper';
const SUBS = ['pro_yearly', 'pro_monthly'];
const ONE_TIME = ['pro_lifetime'];
const API = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' + PACKAGE + '/purchases/';

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const sku = String(body.sku || ''), token = String(body.token || '');
    if (!/^[\w.\-:]{10,2000}$/.test(token)) return json_({ ok: false, error: 'bad token' });
    if (SUBS.indexOf(sku) >= 0) return json_(subscription_(sku, token));
    if (ONE_TIME.indexOf(sku) >= 0) return json_(oneTime_(sku, token));
    return json_({ ok: false, error: 'unknown product' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

// Tarayıcıdan açılınca çalıştığını gösterir
function doGet() { return json_({ ok: true, service: 'loopkeeper-play-ack' }); }

function subscription_(sku, token) {
  const r = call_('get', 'subscriptionsv2/tokens/' + encodeURIComponent(token));
  if (r.code !== 200) return { ok: false, error: 'verify ' + r.code, detail: r.body };
  const sub = r.data;
  const owns = (sub.lineItems || []).some(function (li) { return li.productId === sku; });
  if (!owns) return { ok: false, error: 'product mismatch' };
  const active = ['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD'].indexOf(sub.subscriptionState) >= 0;
  if (sub.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_PENDING') {
    const a = call_('post', 'subscriptions/' + sku + '/tokens/' + encodeURIComponent(token) + ':acknowledge', {});
    if (a.code >= 300) return { ok: false, error: 'acknowledge ' + a.code, detail: a.body };
  }
  return { ok: true, active: active, state: sub.subscriptionState };
}

function oneTime_(sku, token) {
  const r = call_('get', 'products/' + sku + '/tokens/' + encodeURIComponent(token));
  if (r.code !== 200) return { ok: false, error: 'verify ' + r.code, detail: r.body };
  const p = r.data;                       // purchaseState: 0 satın alındı, 1 iptal, 2 beklemede
  if (p.purchaseState !== 0) return { ok: false, error: 'not purchased', state: p.purchaseState };
  if (p.acknowledgementState === 0) {
    const a = call_('post', 'products/' + sku + '/tokens/' + encodeURIComponent(token) + ':acknowledge', {});
    if (a.code >= 300) return { ok: false, error: 'acknowledge ' + a.code, detail: a.body };
  }
  return { ok: true, active: true };
}

function call_(method, path, payload) {
  const opts = { method: method, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } };
  if (payload) { opts.contentType = 'application/json'; opts.payload = JSON.stringify(payload); }
  const res = UrlFetchApp.fetch(API + path, opts);
  const text = res.getContentText();
  let data = null; try { data = JSON.parse(text); } catch (e) {}
  return { code: res.getResponseCode(), data: data, body: text.slice(0, 300) };
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// Kurulumdan sonra editörde bir kez çalıştır: izinleri onaylatır ve API erişimini dener
function testAccess() {
  const r = call_('get', 'products/pro_lifetime/tokens/test-token-for-access-check');
  Logger.log('HTTP ' + r.code + ' — 400/404 normal (sahte token); 401/403 ise API erişimi yok: ' + r.body);
}
