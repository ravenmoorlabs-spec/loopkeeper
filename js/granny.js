// GRANNY KARE ÜRETİCİSİ
// Her kare bir tur dizisinden oluşur: R (başlangıç halkası), G (klasik granny turu), S (dolu çubuk turu),
// H (dolu yarım çubuk turu), B (sık iğne kenar). Her turun ilmek sayısı hesaplanır ve kontrol edilir;
// tarif satırları çevrilebilir kalıplardan ({a}, {b} yer tutucuları) üretilir, kare de SVG ile çizilir.
import { td, fmtNum } from './i18n.js';

// Tur türleri: ilmek, satırdaki ilmek adı, yükseklik (DK iplikte cm), ilmek başına iplik (DK, metre)
const ST = { R: ['dc', 1.0, .15], G: ['dc', 1.0, .15], S: ['dc', 1.0, .15], H: ['hdc', .8, .11], B: ['sc', .5, .07] };

// Kuralı bozan dizileri reddeder: granny turu yalnızca başlangıç ya da granny turunun üstüne gelir.
export function validSeq(seq) {
  if (seq[0] !== 'R' || seq.length < 3) return false;
  for (let i = 1; i < seq.length; i++) {
    if (!'GSHB'.includes(seq[i])) return false;
    if (seq[i] === 'G' && !'RG'.includes(seq[i - 1])) return false;
    if (seq[i - 1] === 'B' && seq[i] !== 'B') return false;            // kenardan sonra yalnızca kenar
  }
  return true;
}

// Her turun durumu: granny → yan başına küme (n) ve kenardaki ch-1 boşlukları; dolu → yan başına ilmek (s)
export function countRounds(seq) {
  const out = [];
  let st = { kind: 'g', n: 1 };                                         // R1: her yanda 1 küme (3 dc)
  out.push({ t: 'R', perSide: 3, total: 12, clusters: 4 });
  for (let i = 1; i < seq.length; i++) {
    const t = seq[i];
    if (t === 'G') {
      const n = st.n + 1;                                               // her granny turu yana bir küme ekler
      st = { kind: 'g', n };
      out.push({ t, clusters: n, perSide: 3 * n, total: 12 * n, spaces: n - 1 });
    } else {
      // dolu tur: alttaki her ilmeğe ve (granny'nin üstündeyse) her ch-1 boşluğuna 1 ilmek, köşelerde yan başına 2 (dc/hdc) ya da 1 (sc)
      const below = st.kind === 'g' ? 3 * st.n + Math.max(0, st.n - 1) : st.s;
      const add = t === 'B' ? 2 : 4;
      const s = below + add;
      out.push({ t, perSide: s, total: 4 * s, overGranny: st.kind === 'g' && st.n > 1 });
      st = { kind: 's', s };
    }
  }
  return out;
}

// Bağımsız kontrol: her turun yan sayısını ilmek ilmek "örerek" yeniden bulur ve countRounds ile karşılaştırır
export function verify(seq) {
  if (!validSeq(seq)) return 'invalid sequence';
  const c = countRounds(seq);
  // yanı ilmek listesi olarak modelle (köşe boşlukları dahil değil)
  let side = ['d', 'd', 'd'];                                           // R1
  for (let i = 1; i < seq.length; i++) {
    const t = seq[i];
    let next;
    if (t === 'G') {
      // köşe yarısı küme (3) + alttaki her ch-1 boşluğuna ch1 + küme + ch1 + köşe yarısı küme
      const spaces = side.filter(x => x === 'c').length;
      next = ['d', 'd', 'd'];
      for (let k = 0; k < spaces + 1; k++) next.push('c', 'd', 'd', 'd');   // R1'in üstünde boşluk yok → yalnızca köşe kümeleri
      if (i === 1) next = ['d', 'd', 'd', 'c', 'd', 'd', 'd'];
    } else {
      const k = t === 'B' ? 1 : 2;
      next = [...Array(k).fill('d'), ...side.map(() => 'd'), ...Array(k).fill('d')];
    }
    side = next;
    const sts = side.filter(x => x === 'd').length;
    if (sts !== c[i].perSide) return `round ${i + 1}: counted ${sts}, expected ${c[i].perSide}`;
    if (t === 'G' && sts / 3 !== c[i].clusters) return `round ${i + 1}: clusters`;
  }
  return '';
}

// Tarif satırları (İngilizce kalıplar; çeviri td ile, sayılar sonra yerleştirilir)
const f = (key, a = '', b = '') => td(String(key).replace('{a}', a).replace('{x}', a).replace('{b}', b));
export const GK = {
  ring: 'With color {x}, make a magic ring.',
  r1: 'Rnd 1: ch 3 (counts as 1 dc), 2 dc in ring, *ch 2, 3 dc in ring* 3 times, ch 2, join with sl st to top of ch-3 (12 dc).',
  newc: 'Fasten off. Join color {x} in any corner space.',
  same: 'Sl st to the next corner space.',
  g2: 'Rnd {a}: ch 3, (2 dc, ch 2, 3 dc) in the same corner space, *ch 1, (3 dc, ch 2, 3 dc) in the next corner space* 3 times, ch 1, join (2 clusters on each side).',
  g: 'Rnd {a}: ch 3, (2 dc, ch 2, 3 dc) in the same corner space, *ch 1, (3 dc, ch 1) in each ch-1 space along the side, (3 dc, ch 2, 3 dc) in the next corner space* 3 times, ch 1, (3 dc, ch 1) in each ch-1 space along the last side, join ({b} clusters on each side).',
  sg: 'Rnd {a}: ch 3, (dc, ch 2, 2 dc) in the same corner space, dc in each dc and in each ch-1 space along the sides, (2 dc, ch 2, 2 dc) in each of the other 3 corner spaces, join ({b} dc on each side).',
  ss: 'Rnd {a}: ch 3, (dc, ch 2, 2 dc) in the same corner space, dc in each st along the sides, (2 dc, ch 2, 2 dc) in each of the other 3 corner spaces, join ({b} dc on each side).',
  hg: 'Rnd {a}: ch 2, (hdc, ch 2, 2 hdc) in the same corner space, hdc in each dc and in each ch-1 space along the sides, (2 hdc, ch 2, 2 hdc) in each of the other 3 corner spaces, join ({b} hdc on each side).',
  hs: 'Rnd {a}: ch 2, (hdc, ch 2, 2 hdc) in the same corner space, hdc in each st along the sides, (2 hdc, ch 2, 2 hdc) in each of the other 3 corner spaces, join ({b} hdc on each side).',
  bg: 'Rnd {a}: ch 1, (sc, ch 2, sc) in the same corner space, sc in each dc and in each ch-1 space along the sides, (sc, ch 2, sc) in each of the other 3 corner spaces, join to the first sc ({b} sc on each side).',
  bs: 'Rnd {a}: ch 1, (sc, ch 2, sc) in the same corner space, sc in each st along the sides, (sc, ch 2, sc) in each of the other 3 corner spaces, join to the first sc ({b} sc on each side).',
  end: 'Fasten off, weave in the ends and block the square.',
};
export function patternLines(seq, colors) {
  const c = countRounds(seq), L = [];
  const order = [...new Set(colors)], letter = i => String.fromCharCode(65 + order.indexOf(colors[i]));
  L.push(f(GK.ring, letter(0)));
  L.push(f(GK.r1));
  for (let i = 1; i < seq.length; i++) {
    const r = c[i], t = seq[i], over = r.overGranny ? 'g' : 's';
    L.push(colors[i] !== colors[i - 1] ? f(GK.newc, letter(i)) : f(GK.same));
    const key = t === 'G' ? (i === 1 ? 'g2' : 'g') : (t === 'S' ? 's' : t === 'H' ? 'h' : 'b') + over;
    L.push(f(GK[key], i + 1, t === 'G' ? r.clusters : r.perSide));
  }
  L.push(f(GK.end));
  return L;
}

// Ölçü (DK, cm), iplik (DK, metre), süre (dk)
export function stats(seq) {
  const c = countRounds(seq);
  let w = 3.5, m = 0, sts = 0;
  c.forEach((r, i) => { const [, h, y] = ST[seq[i]]; if (i) w += 2 * h; m += r.total * y + (seq[i] === 'G' ? r.total / 3 * .03 : 0); sts += r.total; });
  return { cm: Math.round(w), meters: Math.round(m * 1.1), mins: Math.max(10, Math.round(sts / 10 / 5) * 5), rounds: seq.length, sts };
}

/* ---------- Çizim ---------- */
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * k)))); return `rgb(${c})`; };
export function drawSquare(seq, pal, size = 200, back = '#c8d0c9') {
  const c = countRounds(seq), S = size, mid = S / 2, out = [];
  const hs = seq.map(t => ST[t][1]), tot = 1.75 + hs.slice(1).reduce((a, b) => a + b, 0);
  const k = (S / 2 - 8) / tot, bands = [[0, 1.75 * k]];
  for (let i = 1; i < seq.length; i++) { const r0 = bands[i - 1][1]; bands.push([r0, r0 + hs[i] * k]); }
  const R = bands[bands.length - 1][1];
  out.push(`<rect x="${mid - R - 4}" y="${mid - R - 4}" width="${2 * R + 8}" height="${2 * R + 8}" rx="${S * .07}" fill="${back}"/>`);
  // ilmek: taban (x,y) noktasından yukarı doğru, açı (derece), boy ve en
  const post = (x, y, len, w, ang, col, dark) => {
    const r = Math.min(w / 2, len / 2);
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)})"><rect x="${(-w / 2).toFixed(1)}" y="${(-len).toFixed(1)}" width="${w.toFixed(1)}" height="${len.toFixed(1)}" rx="${r.toFixed(1)}" fill="${col}" stroke="${dark}" stroke-width="${Math.max(.5, w * .1).toFixed(2)}"/>`
      + (len > w * 1.6 ? `<path d="M${(-w * .18).toFixed(1)} ${(-len * .82).toFixed(1)}L${(w * .18).toFixed(1)} ${(-len * .52).toFixed(1)}M${(-w * .18).toFixed(1)} ${(-len * .5).toFixed(1)}L${(w * .18).toFixed(1)} ${(-len * .2).toFixed(1)}" stroke="${dark}" stroke-width="${Math.max(.4, w * .08).toFixed(2)}" opacity=".55" fill="none"/>` : '') + '</g>';
  };
  for (let i = 0; i < seq.length; i++) {
    const [a, b] = bands[i], col = pal[i], dark = shade(col, .62), t = seq[i], h = b - a;
    let g = '';
    if (t === 'R') {
      // 4 küme merkezden dışarı
      for (let q = 0; q < 4; q++) for (const d of [-1, 0, 1]) g += `<g transform="rotate(${q * 90} ${mid} ${mid})">${post(mid + d * h * .3, mid - h * .12, h * .9, h * .3, d * 16, col, dark)}</g>`;
    } else if (t === 'G') {
      const n = c[i].clusters, slot = 2 * a / Math.max(1, n - 1 + .0001);
      for (let side = 0; side < 4; side++) {
        let sg = '';
        for (let j = 0; j < n; j++) {
          // kümeler alttaki boşlukların üstüne oturur: köşelerde yarım küme, aradakiler eşit aralıklı
          const u = n === 1 ? 0 : -a + (2 * a) * j / (n - 1), cw = Math.min(h * 1.05, (2 * b) / n * .9);
          for (const d of [-1, 0, 1]) sg += post(mid + u + d * cw * .3, mid - a + h * .05, h * .98, cw * .36, d * 17 + (j === 0 ? -10 : j === n - 1 ? 10 : 0), col, dark);
        }
        g += `<g transform="rotate(${side * 90} ${mid} ${mid})">${sg}</g>`;
      }
    } else {
      // dolu turlar: yan boyunca sık ilmekler (sc kısa ve yuvarlak)
      const n = Math.min(c[i].perSide, 48), sc = t === 'B';
      for (let side = 0; side < 4; side++) {
        let sg = '';
        for (let j = 0; j < n; j++) {
          const x = mid - b + (2 * b) * (j + .5) / n, w = (2 * b) / n * (sc ? .95 : .82);
          sg += sc ? `<ellipse cx="${x.toFixed(1)}" cy="${(mid - a - h * .5).toFixed(1)}" rx="${(w / 2).toFixed(1)}" ry="${(h * .48).toFixed(1)}" fill="${col}" stroke="${dark}" stroke-width=".6"/>`
            : post(x, mid - a + h * .04, h * .98, w, (j / (n - 1) - .5) * 10, col, dark);
        }
        g += `<g transform="rotate(${side * 90} ${mid} ${mid})">${sg}</g>`;
      }
    }
    out.push(g);
  }
  return `<svg viewBox="0 0 ${S} ${S}" xmlns="http://www.w3.org/2000/svg" role="img">${out.join('')}</svg>`;
}

/* ---------- Koleksiyon: 40 kare ---------- */
// Yapılar (ad, tur dizisi) ve renk düzenleri (ad, renk listesi, tur→renk eşlemesi)
const STRUCT = [
  ['Classic granny', 'RGGG'], ['Classic granny', 'RGGGG'], ['Classic granny', 'RGGGGG'], ['Classic granny', 'RGGGGGG'],
  ['Solid square', 'RSSS'], ['Solid square', 'RSSSS'], ['Solid square', 'RSSSSS'],
  ['Framed granny', 'RGGS'], ['Framed granny', 'RGGGS'], ['Framed granny', 'RGGGSS'], ['Framed granny', 'RGGGGSS'],
  ['Granny with edging', 'RGGGB'], ['Granny with edging', 'RGGGGB'], ['Granny with edging', 'RGGGGGB'],
  ['Soft frame granny', 'RGGGHB'], ['Bordered solid square', 'RSSSB'], ['Bordered solid square', 'RSSSSB'],
  ['Half double square', 'RHHHB'], ['Half double square', 'RHHHH'], ['Framed granny', 'RGGGGHB'],
];
const PALS = [
  ['Sunset', ['#f2c14e', '#f08a4b', '#e5554f', '#b8336a', '#7b2d6b', '#3d2a4f', '#f7ead9']],
  ['Ocean', ['#e8f4f2', '#9fd8e0', '#4fb3c9', '#2a7fb0', '#1d4f86', '#13305c', '#f7f3ea']],
  ['Meadow', ['#f6e27a', '#b7d66b', '#6dbb6a', '#3d9566', '#25704f', '#f4efe2', '#8a6a4a']],
  ['Berry', ['#f7c6d0', '#e98aa8', '#c9467a', '#8c2155', '#5a1340', '#f5ece6', '#2b1a24']],
  ['Licorice', ['#f08bb1', '#8fc3e6', '#a5cf5a', '#b35aa0', '#f4c842', '#2a2a33', '#2a2a33']],
  ['Lemonade', ['#fff3a6', '#ffd84f', '#ffb347', '#f7f4ec', '#6fc3b2', '#2f8f83', '#2f8f83']],
  ['Lavender', ['#f3ecfb', '#d7c4f1', '#b59ae6', '#8a6fd1', '#6a4fb6', '#4a347f', '#f7f3ea']],
  ['Autumn', ['#f3d9a4', '#e3a64a', '#c46b2e', '#8f3d23', '#5a2a1c', '#2e5d4b', '#f4ece0']],
  ['Mint', ['#ffffff', '#d9f2e6', '#a8e0c8', '#6cc4a1', '#3b9e7b', '#23705a', '#ffffff']],
  ['Rose garden', ['#fbe3e8', '#f4a9b8', '#e0607e', '#a8cf8e', '#5e9c5a', '#f8f1ea', '#3e6b3b']],
];
// Renk eşleme: her tur sırayla paletin bir rengini alır; çerçeve/kenar turları paletin son renklerini kullanır
function mapColors(seq, mode) {
  return seq.split('').map((t, i) => {
    if (mode === 'frame' && 'SHB'.includes(t) && seq.includes('G')) return t === 'B' ? 6 : 5;
    if (mode === 'two') return i % 2 ? 2 : 0;
    return Math.min(i, 6);
  });
}

export const GRANNIES = [];
STRUCT.forEach(([name, seq], si) => {
  for (let v = 0; v < 2; v++) {
    const pi = (si * 2 + v * 3) % PALS.length, [pname, pal] = PALS[pi];
    const mode = 'SHB'.split('').some(x => seq.includes(x)) && seq.includes('G') ? 'frame' : (v && seq.length <= 5 ? 'two' : 'scrap');
    const colors = mapColors(seq, mode);
    const id = `g${String(GRANNIES.length + 1).padStart(2, '0')}`;
    GRANNIES.push({ id, name, palName: pname, seq: seq.split(''), colors, pal: colors.map(c => pal[c]), level: seq.length > 6 || seq.includes('H') ? 'Intermediate' : (seq.includes('S') || seq.includes('B') ? 'Easy' : 'Beginner'),
      free: GRANNIES.length < 6 });
  }
});
export const grannyTitle = g => `${td(g.name)} · ${td(g.palName)}`;
export const colorCount = g => new Set(g.colors).size;
export { fmtNum };
