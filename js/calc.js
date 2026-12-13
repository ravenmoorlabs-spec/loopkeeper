// HESAPLAMALAR: Araçlar ekranının matematiği. Ekran kodu yok, sadece hesaplar.

/* ---------- Örgü sıklığı (gauge) ---------- */
// swatchSts ilmek swatchLen uzunlukta → hedef uzunluk için kaç ilmek?
export function stitchesFor(swatchSts, swatchLen, target) {
  if (!(swatchSts > 0 && swatchLen > 0 && target > 0)) return null;
  return Math.round(swatchSts / swatchLen * target);
}
// Kalıbın sıklığı ile senin sıklığın farklıysa: kalıptaki ilmek sayısını kendi sıklığına çevir
export function convertCount(patternCount, patternGauge, yourGauge) {
  if (!(patternCount > 0 && patternGauge > 0 && yourGauge > 0)) return null;
  return Math.round(patternCount / patternGauge * yourGauge);
}

/* ---------- Eşit artırma / eksiltme ---------- */
// cur ilmekten target ilmeğe eşit aralıklarla geçiş talimatı
// Dönüş: { text, steps: [{ n, work, times }], change } ya da { error }
export function spread(cur, target, mode = 'flat') {
  cur = Math.round(cur); target = Math.round(target);
  if (!(cur > 0 && target > 0)) return { error: 'Enter both stitch counts.' };
  const diff = target - cur;
  if (diff === 0) return { error: 'The counts are the same — nothing to change.' };
  const inc = diff > 0, n = Math.abs(diff);
  if (inc && n > cur) return { error: 'That’s more than doubling. Spread it over two rows.' };
  if (!inc && 2 * n > cur) return { error: 'You can decrease at most half of your stitches in one row.' };
  const act = inc ? 'M1' : 'K2tog';
  // Değişikliğe katılmayan düz ilmekler, değişiklikler arasına eşit dağıtılır.
  // Düz örgüde sıra kenarlarla biter (n+1 boşluk), yuvarlak örgüde n boşluk vardır.
  const plain = inc ? cur : cur - 2 * n;
  const gaps = mode === 'round' ? n : n + 1;
  const small = Math.floor(plain / gaps), extra = plain % gaps;
  const segs = Array.from({ length: gaps }, (_, i) => (i < extra ? small + 1 : small));
  // "K7, M1" çiftlerini grupla
  const groups = [];
  for (let i = 0; i < n; i++) { const g = groups[groups.length - 1]; if (g && g.k === segs[i]) g.times++; else groups.push({ k: segs[i], times: 1 }); }
  const step = k => `${k ? `K${k}, ` : ''}${act}`;
  const lines = groups.map(g => g.times > 1 ? `*${step(g.k)}* — repeat ${g.times} times` : step(g.k));
  if (gaps > n && segs[n]) lines.push(`K${segs[n]}`);
  return { lines, inc, n, total: target, segs };
}

/* ---------- İplik yerine iplik ---------- */
// Kalıp: needSkeins çile × needLen uzunluk. Senin ipliğin: yourLen uzunluk/çile → kaç çile?
export function substitute(needSkeins, needLen, yourLen, extraPct = 10) {
  if (!(needSkeins > 0 && needLen > 0 && yourLen > 0)) return null;
  const total = needSkeins * needLen;
  const exact = total / yourLen;
  return { total, exact, buy: Math.ceil(exact * (1 + extraPct / 100)) };
}

/* ---------- Şiş ve tığ numaraları (Craft Yarn Council tablosu) ---------- */
export const NEEDLES = [
  ['2.0', '0', '14'], ['2.25', '1', '13'], ['2.75', '2', '12'], ['3.0', '', '11'], ['3.25', '3', '10'], ['3.5', '4', ''],
  ['3.75', '5', '9'], ['4.0', '6', '8'], ['4.5', '7', '7'], ['5.0', '8', '6'], ['5.5', '9', '5'], ['6.0', '10', '4'],
  ['6.5', '10½', '3'], ['7.0', '', '2'], ['7.5', '', '1'], ['8.0', '11', '0'], ['9.0', '13', '00'], ['10.0', '15', '000'],
  ['12.0', '17', ''], ['15.0', '19', ''], ['19.0', '35', ''], ['25.0', '50', '']
];
export const HOOKS = [
  ['2.25', 'B-1'], ['2.75', 'C-2'], ['3.25', 'D-3'], ['3.5', 'E-4'], ['3.75', 'F-5'], ['4.0', 'G-6'], ['4.5', '7'],
  ['5.0', 'H-8'], ['5.5', 'I-9'], ['6.0', 'J-10'], ['6.5', 'K-10½'], ['8.0', 'L-11'], ['9.0', 'M/N-13'], ['10.0', 'N/P-15'],
  ['15.0', 'P/Q'], ['16.0', 'Q'], ['19.0', 'S']
];

/* ---------- ABD / İngiltere tığ terimleri ---------- */
export const TERMS = [
  ['sc', 'single crochet', 'dc', 'double crochet'],
  ['hdc', 'half double crochet', 'htr', 'half treble'],
  ['dc', 'double crochet', 'tr', 'treble'],
  ['tr', 'treble (triple)', 'dtr', 'double treble'],
  ['dtr', 'double treble', 'trtr', 'triple treble'],
  ['sl st', 'slip stitch', 'ss', 'slip stitch'],
  ['sk', 'skip', 'miss', 'miss'],
  ['yo', 'yarn over', 'yoh', 'yarn over hook'],
  ['gauge', 'gauge', 'tension', 'tension'],
  ['bind off', 'bind off', 'cast off', 'cast off']
];

/* ---------- Birim çevirici ---------- */
export const CONVERT = {
  length: { label: 'Length', units: [['cm', 1], ['in', 2.54], ['m', 100], ['yd', 91.44]] },
  weight: { label: 'Weight', units: [['g', 1], ['oz', 28.3495], ['kg', 1000], ['lb', 453.592]] }
};
export function convert(kind, value, from, to) {
  const u = CONVERT[kind].units, a = u.find(x => x[0] === from)?.[1], b = u.find(x => x[0] === to)?.[1];
  if (!(a && b) || !isFinite(value)) return null;
  return value * a / b;
}
