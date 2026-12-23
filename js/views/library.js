// Ücretsiz kalıp kütüphanesi: Loopkeeper'a ait, yeni başlayanlar için 8 kolay kalıp. Tek dokunuşla projeye dönüşür.
import { icon } from '../icons.js';
import { esc, $, toast } from '../ui.js';
import { td, fmtNum } from '../i18n.js';
import { putProject, addPhoto } from '../db.js';
import { newProject } from '../model.js';
import { dayKey } from '../stats.js';
import { canAddProject } from '../pro.js';
import { splitSteps } from './steps.js';
import { translateLine } from '../patternTr.js';
import { makeRounds } from '../rounds.js';
import { weightLabel } from '../yarn.js';

export const PATTERNS = [
  { id: 'scarf', craft: 'knit', level: 'Beginner', img: 'scarf', title: 'Garter stitch scarf', blurb: 'Only knit stitches. The perfect first project.',
    weight: 'aran', grams: 200, tool: 5.5, size: 'About 18 × 150 cm', lines: [
      'Cast on 30 sts using the long-tail cast on.',
      'Row 1: knit across (30 sts).',
      'Repeat Row 1 until the scarf measures about 150 cm.',
      'Bind off all sts knitwise, loosely.',
      'Weave in the ends. Add fringe to both ends if you like.'] },
  { id: 'dishcloth', craft: 'knit', level: 'Beginner', img: 'seed', title: 'Seed stitch dishcloth', blurb: 'A soft, bumpy texture made with knit and purl.',
    weight: 'worsted', grams: 50, tool: 4.5, size: 'About 22 × 22 cm', lines: [
      'Cast on 35 sts.',
      'Row 1: *k1, p1* rep to last st, k1.',
      'Repeat Row 1 until the cloth is about 22 cm tall.',
      'Bind off in pattern and weave in the ends.'] },
  { id: 'beanie', craft: 'knit', level: 'Easy', img: 'beanie', title: 'Ribbed beanie', blurb: 'Knit in the round with a simple crown.',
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
  { id: 'cowl', craft: 'knit', level: 'Easy', img: 'cowl', title: 'Chunky cowl', blurb: 'A quick, cosy cowl in thick yarn.',
    weight: 'bulky', grams: 200, tool: 8, size: 'About 60 cm around, 25 cm tall', lines: [
      'Cast on 80 sts on a 60 cm circular needle. Place a marker and join in the round without twisting.',
      'Rnd 1: *k2, p2* around. Repeat this rnd 5 more times.',
      'Knit every rnd until the cowl measures 21 cm.',
      'Next rnd: *k2, p2* around. Repeat this rnd 5 more times.',
      'Bind off loosely in pattern and weave in the ends.'] },
  { id: 'granny', craft: 'crochet', level: 'Easy', img: 'granny', title: 'Classic granny square', blurb: 'Make one for a coaster or many for a blanket.',
    weight: 'dk', grams: 30, tool: 4, size: 'About 12 × 12 cm', lines: [
      'Make a magic ring.',
      'Rnd 1: ch 3 (counts as 1 dc), 2 dc in ring, *ch 2, 3 dc in ring* 3 times, ch 2, join with sl st to top of ch-3 (12 dc).',
      'Rnd 2: sl st to the corner space, (ch 3, 2 dc, ch 2, 3 dc) in same space, *ch 1, (3 dc, ch 2, 3 dc) in next corner* 3 times, ch 1, join (24 dc).',
      'Rnd 3: sl st to the corner space, (ch 3, 2 dc, ch 2, 3 dc) in same space, *ch 1, 3 dc in next ch-1 space, ch 1, (3 dc, ch 2, 3 dc) in next corner* 3 times, ch 1, 3 dc in next ch-1 space, ch 1, join (36 dc).',
      'Rnd 4: work as Rnd 3, with 3 dc in each ch-1 space along the sides (48 dc).',
      'Rnd 5: work as Rnd 4 (60 dc).',
      'Rnd 6: work as Rnd 4 (72 dc).',
      'Fasten off and weave in the ends.'] },
  { id: 'washcloth', craft: 'crochet', level: 'Beginner', img: 'wash', title: 'Single crochet washcloth', blurb: 'Rows of single crochet, nothing else.',
    weight: 'worsted', grams: 50, tool: 5, size: 'About 22 × 22 cm', lines: [
      'Ch 31.',
      'Row 1: sc in 2nd ch from hook and in each ch across (30 sc).',
      'Row 2: ch 1, turn, sc in each st across (30 sc).',
      'Repeat Row 2 until the cloth is about 22 cm tall.',
      'Edging: ch 1, sc evenly around the cloth with 3 sc in each corner. Join with sl st.',
      'Fasten off and weave in the ends.'] },
  { id: 'headband', craft: 'crochet', level: 'Easy', img: 'headband', title: 'Twisted ear warmer', blurb: 'A ribbed headband with a twist at the front.',
    weight: 'worsted', grams: 60, tool: 5, size: 'About 48 × 10 cm', lines: [
      'Ch 23.',
      'Row 1: hdc in 3rd ch from hook and in each ch across (21 hdc).',
      'Row 2: ch 2, turn, hdc in the back loop of each st across (21 hdc).',
      'Repeat Row 2 until the band measures about 48 cm, or wraps snugly around the head.',
      'Fold the band in half lengthwise, then loop the two short ends through each other to make the twist.',
      'Sew the ends together through all layers, turn right side out and weave in the ends.'] },
  { id: 'ball', craft: 'crochet', level: 'Easy', img: 'ball', title: 'Amigurumi ball', blurb: 'A stuffed ball worked in a spiral. Great for toys.',
    weight: 'dk', grams: 20, tool: 3, size: 'About 7 cm across', lines: null },
];
const linesOf = p => p.lines || makeRounds('ball', 7, 0, 20, 22, 10).lines;
// Kendi kalıplarımızın satırları sözlükte tam çevrili; yoksa (top) kalıp çevirmeni
export const loc = l => { const t = td(l); return t !== l ? t : translateLine(l); };
const toolText = p => p.craft === 'knit' ? `${fmtNum(p.tool)} mm needles` : `${fmtNum(p.tool)} mm hook`;

export function renderLibrary(root, id) {
  if (id) return renderOne(root, PATTERNS.find(p => p.id === id));
  root.innerHTML = `
  <div class="page">
    <header class="page-head"><a class="icon-btn" href="#/tools" aria-label="Back">${icon('back')}</a><h1 class="h-sm grow">Free patterns</h1></header>
    <p class="sub">Easy patterns to start today. Each one becomes a project you can follow step by step.</p>
    <div class="lib-grid">${PATTERNS.map(p => `
      <a class="lib-card" href="#/library/${p.id}">
        <span class="lib-img" style="background-image:url(img/patterns/${p.img}.jpg)"></span>
        <span class="lib-body"><b>${p.title}</b><span class="lib-tags"><i>${p.craft === 'knit' ? 'Knitting' : 'Crochet'}</i><i>${p.level}</i></span></span>
      </a>`).join('')}</div>
  </div>`;
}

function renderOne(root, p) {
  if (!p) { location.hash = '#/library'; return; }
  const lines = linesOf(p);
  root.innerHTML = `
  <div class="page lib-one">
    <div class="lib-hero" style="background-image:url(img/patterns/${p.img}.jpg)"><a class="icon-btn glass" href="#/library" aria-label="Back">${icon('back')}</a></div>
    <h1 class="h-sm">${p.title}</h1>
    <p class="muted">${p.blurb}</p>
    <div class="lib-facts">
      <span>${icon(p.craft === 'knit' ? 'needles' : 'hook')}<b>${p.craft === 'knit' ? 'Knitting' : 'Crochet'}</b><i>${p.level}</i></span>
      <span>${icon('yarn')}<b>${weightLabel(p.weight)}</b><i>${fmtNum(p.grams)} g</i></span>
      <span>${icon('grid')}<b>${toolText(p)}</b><i>${p.size}</i></span>
    </div>
    <button class="btn btn-primary btn-block" id="libStart">${icon('plus')}Start this project</button>
    <h3 class="yl-h">Pattern</h3>
    <div class="card tr-out" translate="no">${lines.map(l => { const y = loc(l); return `<span class="tr-l">${esc(y)}${y !== l ? `<small>${esc(l)}</small>` : ''}</span>`; }).join('')}</div>
    <p class="tiny" style="margin-top:10px">A free pattern by Loopkeeper. Make it, gift it, sell what you make.</p>
  </div>`;
  $('#libStart', root).onclick = async () => {
    if (!(await canAddProject())) { location.hash = '#/pro/projects'; return; }
    const btn = $('#libStart', root); btn.disabled = true; btn.classList.add('busy');
    const name = td(p.title), text = lines.map(loc).join('\n');
    const proj = newProject({ name, craft: p.craft, status: 'active', startDate: dayKey(), tool: td(toolText(p)), yarn: td(weightLabel(p.weight)) + ` · ${fmtNum(p.grams)} g`,
      notes: td(p.size) });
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
