// Kalıp kütüphanesi: 100 kalıp (8 fotoğraflı, 92 kodla üretilen ve doğrulanan). Tek dokunuşla projeye dönüşür.
import { icon } from '../icons.js';
import { esc, $, $$, toast } from '../ui.js';
import { td, fmtNum } from '../i18n.js';
import { putProject, addPhoto } from '../db.js';
import { newProject } from '../model.js';
import { dayKey } from '../stats.js';
import { canAddProject, isPro } from '../pro.js';
import { GRANNIES, grannyTitle, drawSquare, patternLines, stats as gStats, countRounds } from '../granny.js';
import { prefs } from '../db.js';
import { splitSteps } from './steps.js';
import { translateLine } from '../patternTr.js';
import { makeRounds } from '../rounds.js';
import { TEXTURES, SHAPES, ROUNDS, buildTexture, buildShape, buildRound, drawTexture, drawShape, drawRound } from '../made.js';
import { weightLabel, WEIGHTS, fmtLen, PRESET_COLORS } from '../yarn.js';

export const PATTERNS = [
  { id: 'scarf', mins: 600, craft: 'knit', level: 'Beginner', img: 'scarf', title: 'Garter stitch scarf', blurb: 'Only knit stitches. The perfect first project.',
    weight: 'aran', grams: 200, tool: 5.5, size: 'About 18 × 150 cm', lines: [
      'Cast on 30 sts using the long-tail cast on.',
      'Row 1: knit across (30 sts).',
      'Repeat Row 1 until the scarf measures about 150 cm.',
      'Bind off all sts knitwise, loosely.',
      'Weave in the ends. Add fringe to both ends if you like.'] },
  { id: 'dishcloth', mins: 180, craft: 'knit', level: 'Beginner', img: 'seed', title: 'Seed stitch dishcloth', blurb: 'A soft, bumpy texture made with knit and purl.',
    weight: 'worsted', grams: 50, tool: 4.5, size: 'About 22 × 22 cm', lines: [
      'Cast on 35 sts.',
      'Row 1: *k1, p1* rep to last st, k1.',
      'Repeat Row 1 until the cloth is about 22 cm tall.',
      'Bind off in pattern and weave in the ends.'] },
  { id: 'beanie', mins: 360, fit: true, craft: 'knit', level: 'Easy', img: 'beanie', title: 'Ribbed beanie', blurb: 'Knit in the round with a simple crown.',
    weight: 'worsted', grams: 100, tool: 4.5, size: 'Fits a 54–58 cm head', lines: [
      'Cast on 96 sts on a 40 cm circular needle. Place a marker and join in the round without twisting.',
      'Rnd 1: *k2, p2* around. Repeat this rnd until the brim measures 6 cm.',
      'Knit every rnd until the hat measures 18 cm from the cast-on edge.',
      'Crown rnd 1: *k6, k2tog* around (84 sts). Knit the next rnd.',
      'Crown rnd 3: *k5, k2tog* around (72 sts). Knit the next rnd.',
      'Crown rnd 5: *k4, k2tog* around (60 sts). Knit the next rnd.',
      'Crown rnd 7: *k3, k2tog* around (48 sts). Knit the next rnd.',
      'Crown rnd 9: *k2, k2tog* around (36 sts). Knit the next rnd.',
      'Crown rnd 11: *k1, k2tog* around (24 sts).',
      'Crown rnd 12: k2tog around (12 sts). Change to double-pointed needles when the stitches get tight.',
      'Cut the yarn, thread it through the remaining 12 sts, pull tight and weave in the ends.'] },
  { id: 'cowl', mins: 150, craft: 'knit', level: 'Easy', img: 'cowl', title: 'Chunky cowl', blurb: 'A quick, cosy cowl in thick yarn.',
    weight: 'bulky', grams: 200, tool: 8, size: 'About 60 cm around, 25 cm tall', lines: [
      'Cast on 80 sts on a 60 cm circular needle. Place a marker and join in the round without twisting.',
      'Rnd 1: *k2, p2* around. Repeat this rnd 5 more times.',
      'Knit every rnd until the cowl measures 21 cm.',
      'Next rnd: *k2, p2* around. Repeat this rnd 5 more times.',
      'Bind off loosely in pattern and weave in the ends.'] },
  { id: 'granny', mins: 35, craft: 'crochet', level: 'Easy', img: 'granny', title: 'Classic granny square', blurb: 'Make one for a coaster or many for a blanket.',
    weight: 'dk', grams: 30, tool: 4, size: 'About 12 × 12 cm', lines: [
      'Make a magic ring.',
      'Rnd 1: ch 3 (counts as 1 dc), 2 dc in ring, *ch 2, 3 dc in ring* 3 times, ch 2, join with sl st to top of ch-3 (12 dc).',
      'Rnd 2: sl st to the corner space, (ch 3, 2 dc, ch 2, 3 dc) in same space, *ch 1, (3 dc, ch 2, 3 dc) in next corner* 3 times, ch 1, join (24 dc).',
      'Rnd 3: sl st to the corner space, (ch 3, 2 dc, ch 2, 3 dc) in same space, *ch 1, 3 dc in next ch-1 space, ch 1, (3 dc, ch 2, 3 dc) in next corner* 3 times, ch 1, 3 dc in next ch-1 space, ch 1, join (36 dc).',
      'Rnd 4: work as Rnd 3, with 3 dc in each ch-1 space along the sides (48 dc).',
      'Rnd 5: work as Rnd 4 (60 dc).',
      'Rnd 6: work as Rnd 4 (72 dc).',
      'Fasten off and weave in the ends.'] },
  { id: 'washcloth', mins: 150, craft: 'crochet', level: 'Beginner', img: 'wash', title: 'Single crochet washcloth', blurb: 'Rows of single crochet, nothing else.',
    weight: 'worsted', grams: 50, tool: 5, size: 'About 22 × 22 cm', lines: [
      'Ch 31.',
      'Row 1: sc in 2nd ch from hook and in each ch across (30 sc).',
      'Row 2: ch 1, turn, sc in each st across (30 sc).',
      'Repeat Row 2 until the cloth is about 22 cm tall.',
      'Edging: ch 1, sc evenly around the cloth with 3 sc in each corner. Join with sl st.',
      'Fasten off and weave in the ends.'] },
  { id: 'headband', mins: 90, fit: true, craft: 'crochet', level: 'Easy', img: 'headband', title: 'Twisted ear warmer', blurb: 'A ribbed headband with a twist at the front.',
    weight: 'worsted', grams: 60, tool: 5, size: 'About 48 × 10 cm', lines: [
      'Ch 23.',
      'Row 1: hdc in 3rd ch from hook and in each ch across (21 hdc).',
      'Row 2: ch 2, turn, hdc in the back loop of each st across (21 hdc).',
      'Repeat Row 2 until the band measures about 48 cm, or wraps snugly around the head.',
      'Fold the band in half lengthwise, then loop the two short ends through each other to make the twist.',
      'Sew the ends together through all layers, turn right side out and weave in the ends.'] },
  { id: 'ball', mins: 45, craft: 'crochet', level: 'Easy', img: 'ball', title: 'Amigurumi ball', blurb: 'A stuffed ball worked in a spiral. Great for toys.',
    weight: 'dk', grams: 20, tool: 3, size: 'About 7 cm across', lines: null },
];
const linesOf = p => p.lines || makeRounds('ball', 7, 0, 20, 22, 10).lines;
// Kendi kalıplarımızın satırları sözlükte tam çevrili; yoksa (top) kalıp çevirmeni
export const loc = l => { const t = td(l); return t !== l ? t : translateLine(l); };
const toolText = (p, mm = p.tool) => p.craft === 'knit' ? `${fmtNum(mm)} mm needles` : `${fmtNum(mm)} mm hook`;

// İplik kalınlığına göre yeniden hesap. Aynı ilmek sayısıyla daha kalın iplik → daha büyük parça.
// Tipik örgü sıklığı (10 cm'de ilmek), 100 g'daki metre ve önerilen şiş/tığ (Craft Yarn Council aralıklarının ortası)
const W = { lace: [33, 800, 2, 2.25], fingering: [28, 400, 3, 2.75], sport: [24, 300, 3.5, 3.5], dk: [22, 230, 4, 4], worsted: [18, 190, 4.5, 5],
  aran: [16, 160, 5, 5.5], bulky: [13, 110, 6.5, 6.5], superbulky: [9, 70, 9, 9] };
export function forWeight(p, w) {
  const b = W[p.weight], n = W[w], s = b[0] / n[0];                  // boyut çarpanı
  // Aynı ilmek sayısı: metre kalınlıkla artar. Ölçüye göre kalıp (bere): aynı alan için kalın iplikte daha az metre gerekir
  const meters = p.grams / 100 * b[1] * (p.fit ? 1 / s : s);
  const grams = Math.round(meters / n[1] * 100 / 5) * 5 || 5;
  const tool = w === p.weight ? p.tool : n[p.craft === 'knit' ? 2 : 3];
  return { w, s, meters: Math.round(meters), grams, tool };
}
// Ölçü metnindeki sayıları ölçekle ("Yaklaşık 18 × 150 cm" → "Yaklaşık 22 × 183 cm")
const scaleSize = (txt, s) => s === 1 ? txt : txt.replace(/\d+(?:[.,]\d+)?/g, m => fmtNum(Math.round(parseFloat(m.replace(',', '.')) * s)));
const LEVEL = { Beginner: 1, Easy: 2, Intermediate: 3 };
const dots = l => `<span class="lvl-dots" aria-hidden="true">${[1, 2, 3].map(i => `<i class="${i <= (LEVEL[l] || 1) ? 'on' : ''}"></i>`).join('')}</span>`;
const fmtMins = m => m < 60 ? td('About {n} min'.replace('{n}', fmtNum(m))) : td('About {n} h'.replace('{n}', fmtNum(Math.round(m / 30) / 2)));
const nearW = k => { const i = WEIGHTS.findIndex(w => w[0] === k), a = Math.max(0, Math.min(WEIGHTS.length - 4, i - 1)); return WEIGHTS.slice(a, a + 4).map(w => w[0]); };

// Kütüphane: fotoğraflı kalıplar + granny kare koleksiyonu; filtre ve arama
const ALL = () => [
  ...PATTERNS.map(p => ({ id: p.id, kind: 'photo', craft: p.craft, level: p.level, free: true, title: td(p.title), img: p.img })),
  ...TEXTURES.map(t => ({ id: t.id, kind: 'made', craft: buildTexture(t).craft, level: t.level, free: !!t.free, title: td(t.title), t })),
  ...ROUNDS.map(t => ({ id: t.id, kind: 'made', craft: 'knit', level: t.level, free: !!t.free, title: td(t.title), t, round: true })),
  ...SHAPES.map(t => ({ id: t.id, kind: 'made', craft: 'crochet', level: t.level, free: !!t.free, title: td(t.title), t, shape: true })),
  ...GRANNIES.map(g => ({ id: g.id, kind: 'granny', craft: 'crochet', level: g.level, free: g.free, title: grannyTitle(g), g })),
];
// Benzer görünenler yan yana gelmesin: her adımda son seçilenlerden farklı türde olan ilk kalıbı al
// Gerçek fotoğraflar (Unsplash lisansı): uygun fotoğrafı olan kalıplar; olmayanlar çizimle kalır
const MADE_PHOTOS = new Set(['a06', 'a07', 'a08', 'a10', 'a11', 'a12', 'a16', 'a17', 'a18', 'a20', 'a21', 'a23', 'a24', 'c01', 'c02', 'h01', 'h02', 'h03', 'h04', 'h05', 't01', 't03', 't04', 't05', 't06', 't07', 't08', 't09', 't11', 't12', 't14', 't16']);
const GR_PHOTOS = (() => {        // granny fotoğrafları: aynı kaynaktan gelenler art arda düşmesin diye gruplar arasında sırayla dağıtılır
  const groups = {}; ['g000', 'g001', 'g002', 'g003', 'g010', 'g011', 'g012', 'g013', 'g020', 'g021', 'g022', 'g023', 'g030', 'g031', 'g032', 'g033', 'g040', 'g041', 'g042', 'g050', 'g051', 'g052', 'g060', 'g061', 'g062', 'g070', 'g071', 'g072', 'g073', 'g080', 'g081', 'g082', 'g083', 'g090', 'g091', 'g100', 'g101', 'g110', 'g111', 'g112'].forEach(f => (groups[f.slice(0, 3)] ||= []).push(f));
  const keys = Object.keys(groups).sort(), out = [];
  for (let r = 0; out.length < 40; r++) keys.forEach(k => groups[k][r] && out.push(groups[k][r]));
  return out;
})();
const photoOf = it => it.kind === 'granny' ? GR_PHOTOS[GRANNIES.indexOf(it.g) % GR_PHOTOS.length] : it.kind === 'made' && MADE_PHOTOS.has(it.id) ? it.id : null;
const looks = it => it.kind === 'granny' ? [it.g.name, photoOf(it).slice(0, 3)] : it.shape ? [it.t.parts.length > 1 ? 'combo' : it.t.parts[0][1], it.t.hue]
  : it.round ? [it.t.kind, it.t.hue] : it.kind === 'made' ? [it.t.st, it.t.hue] : [it.craft, it.id];
function spread(list) {
  const rest = [...list], out = [];
  while (rest.length) {
    const prev = out.slice(-2).map(looks), above = out.length >= 3 ? looks(out[out.length - 3])[0] : null;   // 3'lü ızgarada hemen üstteki
    const ok = i => { const k = looks(rest[i]); return prev.every(p => p[0] !== k[0] && p[1] !== k[1]) && k[0] !== above; };
    let i = rest.findIndex((_, j) => ok(j));
    if (i < 0) i = rest.findIndex(x => !out.length || looks(out[out.length - 1])[0] !== looks(x)[0]);
    out.push(rest.splice(Math.max(0, i), 1)[0]);
  }
  return out;
}
// Granny küçük resimleri birbirine benzemesin: tek kare, 2×2 battaniye parçası ya da baklava; zemin paletin açık tonu
const mix = (hex, k) => { const n = parseInt(hex.slice(1), 16); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v + (255 - v) * k).toString(16).padStart(2, '0')).join(''); };
const lum = hex => { const n = parseInt(hex.slice(1), 16); return (n >> 16) * .3 + ((n >> 8) & 255) * .59 + (n & 255) * .11; };
function grannyThumb(g, pos = 0) {
  const pal = g.pal, sorted = [...new Set(pal)].sort((a, b) => lum(a) - lum(b));
  const dark = sorted[0], light = sorted[sorted.length - 1], mid = sorted[Math.floor(sorted.length / 2)];
  const bg = mix(mid, .78), mode = ['quad', 'single', 'diamond', 'single'][pos % 4];
  let inner;
  if (mode === 'quad') {
    const rot = (p, k) => p.map((_, i) => p[(i + k) % p.length]);
    inner = [[0, 0, 0], [80, 0, 1], [0, 80, 1], [80, 80, 0]].map(([x, y, k]) => drawSquare(g.seq, k ? rot(pal, 2) : pal, 80, dark).replace('<svg ', `<svg x="${x}" y="${y}" width="80" height="80" `)).join('');
  } else if (mode === 'diamond') {
    inner = `<g transform="rotate(45 80 80) translate(22 22) scale(.725)">${drawSquare(g.seq, pal, 160, dark)}</g>`;
  } else inner = `<g transform="translate(8 8) scale(.9)">${drawSquare(g.seq, pal, 160, mix(dark, .35))}</g>`;
  return `<svg viewBox="0 0 160 160" width="160" height="160" aria-hidden="true"><rect width="160" height="160" fill="${bg}"/>${inner}</svg>`;
}
// Çizimli kalıplar fotoğrafların arasına eşit dağılsın: iki çizim ne yan yana ne alt alta gelsin
function interleave(list, cols) {
  const P = spread(list.filter(photoOf)), D = spread(list.filter(x => !photoOf(x))), n = list.length, isD = [], out = [];
  const rate = D.length / Math.max(1, n);
  for (let i = 0; i < n; i++) {
    const free = !(i % cols && isD[i - 1]) && !isD[i - cols];
    const behind = D.length / (n - i) >= rate - 1e-9;
    const takeD = D.length && (!P.length || (free && behind));
    isD[i] = !!takeD; out.push(takeD ? D.shift() : P.shift());
  }
  return out;
}
const thumb = (it, pos) => photoOf(it) ? `<span class="lib-img lib-photo"><img src="img/patterns/u/${photoOf(it)}.jpg" alt="" loading="lazy" decoding="async"></span>` : it.kind === 'made' ? `<span class="lib-img lib-svg lib-made">${(it.shape ? drawShape(it.t) : it.round ? drawRound(it.t) : drawTexture(it.t)).replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" ')}</span>`
  : it.kind === 'granny' ? `<span class="lib-img lib-svg lib-made">${grannyThumb(it.g, pos)}</span>` : `<span class="lib-img" style="background-image:url(img/patterns/${it.img}.jpg)"></span>`;
const card = (it, pos) => `<a class="lib-card" href="#/library/${it.id}">${thumb(it, pos)}${!it.free && !isPro() ? `<span class="lib-pro">${icon('star')}</span>` : ''}
  <span class="lib-body"><b translate="no">${esc(it.title)}</b><span class="lib-tags"><i>${it.craft === 'knit' ? 'Knitting' : 'Crochet'}</i><i>${it.level}</i></span></span></a>`;

let libFrom = '#/tools', prevHash = '', curHash = location.hash;
addEventListener('hashchange', () => { prevHash = curHash; curHash = location.hash; });
let drawJob = 0, backTo = 0;
addEventListener('click', e => { if (e.target.closest?.('#libList .lib-card')) backTo = scrollY; }, true);
export function renderLibrary(root, id) {
  if (!id && /^#\/(projects|new|home|tools)?$/.test(prevHash || '')) libFrom = prevHash || '#/home';
  if (id) {
    const g = GRANNIES.find(x => x.id === id); if (g) return renderGranny(root, g);
    const t = TEXTURES.find(x => x.id === id), sh = SHAPES.find(x => x.id === id), rd = ROUNDS.find(x => x.id === id);
    if (t || sh || rd) return renderMade(root, t || sh || rd, sh ? 'shape' : rd ? 'round' : 'tex');
    return renderOne(root, PATTERNS.find(p => p.id === id));
  }
  const f = prefs.get('lib-filter', { craft: '', level: '', access: '', q: '' });
  const chip = (k, v, l) => `<button class="lib-chip${f[k] === v ? ' on' : ''}" data-k="${k}" data-v="${v}">${l}</button>`;
  root.innerHTML = `
  <div class="page">
    <header class="page-head"><a class="icon-btn" href="${libFrom}" aria-label="Back">${icon('back')}</a><h1 class="h-sm grow">Patterns</h1></header>
    <label class="lib-search">${icon('search')}<input id="lq" type="search" placeholder="Search patterns" value="${esc(f.q)}"></label>
    <div class="lib-chips"><span class="lib-grp">${chip('craft', '', 'All')}${chip('craft', 'knit', 'Knitting')}${chip('craft', 'crochet', 'Crochet')}</span><span class="lib-grp">${chip('access', 'free', 'Free')}${chip('access', 'pro', 'Pro')}</span><span class="lib-grp">${chip('level', 'Beginner', 'Beginner')}${chip('level', 'Easy', 'Easy')}${chip('level', 'Intermediate', 'Intermediate')}</span></div>
    <div id="libList"></div>
  </div>`;
  const draw = () => {
    const q = f.q.trim().toLocaleLowerCase();
    const items = ALL().filter(it => (!f.craft || it.craft === f.craft) && (!f.level || it.level === f.level)
      && (!f.access || (f.access === 'free') === it.free) && (!q || (it.title + ' ' + td(it.level) + ' ' + td(it.craft === 'knit' ? 'Knitting' : 'Crochet')).toLocaleLowerCase().includes(q)));
    const photos = items.filter(i => i.kind === 'photo'), grans = items.filter(i => i.kind === 'granny');
    const basics = items.filter(i => i.kind === 'made' && !i.shape && !i.round), shapes = items.filter(i => i.kind === 'made' && i.shape), rounds = items.filter(i => i.kind === 'made' && i.round);
    const sec = (h, list0, cls = '') => { const list = interleave(list0, cls.includes('grid3') ? 3 : 2); return list.length ? `<div class="sec-head"><h2>${h}</h2><span class="tiny">${list.length}</span></div><div class="lib-grid${cls}">${list.map(card).join('')}</div>` : ''; };
    const list = $('#libList', root), job = ++drawJob;
    if (!items.length) { list.innerHTML = `<p class="muted lib-none">No patterns match. Try another filter.</p>`; return; }
    // İlk ekranı hemen göster, aşağıdaki bölümleri bir sonraki karede ekle (dokunur dokunmaz açılsın)
    list.innerHTML = sec('Projects', photos) + sec('Hats and cowls', rounds);
    requestAnimationFrame(() => setTimeout(() => {
      if (job !== drawJob || !list.isConnected) return;
      list.insertAdjacentHTML('beforeend', sec('Everyday basics', basics) + sec('Amigurumi and circles', shapes, ' lib-grid3') + sec('Granny squares', grans, ' lib-grid3'));
      // Bir kalıptan geri dönünce listede kalınan yere dön
      if (backTo && /^#\/library\/./.test(prevHash)) window.scrollTo(0, backTo);
      backTo = 0;
    }, 0));
  };
  draw();
  // Önceki sayfadaki dokunuş yeni açılan listeye geçmesin (ilk 450 ms'deki tıklamaları yut)
  const born = performance.now();
  $('#libList', root).addEventListener('click', e => { if (performance.now() - born < 450 && e.target.closest('.lib-card')) { e.preventDefault(); e.stopPropagation(); } }, true);
  $('.lib-chips', root).onclick = e => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    const k = b.dataset.k, v = b.dataset.v; f[k] = f[k] === v && v ? '' : v; prefs.set('lib-filter', f);
    $$('.lib-chips [data-k="' + k + '"]', root).forEach(x => x.classList.toggle('on', f[k] === x.dataset.v)); draw();
  };
  $('#lq', root).oninput = e => { f.q = e.target.value; prefs.set('lib-filter', f); draw(); };
}

// Granny kare sayfası: renkler değiştirilebilir, iplik kalınlığına göre ölçü/iplik, Pro'da tarifin tamamı
function renderGranny(root, g) {
  const locked = !g.free && !isPro();
  const key = 'gcol-' + g.id, pal = prefs.get(key, null) || [...g.pal];
  const base = { weight: 'dk', craft: 'crochet', tool: 4 };
  let w = 'dk';
  root.innerHTML = `
  <div class="page lib-one">
    <header class="page-head"><a class="icon-btn" href="#/library" aria-label="Back">${icon('back')}</a><h1 class="h-sm grow" translate="no">${esc(grannyTitle(g))}</h1></header>
    <div class="gr-art" id="art"></div>
    <div class="lib-facts2" id="facts"></div>
    <div class="seg lib-w" id="wsel">${['sport', 'dk', 'worsted', 'aran'].map(x => `<button data-w="${x}" class="${x === w ? 'on' : ''}">${weightLabel(x)}</button>`).join('')}</div>
    <div class="card gr-cols"><div class="card-head"><h3 class="grow">Colors</h3><button class="icon-btn lbl" id="shuffle">${icon('auto')}<span class="ib-lbl">Shuffle</span></button></div>
      <p class="tiny">Tap a color to change it</p><div class="gr-sw" id="sw"></div></div>
    <button class="btn btn-primary btn-block" id="libStart">${icon('plus')}${locked ? 'Unlock with Pro' : 'Start this project'}</button>
    <h3 class="yl-h">Pattern</h3>
    <div class="card tr-out${locked ? ' gr-locked' : ''}" translate="no" id="lines"></div>
    <p class="tiny" style="margin-top:10px">A free pattern by Loopkeeper. Make it, gift it, sell what you make.</p>
  </div>`;
  const order = () => [...new Set(g.colors)];
  const draw = () => {
    $('#art', root).innerHTML = drawSquare(g.seq, g.colors.map(c => pal[g.colors.indexOf(c)]), 260);
    const st = gStats(g.seq), base_m = st.meters, wf = { sport: [24, 300], dk: [22, 230], worsted: [18, 190], aran: [16, 160] }, s = 22 / wf[w][0];
    const m = Math.round(base_m * s), grams = Math.max(5, Math.round(m / wf[w][1] * 100 / 5) * 5), cm = Math.round(st.cm * s);
    const tool = { sport: 3.5, dk: 4, worsted: 5, aran: 5.5 }[w];
    $('#facts', root).innerHTML = `
      <span>${dots(g.level)}<b>${g.level}</b></span>
      <span>${icon('clock')}<b>${fmtMins(st.mins)}</b></span>
      <span>${icon('grid')}<b>${fmtNum(cm)} × ${fmtNum(cm)} cm</b><i>${td('{a} rounds'.replace('{a}', st.rounds))}</i></span>
      <span>${icon('yarn')}<b>${td('About {n} of yarn'.replace('{n}', fmtLen(m)))}</b><i>${fmtNum(grams)} g · ${td('{a} colors'.replace('{a}', order().length))}</i></span>
      <span class="wide">${icon('hook')}<b>${fmtNum(tool)} mm hook</b><i>${weightLabel(w)}</i></span>`;
    $('#sw', root).innerHTML = order().map((c, i) => `<button class="gr-c" data-i="${i}" style="--c:${pal[g.colors.indexOf(c)]}"><i></i><span>${td('Color {x}'.replace('{x}', String.fromCharCode(65 + i)))}</span></button>`).join('');
    const L = patternLines(g.seq, g.colors);
    $('#lines', root).innerHTML = (locked ? L.slice(0, 3) : L).map(l => `<span class="tr-l">${esc(l)}</span>`).join('') + (locked ? `<span class="tr-l gr-more">${icon('star')}${td('Unlock the full pattern with Loopkeeper Pro')}</span>` : '');
  };
  draw();
  $('#wsel', root).onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; w = b.dataset.w; $$('#wsel button', root).forEach(x => x.classList.toggle('on', x === b)); draw(); };
  $('#sw', root).onclick = e => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    const c = order()[+b.dataset.i], idx = g.colors.indexOf(c), cur = PRESET_COLORS.indexOf(pal[idx]);
    pal[idx] = PRESET_COLORS[(cur + 1) % PRESET_COLORS.length]; prefs.set(key, pal); draw();
  };
  $('#shuffle', root).onclick = () => { order().forEach(c => { pal[g.colors.indexOf(c)] = PRESET_COLORS[Math.floor(Math.random() * PRESET_COLORS.length)]; }); prefs.set(key, pal); draw(); };
  $('#libStart', root).onclick = async () => {
    if (locked) { location.hash = '#/pro/patterns'; return; }
    if (!(await canAddProject())) { location.hash = '#/pro/projects'; return; }
    const name = grannyTitle(g), text = patternLines(g.seq, g.colors).join('\n');
    const proj = newProject({ name, craft: 'crochet', status: 'active', startDate: dayKey(), tool: td(`${fmtNum({ sport: 3.5, dk: 4, worsted: 5, aran: 5.5 }[w])} mm hook`), yarn: td(weightLabel(w)) });
    proj.written = { name, text, steps: splitSteps(text), at: 0, rows: true };
    await putProject(proj);
    toast('Project created. Happy making!');
    location.hash = `#/project/${proj.id}/steps`;
  };
}

// Kodla üretilen kalıp: seçilen ipliğe göre ilmek sayıları yeniden hesaplanır, ölçü aynı kalır
function renderMade(root, t, type) {
  const locked = !t.free && !isPro(), shape = type === 'shape';
  const def = shape ? 'worsted' : t.wt, build = w => shape ? buildShape(t, w) : type === 'round' ? buildRound(t, w) : buildTexture(t, w);
  const opts = shape ? ['sport', 'dk', 'worsted', 'aran'] : nearW(def);
  let w = def, cur = build(w);
  root.innerHTML = `
  <div class="page lib-one">
    <header class="page-head"><a class="icon-btn" href="#/library" aria-label="Back">${icon('back')}</a><h1 class="h-sm grow">${esc(t.title)}</h1></header>
    <div class="gr-art made-art">${MADE_PHOTOS.has(t.id) ? `<img class="made-photo" src="img/patterns/u/${t.id}.jpg" alt="">` : shape ? drawShape(t, 260) : type === 'round' ? drawRound(t, 260) : drawTexture(t, 260)}</div>
    <div class="lib-facts2" id="facts"></div>
    <div class="seg lib-w" id="wsel">${opts.map(x => `<button data-w="${x}" class="${x === w ? 'on' : ''}">${weightLabel(x)}</button>`).join('')}</div>
    <p class="tiny lib-wnote">Stitch counts are worked out for the yarn you pick, so the size stays the same.</p>
    <button class="btn btn-primary btn-block" id="libStart">${icon('plus')}${locked ? 'Unlock with Pro' : 'Start this project'}</button>
    <h3 class="yl-h">Pattern</h3>
    <div class="card tr-out${locked ? ' gr-locked' : ''}" translate="no" id="lines"></div>
    <p class="tiny" style="margin-top:10px">A free pattern by Loopkeeper. Make it, gift it, sell what you make.</p>
  </div>`;
  const tool = () => `${fmtNum(cur.tool)} mm ${cur.craft === 'knit' ? 'needles' : 'hook'}`;
  const draw = () => {
    const sz = cur.fit ? td('Fits a {a} cm head'.replace('{a}', fmtNum(cur.cm[0]))) : t.kind === 'cowl' ? td('About {a} cm around, {b} cm tall'.replace('{a}', fmtNum(cur.cm[0])).replace('{b}', fmtNum(cur.cm[1])))
      : cur.cm[0] === cur.cm[1] && shape ? `${fmtNum(cur.cm[0])} cm` : `${fmtNum(cur.cm[0])} × ${fmtNum(cur.cm[1])} cm`;
    $('#facts', root).innerHTML = `
      <span>${dots(t.level)}<b>${t.level}</b></span>
      <span>${icon('clock')}<b>${fmtMins(cur.mins)}</b></span>
      <span>${icon('grid')}<b>${sz}</b>${t.n ? `<i>× ${t.n}</i>` : ''}</span>
      <span>${icon('yarn')}<b>${td('About {n} of yarn'.replace('{n}', fmtLen(cur.meters)))}</b><i>${fmtNum(cur.grams)} g · ${weightLabel(w)}</i></span>
      <span class="wide">${icon(cur.craft === 'knit' ? 'needles' : 'hook')}<b>${tool()}</b><i>${cur.craft === 'knit' ? 'Knitting' : 'Crochet'}</i></span>`;
    const L = locked ? cur.lines.slice(0, 3) : cur.lines;
    $('#lines', root).innerHTML = L.map((l, i) => cur.heads && cur.heads.includes(i) ? `<span class="tr-l made-h">${esc(td(l))}</span>` : `<span class="tr-l">${esc(loc(l))}</span>`).join('')
      + (locked ? `<span class="tr-l gr-more">${icon('star')}${td('Unlock the full pattern with Loopkeeper Pro')}</span>` : '');
  };
  draw();
  $('#wsel', root).onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; w = b.dataset.w; cur = build(w); $$('#wsel button', root).forEach(x => x.classList.toggle('on', x === b)); draw(); };
  $('#libStart', root).onclick = async () => {
    if (locked) { location.hash = '#/pro/patterns'; return; }
    if (!(await canAddProject())) { location.hash = '#/pro/projects'; return; }
    const name = td(t.title), text = cur.lines.map(l => loc(l)).join('\n');
    const proj = newProject({ name, craft: cur.craft, status: 'active', startDate: dayKey(), tool: td(tool()), yarn: td(weightLabel(w)) + ` · ${fmtNum(cur.grams)} g` });
    proj.written = { name, text, steps: splitSteps(text), at: 0, rows: true };
    await putProject(proj);
    toast('Project created. Happy making!');
    location.hash = `#/project/${proj.id}/steps`;
  };
}

function renderOne(root, p) {
  if (!p) { location.hash = '#/library'; return; }
  const lines = linesOf(p);
  root.innerHTML = `
  <div class="page lib-one">
    <div class="lib-hero" style="background-image:url(img/patterns/${p.img}.jpg)"><a class="icon-btn glass" href="#/library" aria-label="Back">${icon('back')}</a></div>
    <h1 class="h-sm">${p.title}</h1>
    <p class="muted">${p.blurb}</p>
    <div class="lib-facts2" id="facts"></div>
    <div class="seg lib-w" id="wsel">${nearW(p.weight).map(w => `<button data-w="${w}" class="${w === p.weight ? 'on' : ''}">${weightLabel(w)}</button>`).join('')}</div>
    <p class="tiny lib-wnote" id="wnote"></p>
    <button class="btn btn-primary btn-block" id="libStart">${icon('plus')}Start this project</button>
    <h3 class="yl-h">Pattern</h3>
    <div class="card tr-out" translate="no">${lines.map(l => { const y = loc(l); return `<span class="tr-l">${esc(y)}${y !== l ? `<small>${esc(l)}</small>` : ''}</span>`; }).join('')}</div>
    <p class="tiny" style="margin-top:10px">A free pattern by Loopkeeper. Make it, gift it, sell what you make.</p>
  </div>`;
  let cur = forWeight(p, p.weight);
  const drawFacts = () => {
    $('#facts', root).innerHTML = `
      <span>${dots(p.level)}<b>${p.level}</b></span>
      <span>${icon('clock')}<b>${fmtMins(p.mins)}</b></span>
      <span>${icon('grid')}<b>${esc(p.fit ? td(p.size) : scaleSize(td(p.size), cur.s))}</b></span>
      <span>${icon('yarn')}<b>${td('About {n} of yarn'.replace('{n}', fmtLen(cur.meters)))}</b><i>${fmtNum(cur.grams)} g · ${weightLabel(cur.w)}</i></span>
      <span class="wide">${icon(p.craft === 'knit' ? 'needles' : 'hook')}<b>${toolText(p, cur.tool)}</b><i>${p.craft === 'knit' ? 'Knitting' : 'Crochet'}</i></span>`;
    $('#wnote', root).textContent = cur.w === p.weight ? 'Pick a yarn weight to see the size and yarn you need.'
      : p.fit ? 'This pattern is sized to fit. With another yarn, adjust the stitch count with the Pattern resizer.'
      : (cur.s > 1 ? 'Same pattern, thicker yarn: your piece comes out bigger.' : 'Same pattern, thinner yarn: your piece comes out smaller.');
  };
  drawFacts();
  $('#wsel', root).onclick = e => {
    const b = e.target.closest('[data-w]'); if (!b) return;
    cur = forWeight(p, b.dataset.w); $$('#wsel button', root).forEach(x => x.classList.toggle('on', x === b)); drawFacts();
  };
  $('#libStart', root).onclick = async () => {
    if (!(await canAddProject())) { location.hash = '#/pro/projects'; return; }
    const btn = $('#libStart', root); btn.disabled = true; btn.classList.add('busy');
    const name = td(p.title), text = lines.map(loc).join('\n');
    const proj = newProject({ name, craft: p.craft, status: 'active', startDate: dayKey(), tool: td(toolText(p, cur.tool)), yarn: td(weightLabel(cur.w)) + ` · ${fmtNum(cur.grams)} g`,
      notes: p.fit ? td(p.size) : scaleSize(td(p.size), cur.s) });
    proj.written = { name, text, steps: splitSteps(text), at: 0, rows: true };
    try {
      const blob = await (await fetch(`img/patterns/${p.img}.jpg`)).blob();
      const ph = await addPhoto(proj.id, blob, true); proj.photoIds = [ph.id]; proj.coverId = ph.id;
    } catch (e) { /* kapak olmadan da olur */ }
    await putProject(proj);
    toast('Project created. Happy making!');
    location.hash = `#/project/${proj.id}/steps`;
  };
}
