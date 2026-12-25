// Kodla üretilen kalıplar: dokulu örgü/tığ projeleri ve amigurumi/daire parçaları.
// İlmek sayıları seçilen ipliğin örneğine göre hesaplanır: ölçü aynı kalır, sayılar değişir.
// Her satır sabit bir İngilizce şablondur ({a}, {b} sayı); çevirisi sözlükten gelir.
import { makeRounds } from './rounds.js';

// [10 cm'deki düz örgü ilmeği, 100 g'daki metre, şiş mm, tığ mm]
export const YW = { sport: [24, 300, 3.5, 3.5], dk: [22, 230, 4, 4], worsted: [18, 190, 4.5, 5], aran: [16, 160, 5, 5.5], bulky: [13, 110, 6.5, 6.5] };

// Dokular. f: 10 cm'deki ilmek çarpanı (düz örgüye göre), rows: 10 cm'deki sıra çarpanı,
// mult/add: ilmek sayısı kuralı (mult·k + add), yarn: metre çarpanı, spm: dakikadaki ilmek
export const STITCH = {
  garter: { craft: 'knit', f: 1, rows: 2, mult: 1, add: 0, yarn: 1.1, spm: 22, name: 'Garter stitch' },
  seed: { craft: 'knit', f: 1, rows: 1.6, mult: 2, add: 1, yarn: 1.15, spm: 18, name: 'Seed stitch' },
  moss: { craft: 'knit', f: 1, rows: 1.6, mult: 4, add: 0, yarn: 1.15, spm: 18, name: 'Double moss stitch' },
  rib1: { craft: 'knit', f: 1.3, rows: 1.4, mult: 2, add: 0, yarn: 1.15, spm: 18, name: '1×1 rib' },
  rib2: { craft: 'knit', f: 1.3, rows: 1.4, mult: 4, add: 2, yarn: 1.15, spm: 18, name: '2×2 rib' },
  basket: { craft: 'knit', f: 1, rows: 1.5, mult: 8, add: 0, yarn: 1.15, spm: 18, name: 'Basketweave' },
  griddle: { craft: 'crochet', f: 0.85, rows: 0.85, mult: 2, add: 0, yarn: 1.35, spm: 14, name: 'Griddle stitch' },
  sc: { craft: 'crochet', f: 0.85, rows: 1.05, mult: 1, add: 0, yarn: 1.3, spm: 15, name: 'Single crochet' },
  blo: { craft: 'crochet', f: 0.85, rows: 1.05, mult: 1, add: 0, yarn: 1.3, spm: 15, name: 'Ribbed single crochet' },
  hdc: { craft: 'crochet', f: 0.75, rows: 0.8, mult: 1, add: 0, yarn: 1.3, spm: 13, name: 'Half double crochet' },
  dc: { craft: 'crochet', f: 0.75, rows: 0.55, mult: 1, add: 0, yarn: 1.25, spm: 11, name: 'Double crochet' },
};
const BORDER = { seed: 1, basket: 1 };   // 4 ilmek + 6 sıra ileri örgü kenar

// 20 dokulu proje (cm). n: parça sayısı
export const TEXTURES = [
  { id: 't01', st: 'seed', w: 25, h: 25, wt: 'worsted', title: 'Seed stitch dishcloth', level: 'Beginner', free: true, hue: '#e8b4a0' },
  { id: 't02', st: 'seed', w: 10, h: 10, wt: 'worsted', n: 4, title: 'Seed stitch coasters', level: 'Beginner', hue: '#a7c4a0' },
  { id: 't03', st: 'seed', w: 70, h: 80, wt: 'dk', title: 'Seed stitch baby blanket', level: 'Beginner', hue: '#f2d1c9' },
  { id: 't04', st: 'moss', w: 20, h: 150, wt: 'aran', title: 'Double moss scarf', level: 'Easy', hue: '#8fa9c8' },
  { id: 't05', st: 'rib1', w: 20, h: 160, wt: 'worsted', title: 'Rib knit scarf', level: 'Beginner', hue: '#c98c7a' },
  { id: 't06', st: 'rib2', w: 22, h: 160, wt: 'aran', title: 'Chunky rib scarf', level: 'Easy', hue: '#7f8f6e' },
  { id: 't07', st: 'garter', w: 70, h: 80, wt: 'worsted', title: 'Garter stitch baby blanket', level: 'Beginner', free: true, hue: '#f3e1a6' },
  { id: 't08', st: 'basket', w: 26, h: 26, wt: 'worsted', title: 'Basketweave dishcloth', level: 'Easy', hue: '#b9d3d0' },
  { id: 't09', st: 'basket', w: 70, h: 85, wt: 'dk', title: 'Basketweave baby blanket', level: 'Easy', hue: '#d7c4e2' },
  { id: 't10', st: 'basket', w: 40, h: 40, wt: 'aran', n: 2, pillow: true, title: 'Basketweave pillow cover', level: 'Easy', hue: '#d9b38c' },
  { id: 't11', st: 'griddle', w: 25, h: 25, wt: 'worsted', title: 'Griddle stitch dishcloth', level: 'Easy', free: true, hue: '#f0c08a' },
  { id: 't12', st: 'griddle', w: 75, h: 90, wt: 'worsted', title: 'Griddle stitch blanket', level: 'Easy', hue: '#9cb7a6' },
  { id: 't13', st: 'griddle', w: 30, h: 42, wt: 'worsted', n: 2, title: 'Griddle stitch placemats', level: 'Easy', hue: '#e0a9a9' },
  { id: 't14', st: 'hdc', w: 18, h: 150, wt: 'worsted', title: 'Half double crochet scarf', level: 'Beginner', hue: '#a6b8d8' },
  { id: 't15', st: 'hdc', w: 40, h: 40, wt: 'aran', n: 2, pillow: true, title: 'Half double crochet pillow cover', level: 'Beginner', hue: '#e6c9a8' },
  { id: 't16', st: 'dc', w: 75, h: 90, wt: 'worsted', title: 'Double crochet blanket', level: 'Beginner', hue: '#c7b3d9' },
  { id: 't17', st: 'dc', w: 30, h: 100, wt: 'dk', title: 'Double crochet table runner', level: 'Beginner', hue: '#d8d2c4' },
  { id: 't18', st: 'blo', w: 18, h: 150, wt: 'worsted', title: 'Ribbed crochet scarf', level: 'Easy', hue: '#b98b8b' },
  { id: 't19', st: 'blo', w: 23, h: 23, wt: 'worsted', title: 'Ribbed crochet washcloth', level: 'Easy', hue: '#a9d1e0' },
  { id: 't20', st: 'sc', w: 10, h: 10, wt: 'worsted', n: 4, title: 'Single crochet coasters', level: 'Beginner', free: true, hue: '#e7b7c8' },
];

const near = (x, mult, add, min) => Math.max(min, Math.round((x - add) / mult) * mult + add);
const r5 = x => Math.max(5, Math.round(x / 5) * 5);
const r10 = x => Math.max(10, Math.round(x / 10) * 10);
const f = (s, a, b) => s.replace('{a}', a).replace('{b}', b);

// Bir dokulu proje: satırlar ve bilgiler (seçilen iplik için)
export function buildTexture(t, wt = t.wt) {
  const S = STITCH[t.st], y = YW[wt], knit = S.craft === 'knit';
  const sp = y[0] * S.f / 10;                       // cm başına ilmek
  const bd = BORDER[t.st] ? 8 : 0;                   // iki yanda 4'er ilmek
  const panel = near(t.w * sp - bd, S.mult, S.add, S.mult * 2 + S.add);
  const N = panel + bd;
  const width = N / sp;
  const bordCm = BORDER[t.st] ? Math.round(6 / (y[0] * 2 / 10)) : 0;     // 6 ileri örgü sırası
  const body = Math.max(1, Math.round(t.h - bordCm));
  const L = [];
  if (knit) {
    L.push(f('Cast on {a} sts.', N));
    if (BORDER[t.st]) L.push('Knit 6 rows for the bottom border.');
    if (t.st === 'garter') L.push(f('Knit every row until the piece measures about {a} cm.', t.h));
    if (t.st === 'seed') {
      L.push(BORDER[t.st] ? 'Row 1: k4, *k1, p1* rep to last 5 sts, k5.' : 'Row 1: *k1, p1* rep to last st, k1.');
      L.push(f('Repeat Row 1 until the piece measures about {a} cm.', body));
    }
    if (t.st === 'moss') L.push('Rows 1–2: *k2, p2* rep to end.', 'Rows 3–4: *p2, k2* rep to end.', f('Repeat Rows 1–4 until the piece measures about {a} cm.', t.h));
    if (t.st === 'rib1') L.push('Row 1: *k1, p1* rep to end.', f('Repeat Row 1 until the piece measures about {a} cm.', t.h));
    if (t.st === 'rib2') L.push('Row 1 (RS): k2, *p2, k2* rep to end.', 'Row 2 (WS): p2, *k2, p2* rep to end.', f('Repeat Rows 1–2 until the piece measures about {a} cm.', t.h));
    if (t.st === 'basket') L.push('Rows 1–4: k4, *k4, p4* rep to last 4 sts, k4.', 'Rows 5–8: k4, *p4, k4* rep to last 4 sts, k4.', f('Repeat Rows 1–8 until the piece measures about {a} cm, ending after Row 4 or Row 8.', body));
    if (BORDER[t.st]) L.push('Knit 6 rows for the top border.');
    L.push(t.st === 'garter' ? 'Bind off all sts knitwise and weave in the ends.' : 'Bind off in pattern and weave in the ends.');
  } else {
    if (t.st === 'griddle') L.push(f('Ch {a}.', N + 1), f('Row 1: sc in 2nd ch from hook, dc in next ch, *sc in next ch, dc in next ch* rep across ({a} sts).', N), f('Row 2: ch 1, turn, *sc in next dc, dc in next sc* rep across ({a} sts).', N));
    if (t.st === 'sc') L.push(f('Ch {a}.', N + 1), f('Row 1: sc in 2nd ch from hook and in each ch across ({a} sc).', N), f('Row 2: ch 1, turn, sc in each st across ({a} sc).', N));
    if (t.st === 'blo') L.push(f('Ch {a}.', N + 1), f('Row 1: sc in 2nd ch from hook and in each ch across ({a} sc).', N), f('Row 2: ch 1, turn, sc in the back loop of each st across ({a} sc).', N));
    if (t.st === 'hdc') L.push(f('Ch {a}.', N + 2), f('Row 1: hdc in 3rd ch from hook and in each ch across ({a} hdc).', N), f('Row 2: ch 2 (does not count as a st), turn, hdc in each st across ({a} hdc).', N));
    if (t.st === 'dc') L.push(f('Ch {a}.', N + 3), f('Row 1: dc in 4th ch from hook and in each ch across ({a} dc).', N), f('Row 2: ch 3 (does not count as a st), turn, dc in each st across ({a} dc).', N));
    L.push(f('Repeat Row 2 until the piece measures about {a} cm.', t.h), 'Fasten off and weave in the ends.');
  }
  const n = t.n || 1;
  if (n > 1) L.push(f('Make {a} pieces the same way.', n));
  if (t.pillow) L.push('Place the two pieces together, sew around three sides, insert the cushion and sew the last side.');
  const area = width * t.h * n;
  const meters = r10(area * 0.13 * (y[0] / 18) * S.yarn * 1.1);
  const rows = t.h * y[0] * S.rows / 10 * (S.craft === 'knit' ? 1 : S.f);
  const mins = r5(N * rows * n / S.spm);
  return { lines: L, N, cm: [Math.round(width), t.h], meters, grams: r5(meters / y[1] * 100), mins, tool: knit ? y[2] : y[3], craft: S.craft };
}

// 12 amigurumi ve daire parçası. parts: [başlık anahtarı, biçim, çap, boy]
export const SHAPES = [
  { id: 'a01', title: 'Mini stress ball', level: 'Beginner', free: true, hue: '#f2b5a7', parts: [[null, 'ball', 6]] },
  { id: 'a02', title: 'Soft toy ball', level: 'Beginner', hue: '#9fc4e8', parts: [[null, 'ball', 10]] },
  { id: 'a03', title: 'Bead garland', level: 'Beginner', hue: '#f4d58d', parts: [['Beads (make as many as you like)', 'ball', 3]], end: ['Thread the beads onto a strong yarn to make a garland.'] },
  { id: 'a04', title: 'Little snowman', level: 'Easy', hue: '#e9eef2', parts: [['Body', 'ball', 8], ['Head', 'ball', 5.5]], end: ['Sew the head to the top of the body.', 'Embroider the eyes and nose with dark yarn.'] },
  { id: 'a05', title: 'Ball caterpillar', level: 'Easy', hue: '#a9d18e', parts: [['Balls (make 5)', 'ball', 4.5]], end: ['Sew the balls together in a row.', 'Embroider the eyes and nose with dark yarn.'] },
  { id: 'a06', title: 'Round coaster', level: 'Beginner', free: true, hue: '#d9a38f', parts: [[null, 'circle', 11]] },
  { id: 'a07', title: 'Round hot pad', level: 'Beginner', hue: '#c9b27c', parts: [[null, 'circle', 18]], end: ['Use cotton yarn: it handles heat better than acrylic.'] },
  { id: 'a08', title: 'Round placemat', level: 'Beginner', hue: '#b4c9a8', parts: [[null, 'circle', 30]] },
  { id: 'a09', title: 'Pencil cup', level: 'Easy', hue: '#a3b5d6', parts: [[null, 'tube', 8, 10]], end: ['Put a jar or a cardboard tube inside to keep the cup upright.'], open: true },
  { id: 'a10', title: 'Plant pot cover', level: 'Easy', hue: '#9dc7b1', parts: [[null, 'tube', 11, 10]], end: ['Slip the cover over a pot or a jar.'], open: true },
  { id: 'a11', title: 'Little bunny', level: 'Intermediate', hue: '#efe3dc', parts: [['Head', 'ball', 6], ['Body', 'ball', 7], ['Ears (make 2)', 'tube', 2.5, 6]], end: ['Flatten the ears without stuffing and sew them to the top of the head.', 'Sew the head to the top of the body.', 'Embroider the eyes and nose with dark yarn.'] },
  { id: 'a12', title: 'Little bear', level: 'Intermediate', hue: '#c69c72', parts: [['Head', 'ball', 7], ['Body', 'ball', 8], ['Ears (make 2)', 'circle', 3], ['Arms (make 2)', 'tube', 2.5, 5], ['Legs (make 2)', 'tube', 3, 4]], end: ['Sew the ears to the top of the head.', 'Stuff the arms and legs lightly and sew them to the body.', 'Sew the head to the top of the body.', 'Embroider the eyes and nose with dark yarn.'] },
];

// Amigurumi: sıkı örülür, tığ iplik için önerilenden ~1 mm incedir
export function buildShape(s, wt = 'worsted') {
  const y = YW[wt], sts = Math.round(y[0] * 1.1), rows = Math.round(sts * 1.1);
  const L = [], heads = [];
  let total = 0, rnds = 0;
  for (const [head, shape, size, len] of s.parts) {
    const r = makeRounds(shape, size, len || 0, sts, rows, 10);
    const lines = [];
    for (const l of r.lines) {      // aynı turlar tek satırda: "Rnds 8–18: sc in each st around (42)"
      const m = l.match(/^Rnds? (\d+)(?:–\d+)?: (.*)$/), p = lines.length && lines[lines.length - 1].match(/^Rnds? (\d+)(?:–(\d+))?: (.*)$/);
      if (m && p && p[3] === m[2] && m[2].startsWith('sc in each st')) lines[lines.length - 1] = `Rnds ${p[1]}–${m[1]}: ${m[2]}`;
      else lines.push(l);
    }
    if (s.open) lines[lines.length - 1] = 'Fasten off and weave in the ends.';
    else if (shape === 'circle' && head) lines[lines.length - 1] = 'Fasten off, leaving a long tail for sewing.';
    if (head) { heads.push(L.length); L.push(head); }
    L.push(...lines);
    const cnt = r.lines.reduce((a, l) => { const m = l.match(/\((\d+)\)$/); return a + (m ? +m[1] : 0); }, 0);
    const k = /make (\d+)/.exec(head || '');
    const times = k ? +k[1] : /as many/.test(head || '') ? 6 : 1;
    total += cnt * times; rnds = Math.max(rnds, r.rounds);
  }
  if (s.end) L.push(...s.end);
  const meters = r10(total * 0.05 * (18 / y[0]) * 1.15);      // sık iğne başına ~5 cm (kalın iplikte daha uzun)
  const main = s.parts[0];
  return { lines: L, heads, sts: total, rounds: rnds, cm: main[1] === 'tube' ? [main[2], main[3]] : [main[2], main[2]], meters, grams: r5(meters / y[1] * 100), mins: r5(total / 12), tool: Math.max(2.5, y[3] - 1), craft: 'crochet' };
}

// SVG küçük resimler
export function drawTexture(t, size = 160) {
  const S = STITCH[t.st], c = t.hue, d = shade(c, -0.22), l = shade(c, 0.25);
  let g = '';
  const W = 160, H = 160;
  if (S.craft === 'knit') {
    const cols = 12, rows = 15, cw = W / cols, rh = H / rows;
    for (let r = 0; r < rows; r++) for (let x = 0; x < cols; x++) {
      const k = face(t.st, r, x), cx = x * cw + cw / 2, cy = r * rh + rh / 2;
      g += k ? `<path d="M${cx - cw * .38} ${cy - rh * .45} L${cx} ${cy + rh * .42} L${cx + cw * .38} ${cy - rh * .45}" fill="none" stroke="${l}" stroke-width="${cw * .28}" stroke-linecap="round" stroke-linejoin="round"/>`
        : `<ellipse cx="${cx}" cy="${cy}" rx="${cw * .42}" ry="${rh * .28}" fill="${d}"/>`;
    }
  } else {
    const hRow = { sc: 12, blo: 12, griddle: 14, hdc: 16, dc: 22 }[t.st], cols = 10, cw = W / cols;
    for (let r = 0, y = 0; y < H; r++, y += hRow) for (let x = 0; x < cols; x++) {
      const tall = t.st === 'griddle' ? ((x + r) % 2 ? 1 : 0.55) : 1, hh = (hRow - 3) * tall;
      g += `<rect x="${x * cw + 2}" y="${y + (hRow - hh) - 1}" width="${cw - 4}" height="${hh}" rx="${cw * .3}" fill="${l}"/>`;
      if (t.st === 'blo') g += `<rect x="0" y="${y + hRow - 2.5}" width="${W}" height="2.5" fill="${d}"/>`;
    }
  }
  return `<svg viewBox="0 0 ${W} ${H}" width="${size}" height="${size}" aria-hidden="true"><rect width="${W}" height="${H}" fill="${c}"/>${g}</svg>`;
}
// Dokunun ön yüz görünümü (true = düz, false = ters) — sıra r, ilmek x
export function face(st, r, x) {
  if (st === 'garter') return r % 2 === 0;
  if (st === 'seed') return (r + x) % 2 === 0;
  if (st === 'moss') return ((x >> 1) + (r >> 1)) % 2 === 0;
  if (st === 'rib1') return x % 2 === 0;
  if (st === 'rib2') return (x >> 1) % 2 === 0;
  if (st === 'basket') return ((x >> 2) + (r >> 2)) % 2 === 0;
  return true;
}
export function drawShape(s, size = 160) {
  const c = s.hue, d = shade(c, -0.25), l = shade(c, 0.3), kind = s.parts[0][1];
  let g = '';
  const rings = (cx, cy, R, flat) => { let o = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${c}"/>`; for (let i = 1; i <= 6; i++) o += `<circle cx="${cx}" cy="${cy}" r="${R * i / 6.4}" fill="none" stroke="${flat ? d : l}" stroke-width="1.6" stroke-dasharray="3 3" opacity="${flat ? .7 : .5}"/>`; return o; };
  const ball = (cx, cy, R) => `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${c}"/><circle cx="${cx - R * .3}" cy="${cy - R * .35}" r="${R * .45}" fill="${l}" opacity=".55"/>`
    + [0.35, 0.7].map(k => `<ellipse cx="${cx}" cy="${cy}" rx="${R}" ry="${R * k}" fill="none" stroke="${d}" stroke-width="1.4" stroke-dasharray="3 3" opacity=".5"/>`).join('');
  const eyes = (cx, cy, R) => `<circle cx="${cx - R * .3}" cy="${cy - R * .05}" r="${R * .09}" fill="#3a2e2e"/><circle cx="${cx + R * .3}" cy="${cy - R * .05}" r="${R * .09}" fill="#3a2e2e"/>`;
  if (s.id === 'a03') g = [30, 62, 98, 130].map((x, i) => ball(x, 80 + (i % 2 ? 10 : -10), 15)).join('') + `<path d="M8 80 Q80 110 152 80" fill="none" stroke="${d}" stroke-width="2"/>`;
  else if (s.id === 'a04') g = ball(80, 112, 38) + ball(80, 50, 26) + eyes(80, 50, 26) + `<path d="M80 54 l14 4 -14 3z" fill="#e8893a"/>`;
  else if (s.id === 'a05') g = [130, 104, 78, 52, 26].map((x, i) => ball(x, 90 + (i % 2 ? -6 : 6), 20)).join('') + eyes(26, 96, 20);
  else if (s.id === 'a11') g = `<ellipse cx="66" cy="34" rx="9" ry="24" fill="${c}"/><ellipse cx="94" cy="34" rx="9" ry="24" fill="${c}"/><ellipse cx="66" cy="36" rx="4" ry="16" fill="#f3c2c7"/><ellipse cx="94" cy="36" rx="4" ry="16" fill="#f3c2c7"/>` + ball(80, 118, 32) + ball(80, 70, 28) + eyes(80, 70, 28) + `<circle cx="80" cy="78" r="3" fill="#e79aa3"/>`;
  else if (s.id === 'a12') g = `<circle cx="56" cy="46" r="11" fill="${c}"/><circle cx="104" cy="46" r="11" fill="${c}"/>` + `<ellipse cx="50" cy="112" rx="10" ry="18" fill="${c}"/><ellipse cx="110" cy="112" rx="10" ry="18" fill="${c}"/>` + ball(80, 118, 32) + `<ellipse cx="62" cy="146" rx="13" ry="9" fill="${d}"/><ellipse cx="98" cy="146" rx="13" ry="9" fill="${d}"/>` + ball(80, 70, 30) + eyes(80, 70, 30) + `<ellipse cx="80" cy="80" rx="9" ry="6" fill="${l}"/><circle cx="80" cy="78" r="3" fill="#3a2e2e"/>`;
  else if (kind === 'ball') g = ball(80, 80, s.id === 'a01' ? 46 : 58);
  else if (kind === 'circle') g = rings(80, 80, s.id === 'a06' ? 50 : s.id === 'a07' ? 60 : 68, true);
  else { const w = s.id === 'a09' ? 70 : 96; g = `<rect x="${80 - w / 2}" y="40" width="${w}" height="96" rx="8" fill="${c}"/>` + [52, 68, 84, 100, 116].map(y => `<path d="M${80 - w / 2} ${y} H${80 + w / 2}" stroke="${d}" stroke-width="1.5" stroke-dasharray="3 3" opacity=".6"/>`).join('') + `<ellipse cx="80" cy="40" rx="${w / 2}" ry="9" fill="${d}"/>` + (s.id === 'a09' ? `<rect x="62" y="18" width="7" height="34" fill="#e8b04a"/><rect x="76" y="12" width="7" height="34" fill="#6fa8dc"/><rect x="90" y="22" width="7" height="30" fill="#e06666"/>` : `<path d="M80 38 C60 6 40 20 52 30 M80 38 C98 4 122 18 106 30" stroke="#5a9a5a" stroke-width="6" fill="none" stroke-linecap="round"/>`); }
  return `<svg viewBox="0 0 160 160" width="${size}" height="${size}" aria-hidden="true"><rect width="160" height="160" fill="${shade(c, 0.55)}"/>${g}</svg>`;
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), ch = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)));
  return '#' + ch.map(v => v.toString(16).padStart(2, '0')).join('');
}
