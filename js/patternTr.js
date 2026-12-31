// KALIP ÇEVİRMENİ: İngilizce kalıp satırlarındaki kısaltmaları ve sık geçen kelimeleri uygulamanın diline açar.
// Örn. "Row 3: k2tog, yo, ssk, k5" → "Sıra 3: iki ilmeği birlikte düz ör, iplik atma, kaydır, kaydır, ör, düz ilmek 5"
// Tam bir makine çevirisi değildir; sözlükle çalışır, internet gerektirmez ve ücretsizdir.
import { TERMS } from './glossary.js';
import { td, tr, lang } from './i18n.js';

// Sözlükte ayrıca bulunan yazım biçimleri
const ALIASES = { sts: 'sts', st: 'sts', rnds: 'rnd', reps: 'rep', yos: 'yo', chs: 'ch', 'sl sts': 'slst', 'ch sp': 'chsp', sk: 'sk', 'sc dec': 'sc2tog', 'beg ch': 'ch' };
// Tek harfli/kısa kısaltmalar sadece sayıyla birlikteyse ya da tek başına bir "komut" ise çevrilir
const SHORT = new Set(['k', 'p', 'm', 'sl', 'sp', 'tr', 'alt', 'm1']);

// Kısaltma dışındaki sık kelimeler (sırası önemli: uzun ifadeler önce)
export const PHRASES = [
  ['in a magic ring', 'pt:in a magic ring'], ['to form a ring', 'pt:to form a ring'], ['magic ring', 'pt:magic ring'], ['ring', 'pt:ring'],
  ['weave in ends', 'pt:weave in ends'], ['fasten off', 'pt:Fasten off'], ['from hook', 'pt:from hook'], ['to end', 'pt:to end'],
  ['knitwise', 'pt:knitwise'], ['purlwise', 'pt:purlwise'], ['across', 'pt:across'], ['around', 'pt:around'], ['turn', 'pt:turn'],
  ['times', 'pt:times'], ['each', 'pt:each'], ['next', 'pt:next'], ['join', 'pt:join'], ['every', 'pt:every'], ['and', 'pt:and'], ['all', 'pt:all'],
  ['rows', 'rows'], ['row', 'Row'], ['rounds', 'pt:rounds'], ['round', 'Round'], ['stitches', 'stitches'], ['stitch', 'pt:stitch'],
  ['knit', 'Knit'], ['purl', 'Purl'], ['chain', 'Chain'], ['repeat', 'Repeat'], ['skip', 'Skip'], ['work', 'pt:work'],
  ['first', 'pt:first'], ['last', 'pt:last'], ['same', 'pt:same'], ['until', 'pt:until'], ['remaining', 'pt:remaining'],
  ['into', 'pt:into'], ['in', 'pt:in'], ['from', 'pt:from'], ['with', 'pt:with'], ['more', 'pt:more'], ['to', 'pt:to']
];

let built = null;
function build() {
  if (built && built.lang === lang()) return built;
  const labels = new Map();
  const clean = s => s.split(/ — | · /)[0].replace(/\s*\([^)]*\)\s*$/, '').trim();
  for (const [abbr, , key, desc] of TERMS) labels.set(abbr.toLowerCase(), clean(td(desc)));
  const byKey = Object.fromEntries(TERMS.map(([abbr, , key]) => [key, abbr.toLowerCase()]));
  for (const [a, key] of Object.entries(ALIASES)) if (byKey[key] && !labels.has(a)) labels.set(a, labels.get(byKey[key]));
  labels.set('st(s)', labels.get('st(s)') || clean(td('Stitch(es)')));
  // çoğul kısaltmalar çoğul kelimeyle
  labels.set('sts', td('stitches')); labels.set('st', td('pt:stitch').replace(/^pt:/, ''));
  const abbrs = [...labels.keys()].sort((a, b) => b.length - a.length).map(a => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+'));
  // kısaltma + isteğe bağlı bitişik sayı (k2, ch3); harf sınırlarıyla
  const re = new RegExp(`(?<![\\p{L}])(${abbrs.join('|')})(\\d+)?(?![\\p{L}])`, 'giu');
  const tk = k => { const v = td(k); return k.startsWith('pt:') && v === k ? k.slice(3) : v; };
  // Tüm kelime/ifadeler tek bir düzenli ifadede (satır başına tek tarama; eskiden her ifade için ayrı tarama yapılıyordu)
  const wmap = new Map(PHRASES.map(([en, key]) => [en.toLowerCase(), tk(key)]));
  const alts = PHRASES.map(([en]) => en).sort((a, b) => b.length - a.length).map(en => en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+'));
  const words = { re: new RegExp(`(?<![\\p{L}])(?:${alts.join('|')})(?![\\p{L}])`, 'giu'), map: wmap };
  built = { lang: lang(), labels, re, words };
  return built;
}

const lc = (s, l) => (l === 'de' ? s : s.charAt(0).toLocaleLowerCase(l) + s.slice(1));

// Bir satırı çevirir. Değişiklik yoksa aynı metni döndürür.
// Aynı satır tekrar tekrar çevrilmesin (ücretsiz kalıp sayfası ve adım ekranı aynı satırları kullanır)
const LINE_CACHE = new Map();
export function translateLine(line) {
  const ck = lang() + '\u0000' + line;
  const hit = LINE_CACHE.get(ck); if (hit !== undefined) return hit;
  // Sözlükte hazır cümle ya da şablon varsa onu kullan. "Row {a}: {x}" gibi bir şablonda {x} sözlükte yoksa
  // (ör. "k2tog, yo, knit to end") kısaltma çevirmeni açsın; eskiden İngilizce kalıyordu.
  const full = tr(line, x => translateLineRaw(x));
  const res = full != null ? full : translateLineRaw(line);
  if (LINE_CACHE.size > 3000) LINE_CACHE.clear();
  LINE_CACHE.set(ck, res); return res;
}
function translateLineRaw(line) {
  const { labels, re, words } = build();
  const l = lang();
  // Yer tutucular: önce kısaltmalar (kelime listesi bunları bozmasın)
  const keep = [];
  let out = String(line).replace(re, (m, abbr, num, off, all) => {
    const key = abbr.toLowerCase().replace(/\s+/g, ' ');
    if (SHORT.has(key) && !num) {
      // "k" tek başına: virgül, noktalı virgül ya da satır başı/sonu ile çevriliyse komuttur
      const before = all.slice(Math.max(0, off - 2), off), after = all.slice(off + m.length, off + m.length + 2);
      const cmd = /(^|[\s,;:.(*[])$/.test(before) && /^($|[\s,;:.)*\]]|\s+(to|in|into|across|around|until|each|tbl)\b)/i.test(after);
      if (!cmd) return m;
    }
    const lab = labels.get(key); if (!lab) return m;
    keep.push(lc(lab, l) + (num ? ' ' + num : ''));
    return `\u0001${keep.length - 1}\u0002`;
  });
  // Sıra sayıları: 2nd → 2. (dile göre)
  const ORD = { tr: n => n + '.', de: n => n + '.', cs: n => n + '.', da: n => n + '.', fi: n => n + '.', nb: n => n + '.', pl: n => n + '.', hu: n => n + '.', sk: n => n + '.', hr: n => n + '.', sl: n => n + '.', lv: n => n + '.', et: n => n + '.', bg: n => n + '-и', lt: n => n + '-as',
    fr: n => n + 'e', nl: n => n + 'e', es: n => n + 'º', pt: n => n + 'º', it: n => n + 'º', ru: n => n + '-й', uk: n => n + '-й', id: n => 'ke-' + n, sv: n => n + ':e' };
  if (ORD[l]) out = out.replace(/\b(\d+)(st|nd|rd|th)\b/gi, (m, n) => ORD[l](n));
  out = out.replace(words.re, (m, off) => { const w = words.map.get(m.toLowerCase().replace(/\s+/g, ' ')); return w == null ? m : (off === 0 ? w : lc(w, l)); });
  out = out.replace(/\u0001(\d+)\u0002/g, (m, i) => keep[+i]);
  // satır başını büyük harf yap
  return out.charAt(0).toLocaleUpperCase(l) + out.slice(1);
}

export const translateText = text => String(text || '').split('\n').map(s => (s.trim() ? translateLine(s) : s)).join('\n');
