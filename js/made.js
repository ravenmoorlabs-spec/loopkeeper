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
  { id: 't01', st: 'seed', w: 30, h: 45, wt: 'worsted', title: 'Seed stitch hand towel', level: 'Beginner', free: true, hue: '#e8b4a0' },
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
  { id: 'a13', title: 'Crochet apple', level: 'Beginner', hue: '#e46b62', parts: [[null, 'ball', 7], ['Stem', 'tube', 1.5, 2]], end: ['Sew the stem to the top.'] },
  { id: 'a14', title: 'Christmas bauble', level: 'Beginner', hue: '#c9474f', parts: [[null, 'ball', 7]], end: ['Make a chain of 20 and sew both ends to the top as a hanging loop.'] },
  { id: 'a15', title: 'Little ladybug', level: 'Beginner', hue: '#d94a3d', parts: [['Body', 'ball', 7]], end: ['Embroider spots and a line down the back with black yarn.', 'Embroider the eyes and nose with dark yarn.'] },
  { id: 'a16', title: 'Little chick', level: 'Easy', hue: '#f6d55c', parts: [['Body', 'ball', 7], ['Wings (make 2)', 'circle', 3]], end: ['Sew the wings to the sides of the body.', 'Embroider a small beak with orange yarn.', 'Embroider the eyes and nose with dark yarn.'] },
  { id: 'a17', title: 'Little penguin', level: 'Easy', hue: '#3d4a5c', parts: [['Body', 'ball', 8], ['Wings (make 2)', 'circle', 4]], end: ['Sew the wings to the sides of the body.', 'Embroider a small beak with orange yarn.', 'Embroider the eyes and nose with dark yarn.'] },
  { id: 'a18', title: 'Little mouse', level: 'Easy', hue: '#b8b2ad', parts: [['Body', 'ball', 7], ['Ears (make 2)', 'circle', 3.5], ['Tail', 'tube', 1.5, 6]], end: ['Sew the ears to the top and the tail to the back.', 'Embroider the eyes and nose with dark yarn.'] },
  { id: 'a19', title: 'Little pig', level: 'Easy', hue: '#f2a7b5', parts: [['Body', 'ball', 8], ['Snout', 'circle', 2.5], ['Ears (make 2)', 'circle', 2.5]], end: ['Sew the snout to the front and the ears to the top.', 'Embroider the eyes and nose with dark yarn.'] },
  { id: 'a20', title: 'Little octopus', level: 'Intermediate', hue: '#9a7fc4', parts: [['Head', 'ball', 8], ['Legs (make 8)', 'tube', 1.5, 7]], end: ['Stuff the legs lightly and sew them around the bottom of the head.', 'Embroider the eyes and nose with dark yarn.'] },
  { id: 'a21', title: 'Cactus in a pot', level: 'Easy', hue: '#6fae6f', parts: [['Cactus', 'tube', 4, 9], ['Pot', 'tube', 6, 5]], end: ['Fill the pot with stuffing, then sew the cactus into it.'] },
  { id: 'a22', title: 'Little panda', level: 'Intermediate', hue: '#f1efe9', parts: [['Head', 'ball', 7], ['Body', 'ball', 8], ['Ears (make 2)', 'circle', 3], ['Arms (make 2)', 'tube', 2.5, 5], ['Legs (make 2)', 'tube', 3, 4]], end: ['Use black yarn for the ears, arms and legs.', 'Sew the ears to the top of the head.', 'Stuff the arms and legs lightly and sew them to the body.', 'Sew the head to the top of the body.', 'Embroider the eyes and nose with dark yarn.'] },
  { id: 'a23', title: 'Crochet pumpkin', level: 'Beginner', hue: '#ec9a3c', parts: [[null, 'ball', 9], ['Stem', 'tube', 1.5, 2]], end: ['Wrap yarn around the pumpkin from top to bottom a few times to make the ribs.', 'Sew the stem to the top.'] },
  { id: 'a24', title: 'Crochet cherries', level: 'Beginner', hue: '#c8303f', parts: [['Cherries (make 2)', 'ball', 3.5], ['Stems (make 2)', 'tube', 1.5, 5]], end: ['Sew a stem to each cherry and join the stems at the top.'] },
];

// Şapka ve boyunluklar: yuvarlak örgü. Şapka kafa çevresinin ~%90'ı (lastik esner), 12 dilimli tepe
export const ROUNDS = [
  { id: 'h01', kind: 'hat', head: 44, total: 15, brim: 3, wt: 'dk', title: 'Baby beanie', level: 'Easy', free: true, hue: '#f4c7c3' },
  { id: 'h02', kind: 'hat', head: 50, total: 18, brim: 4, wt: 'worsted', title: 'Child beanie', level: 'Easy', hue: '#9fc5e8' },
  { id: 'h03', kind: 'hat', head: 56, total: 26, brim: 5, wt: 'worsted', title: 'Slouchy beanie', level: 'Easy', hue: '#b4a7d6' },
  { id: 'h04', kind: 'hat', head: 56, total: 21, brim: 5, wt: 'bulky', title: 'Chunky beanie', level: 'Easy', hue: '#e6b8a2' },
  { id: 'h05', kind: 'hat', head: 58, total: 27, brim: 12, wt: 'aran', title: 'Fold-up brim beanie', level: 'Easy', hue: '#7f9c8b' },
  { id: 'c01', kind: 'cowl', around: 56, tall: 20, wt: 'worsted', title: 'Neck warmer', level: 'Easy', hue: '#d5a6bd' },
  { id: 'c02', kind: 'cowl', around: 130, tall: 25, wt: 'aran', title: 'Long infinity cowl', level: 'Easy', hue: '#a2c4c9' },
  { id: 'c03', kind: 'cowl', around: 48, tall: 16, wt: 'dk', title: 'Child cowl', level: 'Easy', hue: '#f9cb9c' },
];
export function buildRound(h, wt = h.wt) {
  const y = YW[wt], sp = y[0] / 10, rpc = y[0] * 1.35 / 10, L = [];
  let N, sts = 0, mins;
  if (h.kind === 'hat') {
    N = near(h.head * 0.9 * sp, 8, 0, 48);
    const S = N / 8, crownCm = Math.round(12 / rpc);
    L.push(f('Cast on {a} sts on a {b} cm circular needle. Place a marker and join in the round without twisting.', N, 40),
      f('Rnd 1: *k2, p2* around. Repeat this rnd until the brim measures {a} cm.', h.brim),
      f('Knit every rnd until the hat measures {a} cm from the cast-on edge.', Math.max(h.brim + 2, h.total - crownCm)));
    let rnd = 1, cur = N;
    for (let b = 6; b >= 1; b--) {
      cur = S * (b + 1);
      L.push(b > 1 ? `Crown rnd ${rnd}: *k${b}, k2tog* around (${cur} sts). Knit the next rnd.` : `Crown rnd ${rnd}: *k${b}, k2tog* around (${cur} sts).`);
      rnd += b > 1 ? 2 : 1;
    }
    cur = S; L.push(`Crown rnd ${rnd}: k2tog around (${cur} sts). Change to double-pointed needles when the stitches get tight.`);
    L.push(f('Cut the yarn, thread it through the remaining {a} sts, pull tight and weave in the ends.', cur));
    sts = N * h.total * rpc;
    var cm = [Math.round(h.head), h.total];
  } else {
    N = near(h.around * sp, 4, 0, 40);
    const ribRows = Math.max(4, Math.round(3 * rpc));
    L.push(f('Cast on {a} sts on a {b} cm circular needle. Place a marker and join in the round without twisting.', N, h.around > 70 ? 80 : 40),
      f('Rnd 1: *k2, p2* around. Repeat this rnd {a} more times.', ribRows - 1),
      f('Knit every rnd until the cowl measures {a} cm.', h.tall - 3),
      f('Next rnd: *k2, p2* around. Repeat this rnd {a} more times.', ribRows - 1),
      'Bind off loosely in pattern and weave in the ends.');
    sts = N * h.tall * rpc; var cm = [Math.round(N / sp), h.tall];
  }
  const area = h.kind === 'hat' ? N / sp * h.total * 0.9 : N / sp * h.tall;
  const meters = r10(area * 0.13 * (y[0] / 18) * 1.15 * 1.1);
  return { lines: L, N, cm, meters, grams: r5(meters / y[1] * 100), mins: r5(sts / 20), tool: y[2], craft: 'knit', fit: h.kind === 'hat' };
}
export function drawRound(h, size = 160) {
  const c = h.hue, d = shade(c, -0.2), l = shade(c, 0.3);
  let g = '';
  if (h.kind === 'hat') {
    const top = h.id === 'h03' ? 22 : 34;
    g = `<path d="M30 118 C30 ${top} 130 ${top} 130 118 Z" fill="${c}"/>` + [50, 64, 78, 92, 106].map(x => `<path d="M${x} 112 C${x} 70 ${80 + (x - 80) * .4} ${top + 14} 80 ${top + 6}" fill="none" stroke="${d}" stroke-width="1.4" opacity=".35"/>`).join('')
      + `<rect x="26" y="${h.id === 'h05' ? 100 : 110}" width="108" height="${h.id === 'h05' ? 30 : 20}" rx="6" fill="${d}"/>` + Array.from({ length: 13 }, (_, i) => `<rect x="${30 + i * 8}" y="${h.id === 'h05' ? 102 : 112}" width="3" height="${h.id === 'h05' ? 26 : 16}" rx="1.5" fill="${l}" opacity=".55"/>`).join('')
      + (h.id === 'h04' ? `<circle cx="80" cy="${top - 4}" r="16" fill="${l}"/>` : '');
  } else {
    g = `<ellipse cx="80" cy="84" rx="58" ry="${h.id === 'c02' ? 44 : 34}" fill="none" stroke="${c}" stroke-width="${h.id === 'c03' ? 22 : 28}"/>` + `<ellipse cx="80" cy="84" rx="58" ry="${h.id === 'c02' ? 44 : 34}" fill="none" stroke="${d}" stroke-width="2" stroke-dasharray="2 5" opacity=".6"/>`;
  }
  return `<svg viewBox="0 0 160 160" width="${size}" height="${size}" aria-hidden="true"><rect width="160" height="160" fill="${shade(c, 0.6)}"/>${g}</svg>`;
}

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
  else if (s.id === 'a13' || s.id === 'a23') g = (s.id === 'a23' ? `<ellipse cx="80" cy="92" rx="62" ry="48" fill="${c}"/>` + [-34, -12, 12, 34].map(x => `<path d="M${80 + x} 46 Q${80 + x * 1.5} 92 ${80 + x} 138" fill="none" stroke="${d}" stroke-width="2.5" opacity=".6"/>`).join('') : ball(80, 90, 50)) + `<rect x="76" y="${s.id === 'a23' ? 30 : 26}" width="8" height="18" rx="3" fill="#7a5a3a"/><ellipse cx="96" cy="${s.id === 'a23' ? 36 : 32}" rx="14" ry="7" fill="#6aa84f"/>`;
  else if (s.id === 'a14') g = ball(80, 92, 50) + `<rect x="70" y="34" width="20" height="12" rx="3" fill="#d4af37"/><path d="M74 34 Q80 14 86 34" fill="none" stroke="#d4af37" stroke-width="3"/><path d="M34 92 H126" stroke="${l}" stroke-width="5" opacity=".7"/>`;
  else if (s.id === 'a15') g = `<ellipse cx="80" cy="92" rx="56" ry="46" fill="${c}"/><path d="M80 46 V138" stroke="#2b2b2b" stroke-width="3"/>` + [[56, 78], [104, 78], [52, 108], [108, 108], [80, 120]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="#2b2b2b"/>`).join('') + `<circle cx="80" cy="44" r="20" fill="#2b2b2b"/><circle cx="73" cy="40" r="4" fill="#fff"/><circle cx="87" cy="40" r="4" fill="#fff"/>`;
  else if (s.id === 'a16' || s.id === 'a17') g = (s.id === 'a17' ? `<ellipse cx="80" cy="88" rx="50" ry="56" fill="${c}"/><ellipse cx="80" cy="98" rx="32" ry="42" fill="#f3f1ec"/>` : ball(80, 88, 54)) + `<ellipse cx="${s.id === 'a17' ? 30 : 30}" cy="94" rx="10" ry="22" fill="${d}"/><ellipse cx="130" cy="94" rx="10" ry="22" fill="${d}"/>` + eyes(80, 74, 40) + `<path d="M74 82 L86 82 L80 92 Z" fill="#e8893a"/>`;
  else if (s.id === 'a18') g = `<circle cx="50" cy="44" r="18" fill="${c}"/><circle cx="110" cy="44" r="18" fill="${c}"/><circle cx="50" cy="44" r="10" fill="#f3c2c7"/><circle cx="110" cy="44" r="10" fill="#f3c2c7"/><path d="M126 120 Q156 130 146 150" fill="none" stroke="${d}" stroke-width="5" stroke-linecap="round"/>` + ball(80, 90, 50) + eyes(80, 84, 40) + `<circle cx="80" cy="98" r="4" fill="#e79aa3"/>`;
  else if (s.id === 'a19') g = `<path d="M40 50 L56 30 L64 56 Z" fill="${d}"/><path d="M120 50 L104 30 L96 56 Z" fill="${d}"/>` + ball(80, 90, 54) + eyes(80, 76, 44) + `<ellipse cx="80" cy="100" rx="16" ry="11" fill="${d}"/><circle cx="74" cy="100" r="3" fill="#8a4a55"/><circle cx="86" cy="100" r="3" fill="#8a4a55"/>`;
  else if (s.id === 'a20') g = Array.from({ length: 8 }, (_, i) => { const x = 30 + i * 14.3; return `<path d="M${x} 96 Q${x + (i % 2 ? 8 : -8)} 126 ${x} 148" fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round"/>`; }).join('') + ball(80, 70, 50) + eyes(80, 74, 40);
  else if (s.id === 'a21') g = `<rect x="58" y="28" width="44" height="80" rx="22" fill="${c}"/><path d="M80 34 V104 M68 40 V100 M92 40 V100" stroke="${d}" stroke-width="2" opacity=".5"/><circle cx="80" cy="26" r="7" fill="#f08bb0"/><path d="M44 100 H116 L108 146 H52 Z" fill="#c9774a"/><rect x="40" y="98" width="80" height="12" rx="3" fill="#b5633b"/>`;
  else if (s.id === 'a22') g = `<circle cx="56" cy="46" r="11" fill="#2b2b2b"/><circle cx="104" cy="46" r="11" fill="#2b2b2b"/><ellipse cx="50" cy="112" rx="10" ry="18" fill="#2b2b2b"/><ellipse cx="110" cy="112" rx="10" ry="18" fill="#2b2b2b"/>` + ball(80, 118, 32) + `<ellipse cx="62" cy="146" rx="13" ry="9" fill="#2b2b2b"/><ellipse cx="98" cy="146" rx="13" ry="9" fill="#2b2b2b"/>` + ball(80, 70, 30) + `<ellipse cx="68" cy="70" rx="7" ry="9" fill="#2b2b2b"/><ellipse cx="92" cy="70" rx="7" ry="9" fill="#2b2b2b"/><circle cx="68" cy="69" r="2.5" fill="#fff"/><circle cx="92" cy="69" r="2.5" fill="#fff"/><circle cx="80" cy="80" r="3" fill="#2b2b2b"/>`;
  else if (s.id === 'a24') g = `<path d="M56 108 Q70 40 96 22 M104 104 Q100 50 96 22" fill="none" stroke="#5a8a3a" stroke-width="4"/><ellipse cx="108" cy="26" rx="14" ry="6" fill="#6aa84f"/>` + ball(56, 112, 28) + ball(106, 108, 28);
  else if (kind === 'ball') g = ball(80, 80, s.id === 'a01' ? 46 : 58);
  else if (kind === 'circle') g = rings(80, 80, s.id === 'a06' ? 50 : s.id === 'a07' ? 60 : 68, true);
  else { const w = s.id === 'a09' ? 70 : 96; g = `<rect x="${80 - w / 2}" y="40" width="${w}" height="96" rx="8" fill="${c}"/>` + [52, 68, 84, 100, 116].map(y => `<path d="M${80 - w / 2} ${y} H${80 + w / 2}" stroke="${d}" stroke-width="1.5" stroke-dasharray="3 3" opacity=".6"/>`).join('') + `<ellipse cx="80" cy="40" rx="${w / 2}" ry="9" fill="${d}"/>` + (s.id === 'a09' ? `<rect x="62" y="18" width="7" height="34" fill="#e8b04a"/><rect x="76" y="12" width="7" height="34" fill="#6fa8dc"/><rect x="90" y="22" width="7" height="30" fill="#e06666"/>` : `<path d="M80 38 C60 6 40 20 52 30 M80 38 C98 4 122 18 106 30" stroke="#5a9a5a" stroke-width="6" fill="none" stroke-linecap="round"/>`); }
  return `<svg viewBox="0 0 160 160" width="${size}" height="${size}" aria-hidden="true"><rect width="160" height="160" fill="${shade(c, 0.55)}"/>${g}</svg>`;
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), ch = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)));
  return '#' + ch.map(v => v.toString(16).padStart(2, '0')).join('');
}
