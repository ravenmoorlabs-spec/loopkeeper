// Amigurumi ve daire kalıbı üretici: top, düz daire ve tüp için tur tur sık iğne (sc) kalıbı yazar.
// Ölçüler "base" uzunluğundaki (10 cm ya da 4 inç) ilmek ve tur sayısıyla hesaplanır.

// Arttırma turu: 6 eşit bölüm. Tek turlarda arttırmalar kaydırılır ki iş altıgen olmasın.
function incRound(n) {
  if (n === 1) return `6 sc in a magic ring (6)`;
  if (n === 2) return `inc in each st around (12)`;
  const k = n - 2;
  if (n % 2 && k >= 2) { const h = Math.floor(k / 2); return `${h} sc, inc, *${k} sc, inc* x5, ${k - h} sc (${6 * n})`; }
  return `*${k} sc, inc* x6 (${6 * n})`;
}
function decRound(m) {   // 6(m+1) → 6m
  if (m === 1) return `dec around (6)`;
  const k = m - 1;
  if (m % 2 && k >= 2) { const h = Math.floor(k / 2); return `${h} sc, dec, *${k} sc, dec* x5, ${k - h} sc (${6 * m})`; }
  return `*${k} sc, dec* x6 (${6 * m})`;
}

/**
 * @param shape 'ball' | 'circle' | 'tube'
 * @param size  çap (aynı birimde)
 * @param len   tüp boyu
 * @param sts   base uzunluktaki ilmek sayısı
 * @param rows  base uzunluktaki tur sayısı
 */
export function makeRounds(shape, size, len, sts, rows, base) {
  const sw = base / sts, rh = base / rows;
  const lines = [];
  let r = 0;
  const add = t => lines.push(`Rnd ${++r}: ${t}`);
  if (shape === 'circle') {
    const R = Math.max(1, Math.round(size / 2 / rh));
    for (let n = 1; n <= R; n++) add(incRound(n));
    lines.push('Fasten off and weave in the ends.');
    return { lines, rounds: r, max: 6 * R };
  }
  const k = Math.max(2, Math.round(Math.PI * size / sw / 6));     // en geniş turda 6k ilmek
  for (let n = 1; n <= k; n++) add(incRound(n));
  if (shape === 'tube') {
    const even = Math.max(1, Math.round(len / rh));
    for (let i = 0; i < even; i++) add(`sc in each st around (${6 * k})`);
    lines.push('Fasten off, leaving a long tail for sewing.');
    return { lines, rounds: r, max: 6 * k };
  }
  // top: yüzey boyunca yarım çevre kadar tur
  const total = Math.max(2 * k, Math.round(Math.PI * size / 2 / rh));
  const even = Math.max(1, total - (2 * k - 1));
  for (let i = 0; i < even; i++) add(`sc in each st around (${6 * k})`);
  for (let m = k - 1; m >= 1; m--) {
    if (6 * m === 12 || (k <= 3 && m === k - 1)) lines.push('Stuff firmly.');
    add(decRound(m));
  }
  lines.push('Fasten off, close the hole and weave in the end.');
  return { lines, rounds: r, max: 6 * k };
}
