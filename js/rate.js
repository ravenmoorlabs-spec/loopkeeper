// Google Play uygulama içi değerlendirme. Sadece mutlu anlarda (yeni rozet, günlük hedef)
// ve kurulumdan en az 3 gün sonra istenir; 90 günde en fazla bir kez, toplam 3 kez.
import { prefs } from './db.js';
import { isNative, N } from './native.js';

export const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.ravenmoorlabs.loopkeeper';
const DAY = 86400000;

export function markInstall() {
  if (!prefs.get('first-seen', 0)) prefs.set('first-seen', Date.now());
}

export async function maybeAskReview() {
  try {
    if (!isNative || !N || typeof N.requestReview !== 'function') return;
    if (window.__tourTest || navigator.webdriver) return;
    const now = Date.now(), first = +prefs.get('first-seen', 0) || now;
    const last = +prefs.get('review-last', 0) || 0, n = +prefs.get('review-n', 0) || 0;
    if (now - first < 3 * DAY || now - last < 90 * DAY || n >= 3) return;
    prefs.set('review-last', now); prefs.set('review-n', n + 1);
    await N.requestReview();
  } catch (e) { /* kritik değil */ }
}
