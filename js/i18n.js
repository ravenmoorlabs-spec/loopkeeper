// ÇOKLU DİL: Arayüzdeki tüm metinler js/locales/<dil>.js dosyalarından gelir.
// t('anahtar', { değişken }) → seçili dildeki metin. Çeviri yoksa İngilizcesi gösterilir.
import { prefs } from './db.js';
import en from './locales/en.js';

// Desteklenen diller: kod, kendi dilindeki adı, ses tanıma için bölge kodu
export const LANGS = [
  ['en', 'English', 'en-US'], ['tr', 'Türkçe', 'tr-TR'], ['es', 'Español', 'es-ES'], ['pt', 'Português', 'pt-BR'],
  ['fr', 'Français', 'fr-FR'], ['de', 'Deutsch', 'de-DE'], ['it', 'Italiano', 'it-IT'], ['nl', 'Nederlands', 'nl-NL'],
  ['pl', 'Polski', 'pl-PL'], ['ru', 'Русский', 'ru-RU'], ['uk', 'Українська', 'uk-UA'], ['cs', 'Čeština', 'cs-CZ'],
  ['sv', 'Svenska', 'sv-SE'], ['da', 'Dansk', 'da-DK'], ['nb', 'Norsk', 'nb-NO'], ['fi', 'Suomi', 'fi-FI'],
  ['ja', '日本語', 'ja-JP'], ['ko', '한국어', 'ko-KR'], ['zh', '简体中文', 'zh-CN'], ['id', 'Bahasa Indonesia', 'id-ID']
];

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
export const fmtNum = n => Number(n).toLocaleString(current);
export const locale = () => (current === 'zh' ? 'zh-CN' : current === 'nb' ? 'nb-NO' : current);
// Varsayılan metinli çeviri (sözlük gibi uzun listeler için)
export const td = (key, def) => dict[key] ?? en[key] ?? def;
