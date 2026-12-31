// ÇOKLU DİL: Arayüzdeki tüm metinler js/locales/<dil>.js dosyalarından gelir.
// t('anahtar', { değişken }) → seçili dildeki metin. Çeviri yoksa İngilizcesi gösterilir.
import { prefs } from './db.js';
import { setVoiceWords } from './voice.js';
import en from './locales/en.js';

// Desteklenen diller: kod, kendi dilindeki adı, ses tanıma için bölge kodu
export const LANGS = [
  ['en', 'English', 'en-US'], ['tr', 'Türkçe', 'tr-TR'], ['es', 'Español', 'es-ES'], ['pt', 'Português', 'pt-BR'],
  ['fr', 'Français', 'fr-FR'], ['de', 'Deutsch', 'de-DE'], ['it', 'Italiano', 'it-IT'], ['nl', 'Nederlands', 'nl-NL'],
  ['pl', 'Polski', 'pl-PL'], ['ru', 'Русский', 'ru-RU'], ['uk', 'Українська', 'uk-UA'], ['cs', 'Čeština', 'cs-CZ'],
  ['sv', 'Svenska', 'sv-SE'], ['da', 'Dansk', 'da-DK'], ['nb', 'Norsk', 'nb-NO'], ['fi', 'Suomi', 'fi-FI'],
  ['ja', '日本語', 'ja-JP'], ['ko', '한국어', 'ko-KR'], ['zh', '简体中文', 'zh-CN'], ['id', 'Bahasa Indonesia', 'id-ID'],
  ['ar', 'العربية', 'ar-SA'], ['vi', 'Tiếng Việt', 'vi-VN'], ['th', 'ไทย', 'th-TH'], ['ro', 'Română', 'ro-RO'], ['hu', 'Magyar', 'hu-HU'], ['el', 'Ελληνικά', 'el-GR'],
  ['sk', 'Slovenčina', 'sk-SK'], ['hr', 'Hrvatski', 'hr-HR'], ['bg', 'Български', 'bg-BG'], ['sl', 'Slovenščina', 'sl-SI'], ['lt', 'Lietuvių', 'lt-LT'], ['lv', 'Latviešu', 'lv-LV'], ['et', 'Eesti', 'et-EE']
];

export const RTL = new Set(['ar', 'he', 'fa']);
let dict = en, current = 'en';

// Cihaz dilini desteklenenlerle eşleştir
export function detect() {
  for (const l of navigator.languages || [navigator.language || 'en']) {
    const base = String(l).toLowerCase().split('-')[0];
    const code = base === 'no' || base === 'nn' ? 'nb' : base;
    if (LANGS.some(x => x[0] === code)) return code;
  }
  return 'en';
}

export async function initI18n() {
  let want = prefs.get('lang', 'auto');
  if (want === 'auto' || !LANGS.some(x => x[0] === want)) want = detect();
  current = want;
  if (want !== 'en') {
    try { dict = (await import(`./locales/${want}.js`)).default; } catch (e) { dict = en; current = 'en'; }
  }
  document.documentElement.lang = current;
  document.documentElement.dir = RTL.has(current) ? 'rtl' : 'ltr';
  // Sesli komut kelimeleri: İngilizce her zaman çalışır, seçili dilin kelimeleri eklenir
  const words = k => [...new Set(`${en[k]},${dict[k] || ''}`.split(',').map(w => w.trim().toLowerCase()).filter(Boolean))];
  setVoiceWords({ next: words('voice.next'), back: words('voice.back'), undo: words('voice.undo') });
  return current;
}

export function t(key, vars) {
  let s = dict[key] ?? en[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return s;
}
// Çoğul: t2('project', n) → "1 project" / "4 projects" (dil kurallarına göre)
const PR = {};
export function tn(key, n, vars = {}) {
  PR[current] ||= new Intl.PluralRules(current);
  const form = PR[current].select(n);
  const k = dict[`${key}.${form}`] != null || en[`${key}.${form}`] != null ? `${key}.${form}` : `${key}.other`;
  return t(k, { n: fmtNum(n), ...vars });
}
export const lang = (speech = false) => speech ? (LANGS.find(x => x[0] === current)?.[2] || 'en-US') : current;
const NL = () => (RTL.has(current) ? current + '-u-nu-latn' : current);   // RTL dillerde de 0-9 rakamları
export const fmtNum = n => Number(n).toLocaleString(NL());
// 38 → "%38" (tr), "38 %" (de), "38%" (en)
export const fmtPct = (n, sign = false) => { try { return new Intl.NumberFormat(NL(), { style: 'percent', maximumFractionDigits: 0, signDisplay: sign ? 'always' : 'auto' }).format(n / 100).replace('-', '−'); } catch (e) { return (sign && n > 0 ? '+' : '') + n + '%'; } };
export const locale = () => (current === 'zh' ? 'zh-CN' : current === 'nb' ? 'nb-NO' : RTL.has(current) ? current + '-u-nu-latn' : current);
// İngilizce metnin seçili dildeki karşılığı (yoksa kendisi) — arama gibi yerlerde kullanılır
export const td = s => tr(s) ?? s;

/* ================= EKRAN ÇEVİRMENİ =================
   Ekranlar İngilizce yazılır; bu çevirmen ekrana eklenen her metni sözlükte arar ve seçili dile çevirir.
   - Tam eşleşme: "Shopping list" → "Alışveriş listesi"
   - Kalıp: "Page {a} of {b}" → "Sayfa {a} / {b}" (sayılar ve adlar korunur)
   - Biçimli cümle: <b>…</b> içeren paragraflar bütün olarak çevrilir (dil bilgisi bozulmasın)
   Kullanıcının yazdıkları (proje adı, notlar) translate="no" ile işaretli alanlarda hiç dokunulmaz. */
let exact = null, trCache = new Map(), templates = [], collect = null, observer = null, samples = new Map(), already = new Set();
const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
const INLINE = new Set(['B', 'STRONG', 'I', 'EM', 'BR', 'SPAN']);
const norm = s => s.replace(/\s+/g, ' ').trim();

function compile() {
  exact = new Map(); trCache = new Map(); templates = []; already = new Set();
  // Örnek projelerin/ipliklerin metinleri: form alanlarında da çevrilir (kullanıcı düzenlemediyse)
  samples = new Map((dict.__sample || []).map(k => [norm(k), dict[k]]));
  for (const [k, v] of Object.entries(dict)) {
    if (typeof v !== 'string' || /^[a-z0-9]+(\.[\w-]+)+$/.test(k)) continue;     // t() anahtarlarını atla
    if (v !== k) already.add(norm(v));   // zaten çevrilmiş metin: ikinci kez çevrilmesin
    if (k.includes('\n')) { exact.set(norm(k), v); continue; }
    if (/\{\w+\}/.test(k)) {
      const names = [];
      const re = new RegExp('^' + k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\?\{(\w+)\\?\}/g, (m, n) => { names.push(n); return /^[a-d]$/.test(n) ? '([-+−]?\\d+(?:[.,\\s]\\d+)*)' : '(.+?)'; }) + '$');
      templates.push({ re, names, v, fixed: k.replace(/\{\w+\}/g, '').length });
    } else exact.set(k, v);
  }
  templates.sort((a, b) => b.fixed - a.fixed);   // en çok sabit metni olan önce denensin
}

export function tr(s, slot) {
  if (!exact) return null;
  const key = norm(s); if (!key || !/[A-Za-z]/.test(key)) return null;
  const hit = exact.get(key);
  if (hit != null) return hit;
  // Aynı metin tekrar tekrar geliyor (her ekran açılışında): sonucu hatırla, yüzlerce kalıbı yeniden deneme
  if (!slot && trCache.has(key)) return trCache.get(key);
  for (const tp of templates) {
    const m = key.match(tp.re); if (!m) continue;
    const vals = Object.fromEntries(tp.names.map((n, i) => [n, m[i + 1]]));
    // slot: sözlükte olmayan boşluk değerini çevirecek işlev (kalıp çevirmeni kısaltmaları açar)
    const out = tp.v.replace(/\{(\w+)\}/g, (x, n) => vals[n] != null ? (tr(vals[n]) ?? (slot && !/^[a-d]$/.test(n) ? slot(vals[n]) : vals[n])) : x);
    if (slot) return out;
    if (trCache.size > 5000) trCache.clear();
    trCache.set(key, out); return out;
  }
  if (trCache.size > 5000) trCache.clear();
  trCache.set(key, null);
  if (collect && !collect.has(key)) { collect.add(key); console.debug('I18NMISS ' + key); }
  return null;
}

// Ekrandaki metin zaten seçili dildeyse (td() ile çevrilmiş ya da daha önce çevrilmiş) dokunma.
// Örn. Hollandaca "Open een garen…" İngilizce "Open {x}" kalıbına benzediği için bozuluyordu.
const trDom = s => already.has(norm(s)) ? null : tr(s);
// Metin düğümünü çevir; baştaki/sondaki boşluklar korunur (ortadaki bölünmez boşluk vb. değiştirmeyi bozmasın)
const setText = (n, v) => { const m = n.nodeValue.match(/^(\s*)[\s\S]*?(\s*)$/); n.nodeValue = m[1] + v + m[2]; };
const skip = el => !el || el.closest?.('[translate="no"], script, style, .rd-pages');
const skipText = el => !el || el.closest?.('[translate="no"], script, style, textarea, svg, .rd-pages');
function richKey(el) {
  if (!el.firstElementChild || el.childNodes.length > 12) return null;
  for (const c of el.querySelectorAll('*')) if (!INLINE.has(c.tagName) || (c.tagName === 'SPAN' && c.attributes.length)) return null;
  return norm(el.innerHTML.replace(/<br>/g, '<br>'));
}
function translateTree(root) {
  if (!root || skip(root.nodeType === 1 ? root : root.parentElement)) return;
  if (root.nodeType === 3) { if (skipText(root.parentElement)) return; const v = trDom(root.nodeValue); if (v != null) setText(root, v); return; }
  if (root.nodeType !== 1) return;
  const els = [root, ...root.querySelectorAll('*')];
  const done = new Set();
  // Bir düğüm, zaten bütün olarak çevrilmiş bir öğenin içinde mi? (yukarı doğru bakmak, tüm listeyi taramaktan çok daha hızlı)
  const inDone = n => { if (!done.size) return false; for (let p = n; p; p = p.parentNode) { if (done.has(p)) return true; if (p === root) break; } return false; };
  for (const el of els) {
    if (skip(el)) continue;
    for (const a of ATTRS) { const v0 = el.getAttribute(a); if (v0) { const v = trDom(v0); if (v != null) el.setAttribute(a, v); } }
    if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.value && samples.size) {
      const v = samples.get(norm(el.value)); if (v != null) el.value = v;
    }
    if (!el.closest('svg') && /^(P|H1|H2|H3|LI|LABEL|DIV|SPAN|BUTTON)$/.test(el.tagName) && !inDone(el)) {
      const k = richKey(el);
      if (k && already.has(k)) { done.add(el); continue; }
      if (k) { const v = exact.get(k); if (v != null) { el.innerHTML = v; done.add(el); continue; } if (collect && /[A-Za-z]{3}/.test(el.textContent) && !collect.has('§' + k)) { collect.add('§' + k); console.debug('I18NMISS §' + k); } }
    }
  }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts = []; while (w.nextNode()) texts.push(w.currentNode);
  for (const n of texts) {
    if (inDone(n) || skipText(n.parentElement)) continue;
    const v = trDom(n.nodeValue); if (v != null) setText(n, v);
  }
}

// Uygulama açılırken bir kez çağrılır
export function startTranslator() {
  if (localStorage.getItem('lks-i18nCollect')) { collect = new Set(); window.__i18nMiss = collect; }
  if (current === 'en' && !collect) return;
  compile();
  translateTree(document.body);
  observer = new MutationObserver(list => {
    observer.disconnect();
    for (const m of list) {
      if (m.type === 'characterData') translateTree(m.target);
      else if (m.type === 'attributes') { const v = tr(m.target.getAttribute(m.attributeName) || ''); if (v != null) m.target.setAttribute(m.attributeName, v); }
      else m.addedNodes.forEach(translateTree);
    }
    observer.observe(document.body, OBS);
  });
  observer.observe(document.body, OBS);
}
const OBS = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS };
