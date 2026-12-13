// İPLİK MODELİ: iplik kalınlıkları, uzunluk hesapları, birimler ve projelere ayırma.
import { locale } from './i18n.js';
import { uid, allYarns, putYarn, prefs, allProjects } from './db.js';
import { isPro } from './pro.js';
import { esc } from './ui.js';

// Standart iplik kalınlıkları (Craft Yarn Council sınıflandırmasına göre)
export const WEIGHTS = [
  ['lace', 'Lace'], ['fingering', 'Fingering'], ['sport', 'Sport'], ['dk', 'DK'],
  ['worsted', 'Worsted'], ['aran', 'Aran'], ['bulky', 'Bulky'], ['superbulky', 'Super bulky']
];
export const weightLabel = k => WEIGHTS.find(w => w[0] === k)?.[1] || '';

export const PRESET_COLORS = ['#f2efe9', '#1f1f24', '#8a8f99', '#c0392b', '#e8743b', '#f2c14e', '#7fb069', '#2e7d5b', '#3aa6b9', '#2f5aa8', '#6c4ab6', '#c45a9b', '#e7a1b0', '#a0785a', '#5b3a29', '#d9c3a5'];

export function newYarn(f = {}) {
  return { id: uid(), brand: '', name: '', colorName: '', color: '#e8743b', weight: 'worsted', fiber: '', dyeLot: '',
    skeins: 1, metersPerSkein: 0, gramsPerSkein: 100, location: '', notes: '', photoId: null, allocations: [],
    createdAt: Date.now(), updatedAt: Date.now(), ...f };
}

/* ---------- Birimler ---------- */
export const units = () => prefs.get('units', 'metric');
export const YD = 1.09361;
// metre → "760 m" / "1.2 km" ya da "831 yd"
export function fmtLen(m, compact = false) {
  if (!m) return units() === 'imperial' ? '0 yd' : '0 m';
  if (units() === 'imperial') { const yd = m * YD; return compact && yd >= 1000 ? (yd / 1000).toFixed(1).replace('.0', '') + 'k yd' : Math.round(yd).toLocaleString(locale()) + ' yd'; }
  return m >= (compact ? 1000 : 10000) ? (m / 1000).toFixed(1).replace('.0', '') + ' km' : Math.round(m).toLocaleString(locale()) + ' m';
}
// Formdaki "çile başına uzunluk" alanı kullanıcının birimiyle gösterilir
export const lenToInput = m => m ? Math.round(units() === 'imperial' ? m * YD : m) : '';
export const inputToLen = v => { const n = parseFloat(v) || 0; return units() === 'imperial' ? n / YD : n; };

/* ---------- Hesaplar ---------- */
const round = n => Math.round(n * 100) / 100;
export const allocated = y => round((y.allocations || []).reduce((s, a) => s + (a.skeins || 0), 0));
export const available = y => round(Math.max(0, y.skeins - allocated(y)));
export const totalLen = y => y.skeins * (y.metersPerSkein || 0);
export const totalGrams = y => y.skeins * (y.gramsPerSkein || 0);
export const fmtSkeins = n => (Math.round(n * 100) / 100).toString().replace(/\.0+$/, '') + (n === 1 ? ' skein' : ' skeins');
export const displayName = y => [y.brand, y.name].filter(Boolean).join(' ') || 'Unnamed yarn';

// Silinmiş projelere ait ayırmaları temizler
export async function pruneAllocations(yarns) {
  const ids = new Set((await allProjects()).map(p => p.id));
  for (const y of yarns) {
    const before = (y.allocations || []).length;
    y.allocations = (y.allocations || []).filter(a => ids.has(a.projectId));
    if (y.allocations.length !== before) await putYarn(y);
  }
  return yarns;
}

/* ---------- Ücretsiz plan sınırı ---------- */
export const FREE_YARNS = 5;
export async function canAddYarn() { return isPro() || (await allYarns()).filter(y => !y.sample).length < FREE_YARNS; }

/* ---------- İplik yumağı çizimi (fotoğraf yoksa) ---------- */
function shade(hex, k) {   // k<0 koyulaştırır, k>0 açar
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = k < 0 ? 0 : 255, p = Math.abs(k);
  r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
export function yarnArt(color = '#e8743b') {
  const c = /^#[0-9a-f]{6}$/i.test(color) ? color : '#e8743b';
  const dark = shade(c, -.28), light = shade(c, .25), bg = shade(c, .82);
  return `<svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="160" height="120" fill="${bg}"/>
    <ellipse cx="82" cy="104" rx="40" ry="6" fill="${esc(dark)}" opacity=".18"/>
    <circle cx="80" cy="60" r="38" fill="${c}"/>
    <g fill="none" stroke="${dark}" stroke-width="2.2" stroke-linecap="round" opacity=".55">
      <path d="M46 44c18 4 40 18 50 48"/><path d="M52 32c18 8 34 24 42 54"/><path d="M64 25c14 10 26 28 30 56"/>
      <path d="M44 64c20-6 44-2 62 14"/><path d="M48 80c18-10 40-12 58-4"/>
    </g>
    <g fill="none" stroke="${light}" stroke-width="2" stroke-linecap="round" opacity=".7">
      <path d="M58 36c10 2 22 8 30 18"/><path d="M50 52c10-2 22 0 32 6"/>
    </g>
    <path d="M110 78c10 6 18 6 26 0" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
}

/* ---------- Örnek stok ---------- */
export async function seedYarns() {
  if (prefs.get('sample-yarn-v1', false)) return;
  prefs.set('sample-yarn-v1', true);
  if ((await allYarns()).length) return;
  const ps = await allProjects();
  const pid = n => ps.find(p => p.name === n && p.sample)?.id;
  const items = [
    { brand: 'Hearthside', name: 'Chunky', colorName: 'Spice', color: '#e8743b', weight: 'bulky', fiber: '100% acrylic', skeins: 4, metersPerSkein: 144, gramsPerSkein: 100, dyeLot: '4471', location: 'Basket by the sofa', a: [['Granny square blanket', 2]] },
    { brand: 'Hearthside', name: 'Chunky', colorName: 'Denim', color: '#2f5aa8', weight: 'bulky', fiber: '100% acrylic', skeins: 3, metersPerSkein: 144, gramsPerSkein: 100, a: [['Granny square blanket', 2]] },
    { brand: 'Meadow', name: 'Merino DK', colorName: 'Light grey', color: '#b8bcc4', weight: 'dk', fiber: '100% merino wool', skeins: 2, metersPerSkein: 105, gramsPerSkein: 50, a: [['Ribbed beanie', 1]] },
    { brand: 'Brightloom', name: 'Cotton 4-ply', colorName: 'Snow white', color: '#f2efe9', weight: 'fingering', fiber: '100% cotton', skeins: 5, metersPerSkein: 125, gramsPerSkein: 50, location: 'Drawer 2', a: [['Amigurumi bunny', 2]] },
    { brand: 'Brightloom', name: 'Cotton 4-ply', colorName: 'Old rose', color: '#e7a1b0', weight: 'fingering', fiber: '100% cotton', skeins: 2, metersPerSkein: 125, gramsPerSkein: 50, a: [['Amigurumi bunny', 1]] },
    { brand: 'Cloudspun', name: 'Super Bulky', colorName: 'Fig', color: '#8a6a5c', weight: 'superbulky', fiber: 'Acrylic and wool', skeins: 1, metersPerSkein: 97, gramsPerSkein: 170, notes: 'Leftover from the cardigan.' }
  ];
  for (const it of items) {
    const { a = [], ...rest } = it;
    await putYarn(newYarn({ ...rest, sample: true, allocations: a.map(([n, s]) => ({ projectId: pid(n), skeins: s })).filter(x => x.projectId) }));
  }
}
