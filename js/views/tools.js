import { maybeTour } from '../tour.js';
import { mascot } from '../mascot.js';
// EKRAN: Araçlar — hesaplayıcılar ve başvuru tabloları.
import { icon } from '../icons.js';
import { esc, $, $$, toast } from '../ui.js';
import { prefs } from '../db.js';
import { isPro } from '../pro.js';
import { TERMS as GLOSS, SYMBOLS } from '../glossary.js';
import { td, fmtNum, fmtPct } from '../i18n.js';
import { plan, PLAN_ITEMS, STITCHES } from '../calc.js';
import { WEIGHTS } from '../yarn.js';
import { newProject } from '../model.js';
import { putProject } from '../db.js';
import { canAddProject } from '../pro.js';
import { STITCH_GUIDE } from '../stitches.js';
import { translateLine } from '../patternTr.js';
import { resizePattern } from '../resize.js';
import { makeChart, drawChart, hex } from '../chart.js';
import { makeRounds } from '../rounds.js';
import { TEXTURES, SHAPES, ROUNDS, drawTexture, drawShape, drawRound } from '../made.js';
import { GRANNIES, drawSquare } from '../granny.js';
import { PATTERNS } from './library.js';
import { shareBlob } from '../shareCard.js';
import { importPattern, canAddPattern } from '../patterns.js';
import { sheet } from '../ui.js';
import { uid } from '../db.js';
import { allProjects, getProject } from '../db.js';
import { stitchesFor, convertCount, spread, substitute, NEEDLES, HOOKS, TERMS, CONVERT, convert } from '../calc.js';

const TOOLS = [
  { id: 'library', href: '#/library', title: 'Patterns', text: '100 patterns with stitch counts for your yarn', ic: 'book', tone: 'coral' },
  { id: 'planner', title: 'Project planner', text: 'What to make, how many stitches to start, how long it gets', ic: 'needles', tone: 'sun' },
  { id: 'gauge', title: 'Gauge calculator', text: 'How many stitches and rows for your size', ic: 'grid', pro: true, tone: 'coral' },
  { id: 'spread', title: 'Increase & decrease evenly', text: 'Exact instructions to spread changes across a row', ic: 'sort', pro: true, tone: 'sky' },
  { id: 'substitute', title: 'Yarn substitution', text: 'How many skeins of your yarn to buy', ic: 'yarn', pro: true, tone: 'sage' },
  { id: 'sizes', title: 'Needle & hook sizes', text: 'Metric, US and UK sizes side by side', ic: 'needles', tone: 'sun' },
  { id: 'convert', title: 'Unit converter', text: 'Centimetres, inches, yards, grams and ounces', ic: 'arrow', tone: 'plum' },
  { id: 'terms', title: 'US ↔ UK crochet terms', text: 'Never mix up a double and a treble again', ic: 'hook', tone: 'slate' },
  { id: 'chart', title: 'Chart from photo', text: 'Turn any picture into a stitch chart', ic: 'grid', pro: true, tone: 'sky' },
  { id: 'rounds', title: 'Amigurumi maker', text: 'Round-by-round patterns for balls, circles and tubes', ic: 'hook', tone: 'sage' },
  { id: 'measure', title: 'Size notebook', text: 'Measurements of your loved ones, plus size charts', ic: 'note', tone: 'plum' },
  { id: 'yarnleft', title: 'Will my yarn last?', text: 'Weigh your ball and see the row where it runs out', ic: 'yarn', tone: 'sun' },
  { id: 'resize', title: 'Pattern resizer', text: 'Rewrite a whole pattern for your own gauge', ic: 'grid', pro: true, tone: 'coral' },
  { id: 'translate', title: 'Pattern translator', text: 'Read English patterns in your own language', ic: 'translate', tone: 'plum' },
  { id: 'stitches', title: 'Stitch guide', text: 'Step-by-step basics for knitting and crochet, with videos', ic: 'list', tone: 'sage' },
  { id: 'glossary', title: 'Abbreviations & symbols', text: 'Look up any pattern abbreviation or chart symbol', ic: 'book', tone: 'sky' },
  { id: 'palette', title: 'Colour palette from photo', text: 'Pull yarn colours out of any picture', ic: 'palette', pro: true, tone: 'coral' }
];
// Kalıp kütüphanesi: araçların en üstünde, iki sütunu kaplayan vitrin kartı (birkaç kalıbın küçük resmiyle)
function libCard() {
  const pick = [SHAPES.find(x => x.id === 'a12'), GRANNIES[4], TEXTURES.find(x => x.id === 't08'), ROUNDS.find(x => x.id === 'h04')];
  const arts = [drawShape(pick[0], 72), drawSquare(pick[1].seq, pick[1].pal, 72), drawTexture(pick[2], 72), drawRound(pick[3], 72)];
  return `
      <a class="tcard tcard-wide t-coral" href="#/library">
        ${!isPro() ? `<span class="lock lock-free">${td('{a} free patterns').replace('{a}', fmtNum(freePatterns()))}</span>` : ''}
        <span class="tw-text"><span class="tcard-ic">${icon('book')}</span><b>Patterns</b><span class="tiny">100 patterns with stitch counts for your yarn</span>
          <span class="tw-go">Browse 100 patterns${icon('chev')}</span></span>
        <span class="tw-arts" aria-hidden="true">${arts.map(a => `<i>${a}</i>`).join('')}</span>
      </a>`;
}
// Ücretsiz kalıp sayısı (kütüphanedeki "free" işaretlerinden)
const freePatterns = () => PATTERNS.length + [...TEXTURES, ...ROUNDS, ...SHAPES].filter(t => t.free).length + GRANNIES.filter(g => g.free).length;
// Olayları paylaşılan kapsayıcıya değil, bu sayfanın kendi öğesine bağla (sayfa değişince kendiliğinden temizlenir)
const page = root => root.firstElementChild;
const metric = () => prefs.get('units', 'metric') === 'metric';
const num = el => parseFloat(String(el.value).replace(',', '.'));

export function renderTools(root, id) {
  const tool = TOOLS.find(t => t.id === id);
  if (tool) {
    if (tool.pro && !isPro()) { location.replace('#/pro/feature'); return; }
    return renderTool(root, tool);
  }
  root.innerHTML = `
  <div class="page">
    <header class="page-head"><div class="grow"><h1>Tools${mascot()}</h1><p class="sub">Calculators and quick references</p></div></header>
    ${!isPro() ? `<p class="tools-note"><span class="tn-ic">${icon('check')}</span><span>Tools marked Pro unlock with Loopkeeper Pro. Everything else here is free.</span></p>` : ''}
    <div class="tgrid">${TOOLS.map((t, i) => t.id === 'library' ? libCard() : `
      <a class="tcard t-${t.tone}" href="${t.href || `#/tools/${t.id}`}">
        <span class="tcard-img"><img src="${t.id === 'library' ? 'img/patterns/granny.jpg' : `img/photos/tool-${t.id}.jpg`}" alt="" ${i < 4 ? '' : 'loading="lazy" '}decoding="async"></span>
        <span class="tcard-ic">${icon(t.ic)}</span>
        ${!isPro() ? (t.pro ? `<span class="lock">${icon('star')}Pro</span>` : `<span class="lock lock-free">Free</span>`) : ''}
        <b>${t.title}</b><span class="tiny">${t.text}</span>
      </a>`).join('')}
    </div>
  </div>`;
  maybeTour('tools', root);
}

function shell(root, t, body) {
  root.innerHTML = `
  <div class="page tool">
    <header class="page-head">
      <a class="icon-btn" href="#/tools" aria-label="Back to tools">${icon('back')}</a>
      <h1 class="h-sm grow">${t.title}</h1>
    </header>
    <div class="tool-hero"><img src="img/photos/tool-${t.id}.jpg" alt="" decoding="async"><span>${t.text}</span></div>
    ${body}
  </div>`;
}
const field = (id, label, val = '', extra = '') =>
  `<label class="field"><span>${label}</span><input class="input" id="${id}" type="number" inputmode="decimal" min="0" step="any" value="${val}" ${extra}></label>`;
const result = (id) => `<div class="card result" id="${id}" aria-live="polite"></div>`;

function renderTool(root, t) {
  const U = metric() ? 'cm' : 'in', base = metric() ? 10 : 4;
  if (t.id === 'gauge') {
    shell(root, t, `
      <div class="seg" id="mode"><button class="on" data-m="size">Stitches for a size</button><button data-m="adjust">Adjust a pattern</button></div>
      <div class="stack" id="size" style="margin-top:14px">
        <p class="tiny">Measure your swatch over ${base} ${U}.</p>
        <div class="grid2">${field('sts', `Stitches in ${base} ${U}`, 22)}${field('rows', `Rows in ${base} ${U}`, 30)}</div>
        <div class="grid2">${field('w', `Width you want (${U})`, metric() ? 50 : 20)}${field('h', `Length you want (${U})`, metric() ? 60 : 24)}</div>
        ${result('r1')}
      </div>
      <div class="stack" id="adjust" hidden style="margin-top:14px">
        <p class="tiny">Your gauge differs from the pattern? Convert its stitch counts.</p>
        ${field('pc', 'Stitch count in the pattern', 100)}
        <div class="grid2">${field('pg', `Pattern: stitches in ${base} ${U}`, 20)}${field('yg', `You: stitches in ${base} ${U}`, 22)}</div>
        ${result('r2')}
      </div>`);
    const calc = () => {
      const sts = num($('#sts', root)), rows = num($('#rows', root)), w = num($('#w', root)), h = num($('#h', root));
      const a = stitchesFor(sts, base, w), b = stitchesFor(rows, base, h);
      $('#r1', root).innerHTML = a ? `<div class="big-res"><div><b>${a}</b><span>stitches to cast on</span></div><div><b>${b ?? '—'}</b><span>rows to work</span></div></div>
        <p class="tiny">For ${w} × ${h} ${U}. Add any edge stitches your pattern needs.</p>` : '<p class="tiny">Fill in your swatch to see results.</p>';
      const c = convertCount(num($('#pc', root)), num($('#pg', root)), num($('#yg', root)));
      $('#r2', root).innerHTML = c ? `<div class="big-res"><div><b>${c}</b><span>stitches at your gauge</span></div></div>
        <p class="tiny">Use this wherever the pattern says ${num($('#pc', root))} stitches.</p>` : '<p class="tiny">Fill in all three numbers.</p>';
    };
    $('#mode', root).onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return;
      $$('#mode button', root).forEach(x => x.classList.toggle('on', x === b)); $('#size', root).hidden = b.dataset.m !== 'size'; $('#adjust', root).hidden = b.dataset.m !== 'adjust'; };
    page(root).addEventListener('input', calc); calc();
  }

  if (t.id === 'spread') {
    shell(root, t, `
      <div class="seg" id="mode"><button class="on" data-m="flat">Flat (rows)</button><button data-m="round">In the round</button></div>
      <div class="stack" style="margin-top:14px">
        <div class="grid2">${field('cur', 'Stitches now', 60)}${field('tgt', 'Stitches you need', 68)}</div>
        ${result('r')}
        <p class="tiny">M1 = make one stitch (increase). K2tog = knit two together (decrease). For crochet, read “K” as “work 1 stitch in each”, M1 as “2 stitches in the next” and K2tog as “work 2 together”.</p>
      </div>`);
    let mode = 'flat';
    const calc = () => {
      const r = spread(num($('#cur', root)), num($('#tgt', root)), mode);
      $('#r', root).innerHTML = r.error ? `<p class="err">${esc(r.error)}</p>` : `
        <p class="res-h">${r.inc ? `Increase ${r.n}` : `Decrease ${r.n}`} stitch${r.n === 1 ? '' : 'es'} evenly → <b>${r.total}</b> stitches</p>
        <ol class="steps">${r.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ol>`;
    };
    $('#mode', root).onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; mode = b.dataset.m;
      $$('#mode button', root).forEach(x => x.classList.toggle('on', x === b)); calc(); };
    page(root).addEventListener('input', calc); calc();
  }

  if (t.id === 'substitute') {
    const L = metric() ? 'm' : 'yd';
    shell(root, t, `
      <div class="stack">
        <p class="tiny">From the pattern:</p>
        <div class="grid2">${field('ns', 'Skeins called for', 5)}${field('nl', `Length per skein (${L})`, 200)}</div>
        <p class="tiny">Your yarn:</p>
        ${field('yl', `Length per skein (${L})`, 150)}
        <label class="field"><span>Safety margin</span><select class="input select" id="mg"><option value="0">None</option><option value="5">${fmtPct(5)}</option><option value="10" selected>${fmtPct(10)}</option><option value="15">${fmtPct(15)}</option></select></label>
        ${result('r')}
        <p class="tiny">Swap yarns of the same weight and check your gauge with a swatch. Buy from one dye lot if you can.</p>
      </div>`);
    const calc = () => {
      const r = substitute(num($('#ns', root)), num($('#nl', root)), num($('#yl', root)), +$('#mg', root).value);
      $('#r', root).innerHTML = r ? `<div class="big-res"><div><b>${r.buy}</b><span>skeins to buy</span></div><div><b>${fmtNum(Math.round(r.total))}</b><span>${L} needed in total</span></div></div>
        <p class="tiny">${fmtNum(Math.round(r.exact * 10) / 10)} skeins exactly, rounded up with your margin.</p>` : '<p class="tiny">Fill in all three lengths.</p>';
    };
    page(root).addEventListener('input', calc); page(root).addEventListener('change', calc); calc();
  }

  if (t.id === 'sizes') {
    shell(root, t, `
      <div class="seg" id="mode"><button class="on" data-m="n">Knitting needles</button><button data-m="h">Crochet hooks</button></div>
      <div class="card table-card" style="margin-top:14px"><table class="tbl" id="tbl"></table></div>
      <p class="tiny" style="margin-top:10px">Sizes follow the Craft Yarn Council chart. Brands can differ slightly; the metric size is the most reliable.</p>`);
    const draw = m => {
      $('#tbl', root).innerHTML = m === 'n'
        ? `<thead><tr><th>Metric</th><th>US</th><th>UK</th></tr></thead><tbody>${NEEDLES.map(([a, b, c]) => `<tr><td><b>${fmtNum(parseFloat(a))} mm</b></td><td>${b || '—'}</td><td>${c || '—'}</td></tr>`).join('')}</tbody>`
        : `<thead><tr><th>Metric</th><th>US</th></tr></thead><tbody>${HOOKS.map(([a, b]) => `<tr><td><b>${fmtNum(parseFloat(a))} mm</b></td><td>${b}</td></tr>`).join('')}</tbody>`;
    };
    $('#mode', root).onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; $$('#mode button', root).forEach(x => x.classList.toggle('on', x === b)); draw(b.dataset.m); };
    draw('n');
  }

  if (t.id === 'convert') {
    shell(root, t, `<div class="stack">${Object.entries(CONVERT).map(([k, c]) => `
      <div class="card conv" data-k="${k}">
        <h3>${c.label}</h3>
        <div class="conv-row">
          <input class="input" type="number" inputmode="decimal" step="any" value="${k === 'length' ? 10 : 100}" data-in>
          <select class="input select" data-from>${c.units.map(([u]) => `<option ${u === (k === 'length' ? 'cm' : 'g') ? 'selected' : ''}>${u}</option>`).join('')}</select>
        </div>
        <div class="conv-out" data-out></div>
      </div>`).join('')}</div>`);
    const calc = () => $$('.conv', root).forEach(card => {
      const k = card.dataset.k, v = num($('[data-in]', card)), from = $('[data-from]', card).value;
      $('[data-out]', card).innerHTML = CONVERT[k].units.filter(([u]) => u !== from).map(([u]) => {
        const r = convert(k, v, from, u);
        return `<div><b>${r == null ? '—' : fmtNum(Math.round(r * 100) / 100)}</b><span>${u}</span></div>`;
      }).join('');
    });
    page(root).addEventListener('input', calc); page(root).addEventListener('change', calc); calc();
  }

  if (t.id === 'planner') {
    const m = metric(), U = m ? 'cm' : 'in', toCm = v => m ? v : v * 2.54, fromCm = v => m ? v : v / 2.54;
    const st = { item: 'scrubber', craft: 'knit', stitch: 'garter', weight: 'worsted', own: false };
    const fmt = v => fmtNum(Math.round(v * 10) / 10);
    shell(root, t, `
      <h2 class="set-h">What are you making?</h2>
      <div class="chips pl-items">${PLAN_ITEMS.map(i => `<button class="chip ${i.id === st.item ? 'on' : ''}" data-item="${i.id}">${esc(i.label)}</button>`).join('')}</div>
      <div class="seg" id="plCraft" style="margin-top:14px"><button class="on" data-c="knit">Knitting</button><button data-c="crochet">Crochet</button></div>
      <div class="card form-card" style="margin-top:12px">
        <div class="two">
          <label class="field"><span>Width (${U})</span><input class="input" id="plW" inputmode="decimal"></label>
          <label class="field"><span>Length (${U})</span><input class="input" id="plH" inputmode="decimal"></label>
        </div>
        <label class="field"><span>Weight</span><select class="input" id="plWt">${WEIGHTS.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label>
        <label class="field"><span>Stitch</span><select class="input" id="plSt"></select></label>
        <label class="switch-row"><input type="checkbox" id="plOwn"><span>I know my gauge</span></label>
        <div class="two" id="plGauge" hidden>
          <label class="field"><span>${m ? 'Stitches in 10 cm' : 'Stitches in 4 in'}</span><input class="input" id="plS10" inputmode="decimal"></label>
          <label class="field"><span>${m ? 'Rows in 10 cm' : 'Rows in 4 in'}</span><input class="input" id="plR10" inputmode="decimal"></label>
        </div>
      </div>
      <div class="pl-result" id="plOut"></div>
      <h2 class="set-h">How long will it be?</h2>
      <div class="card form-card"><label class="field"><span>Rows done so far</span><input class="input" id="plDone" inputmode="numeric" placeholder="0"></label><p class="pl-len" id="plLen"></p></div>
      <p class="tiny" style="margin:12px 2px 18px">These are estimates for an average knitter. Knit a small swatch and enter your own gauge for exact numbers.</p>
      <button class="btn btn-primary btn-block" id="plStart" style="margin-bottom:24px">${icon('plus')} Start this project</button>`);
    const P = page(root);
    const fillStitches = () => { $('#plSt', P).innerHTML = Object.entries(STITCHES).filter(([, v]) => v.craft === st.craft).map(([k, v]) => `<option value="${k}" ${k === st.stitch ? 'selected' : ''}>${esc(v.label)}</option>`).join(''); };
    const pickItem = id => {
      const it = PLAN_ITEMS.find(i => i.id === id); st.item = id; st.stitch = it[st.craft]; st.weight = it.weight;
      $('#plW', P).value = fmt(fromCm(it.w)); $('#plH', P).value = fmt(fromCm(it.h)); $('#plWt', P).value = it.weight;
      $$('[data-item]', P).forEach(b => b.classList.toggle('on', b.dataset.item === id)); fillStitches(); calc();
    };
    let last = null;
    const calc = () => {
      const w = toCm(num($('#plW', P))), h = toCm(num($('#plH', P)));
      if (!(w > 0 && h > 0)) { $('#plOut', P).innerHTML = ''; last = null; return; }
      const k = m ? 1 : 10 / (4 * 2.54);     // 4 inçlik örneği 10 cm'ye çevir
      last = plan({ craft: st.craft, stitch: st.stitch, weight: st.weight, w, h,
        sts10: st.own ? num($('#plS10', P)) * k : 0, rows10: st.own ? num($('#plR10', P)) * k : 0 });
      const yarn = m ? `${last.meters} m` : `${Math.ceil(last.meters * 1.094)} yd`;
      $('#plOut', P).innerHTML = `
        <div class="pl-big"><b>${last.stitches}</b><span>stitches to start</span></div>
        <div class="pl-big"><b>${last.rows}</b><span>rows to work</span></div>
        <div class="pl-big"><b>≈ ${yarn}</b><span>of yarn</span></div>
        <div class="pl-how">${icon('book')}<p>${st.craft === 'knit'
          ? `<span>Cast on ${last.stitches} stitches.</span> <span>Stitch</span>: <span>${esc(STITCHES[st.stitch].label)}</span>. <span>Keep going for about ${last.rows} rows.</span>`
          : `<span>${last.into === 3 ? `Chain ${last.chain}, then work into the 3rd chain from the hook.` : `Chain ${last.chain}, then work into the 2nd chain from the hook.`}</span> <span>Stitch</span>: <span>${esc(STITCHES[st.stitch].label)}</span>. <span>Keep going for about ${last.rows} rows.</span>`}</p></div>
        <p class="tiny pl-basis">${basis()}</p>`;
      showLen();
    };
    // İplik tahmininin nasıl hesaplandığı: kullanıcı kendi örneğiyle karşılaştırabilsin
    const basis = () => {
      const perCm = 10 / last.sts10 * STITCHES[st.stitch].use;
      const r1 = x => fmtNum(Math.round(x * 10) / 10);
      return m
        ? `Estimated from ${r1(last.sts10)} stitches and ${r1(last.rows10)} rows per 10 cm, about ${r1(perCm)} cm of yarn per stitch, plus 10% extra.`
        : `Estimated from ${r1(last.sts10 * 1.016)} stitches and ${r1(last.rows10 * 1.016)} rows per 4 in, about ${r1(perCm / 2.54)} in of yarn per stitch, plus 10% extra.`;
    };
    const showLen = () => {
      const n = parseInt($('#plDone', P).value, 10);
      $('#plLen', P).innerHTML = last && n > 0 ? `<b>${n} rows ≈ ${fmt(fromCm(last.cmAt(n)))} ${U}</b>` : '';
    };
    $('.pl-items', P).onclick = e => { const b = e.target.closest('[data-item]'); if (b) pickItem(b.dataset.item); };
    $('#plCraft', P).onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; st.craft = b.dataset.c;
      $$('#plCraft button', P).forEach(x => x.classList.toggle('on', x === b)); st.stitch = PLAN_ITEMS.find(i => i.id === st.item)[st.craft]; fillStitches(); calc(); };
    $('#plWt', P).onchange = e => { st.weight = e.target.value; calc(); };
    $('#plSt', P).onchange = e => { st.stitch = e.target.value; calc(); };
    $('#plOwn', P).onchange = e => { st.own = e.target.checked; $('#plGauge', P).hidden = !st.own; calc(); };
    ['#plW', '#plH', '#plS10', '#plR10'].forEach(s => $(s, P).oninput = calc);
    $('#plDone', P).oninput = showLen;
    $('#plStart', P).onclick = async () => {
      if (!last) return;
      if (!(await canAddProject())) { location.hash = '#/pro/projects'; return; }
      const it = PLAN_ITEMS.find(i => i.id === st.item);
      const p = newProject({ name: td(it.label), craft: st.craft === 'knit' ? 'knit' : 'crochet', status: 'planned',
        notes: `${$('#plOut', P).innerText.replace(/\n+/g, ' · ')}`,
        counter: { rows: 0, stitches: 0, goal: last.rows, history: [] } });
      await putProject(p); toast(td('Project created')); location.hash = `#/project/${p.id}`;
    };
    pickItem(st.item);
  }

  if (t.id === 'glossary') {
    shell(root, t, `
      <label class="search"><span class="sr">Search</span>${icon('search')}<input class="input" id="gq" type="search" placeholder="k2tog, sc, yo…" autocomplete="off"></label>
      <div class="seg" id="gk" style="margin-top:10px"><button class="on" data-k="all">All</button><button data-k="k">Knitting</button><button data-k="c">Crochet</button></div>
      <div class="card table-card" style="margin-top:12px"><div id="gl"></div></div>
      <h2 class="set-h">Crochet chart symbols</h2>
      <div class="symgrid">${SYMBOLS.map(([k, svg]) => `<div class="sym">${svg}<b>${esc(GLOSS.find(g => g[2] === k)?.[0] || k)}</b><span class="tiny">${esc(td(GLOSS.find(g => g[2] === k)?.[3] || ''))}</span></div>`).join('')}</div>`);
    let kind = 'all';
    const draw = () => {
      const q = $('#gq', root).value.trim().toLowerCase();
      const rows = GLOSS.filter(([a, k, key, d]) => (kind === 'all' || k === kind || k === 'b') && (!q || a.toLowerCase().includes(q) || td(d).toLowerCase().includes(q)));
      $('#gl', root).innerHTML = rows.length ? rows.map(([a, k, key, d]) => `<div class="gl-row"><b>${esc(a)}</b><span>${esc(td(d))}</span></div>`).join('') : '<p class="tiny" style="padding:14px 0">No matches</p>';
    };
    $('#gq', root).oninput = draw;
    $('#gk', root).onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; kind = b.dataset.k; $$('#gk button', root).forEach(x => x.classList.toggle('on', x === b)); draw(); };
    draw();
  }

  if (t.id === 'translate') {
    shell(root, t, `
      <p class="tiny">Paste a pattern written in English. Abbreviations like k2tog, yo or sc and common words are turned into your language, line by line.</p>
      <textarea class="textarea" id="trIn" translate="no" maxlength="200000" placeholder="Row 1: ch 21, sc in 2nd ch from hook, sc across, turn." style="min-height:150px;margin-top:10px"></textarea>
      <div class="card tr-out" id="trOut" style="margin-top:12px" hidden translate="no"></div>
      <button class="btn btn-primary btn-block" id="trUse" style="margin-top:12px" hidden>${icon('list')}Follow it step by step</button>
      <p class="tiny" style="margin-top:10px">Patterns from other languages, charts and photos can’t be translated. Always check stitch counts with the original.</p>`);
    const draw = () => {
      const lines = $('#trIn', root).value.split('\n').map(x => x.trim()).filter(Boolean);
      $('#trOut', root).hidden = !lines.length; $('#trUse', root).hidden = !lines.length;
      $('#trOut', root).innerHTML = lines.slice(0, 400).map(x => { const y = translateLine(x); return `<span class="tr-l">${esc(y)}${y !== x ? `<small>${esc(x)}</small>` : ''}</span>`; }).join('');
    };
    let tt; $('#trIn', root).oninput = () => { clearTimeout(tt); tt = setTimeout(draw, 200); };
    // Kalıbı bir projeye "yazılı kalıp" olarak ekle (Paylaş ekranındaki proje seçiciyi kullanır)
    $('#trUse', root).onclick = async () => {
      const text = $('#trIn', root).value.trim(); if (!text) return;
      const c = await caches.open('lk-share'); for (const k of await c.keys()) await c.delete(k);
      const base = new URL('./', location.href).href;
      await c.put(base + '__share/meta', new Response(JSON.stringify({ title: '', text, url: '', files: [], at: Date.now() }), { headers: { 'content-type': 'application/json' } }));
      location.hash = '#/share';
    };
  }

  if (t.id === 'chart') {
    const st = prefs.get('chart', { w: 60, n: 6, craft: 'k' });
    shell(root, t, `
      <label class="btn btn-primary btn-block" style="margin-top:4px">${icon('image')}Choose a photo<input type="file" accept="image/*" class="sr" id="chIn"></label>
      <div class="seg" id="chCraft" style="margin-top:12px">${[['k', 'Knitting'], ['c', 'Crochet'], ['x', 'Cross-stitch']].map(([k, l]) => `<button data-k="${k}" class="${st.craft === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <label class="field" style="margin-top:12px"><span>Width in stitches: <b id="chWv" translate="no">${st.w}</b></span><input type="range" id="chW" min="20" max="150" step="1" value="${st.w}"></label>
      <label class="field"><span>Number of colours: <b id="chNv" translate="no">${st.n}</b></span><input type="range" id="chN" min="2" max="12" step="1" value="${st.n}"></label>
      <div class="card ch-out" id="chOut" hidden>
        <p class="ch-sum" id="chSum"></p>
        <div class="ch-wrap"><canvas id="chCv"></canvas></div>
        <div class="ch-leg" id="chLeg"></div>
      </div>
      <div class="grid2" id="chBtns" style="margin-top:12px" hidden>
        <button class="btn btn-soft" id="chSave">${icon('download')}Save chart</button>
        <button class="btn btn-primary" id="chAdd">${icon('book')}Add to a project</button>
      </div>
      <p class="tiny" style="margin-top:10px">Row 1 is at the bottom. Read knitting charts from right to left on right-side rows. Simple pictures with clear shapes work best.</p>`);
    let img = null, ch = null, tt;
    const build = () => {
      if (!img) return;
      ch = makeChart(img, st.w, st.n, st.craft);
      $('#chOut', root).hidden = false; $('#chBtns', root).hidden = false;
      $('#chSum', root).textContent = `${fmtNum(ch.W)} stitches wide × ${fmtNum(ch.H)} rows`;
      const cv = $('#chCv', root), cw = Math.max(2, Math.min(14, ($('.ch-wrap', root).clientWidth - 50) / ch.W));
      drawChart(cv, ch, cw, { numbers: true, symbols: true });
      $('#chLeg', root).innerHTML = ch.palette.map(p => `<span class="ch-li"><i style="background:${hex(p.rgb)}" translate="no">${p.sym}</i>${fmtNum(p.count)} stitches</span>`).join('');
    };
    const later = () => { clearTimeout(tt); tt = setTimeout(build, 120); };
    $('#chIn', root).onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try { img = await createImageBitmap(f); build(); } catch (err) { toast('Could not read that photo'); }
    };
    $('#chW', root).oninput = e => { st.w = +e.target.value; $('#chWv', root).textContent = st.w; prefs.set('chart', st); later(); };
    $('#chN', root).oninput = e => { st.n = +e.target.value; $('#chNv', root).textContent = st.n; prefs.set('chart', st); later(); };
    $('#chCraft', root).onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; st.craft = b.dataset.k; prefs.set('chart', st);
      $$('#chCraft button', root).forEach(x => x.classList.toggle('on', x === b)); build(); };
    // Büyük, simgeli ve renk listeli baskı sürümü
    const bigChart = () => new Promise(res => {
      const c = document.createElement('canvas'), cw = Math.max(12, Math.min(24, Math.floor(2400 / ch.W)));
      drawChart(c, ch, cw, { numbers: true, symbols: true, legend: { cols: 3, row: 44, top: 40, font: 22, label: p => td(`${fmtNum(p.count)} stitches`) } });
      c.toBlob(res, 'image/png');
    });
    $('#chSave', root).onclick = async () => { if (!ch) return; toast(td('Preparing your chart…')); shareBlob(await bigChart(), 'Loopkeeper chart.png', 'Loopkeeper'); };
    $('#chAdd', root).onclick = async () => {
      if (!ch) return;
      if (!(await canAddPattern())) { location.hash = '#/pro/feature'; return; }
      const ps = (await allProjects()).filter(p => p.status !== 'done').sort((a, b) => (b.lastWorkedAt || 0) - (a.lastWorkedAt || 0));
      if (!ps.length) { toast('Create a project first'); return; }
      const s = sheet(`<h2>Add to a project</h2><div class="pick-list">${ps.map(p => `<button class="set-row" data-id="${esc(p.id)}"><span class="grow" translate="no">${esc(p.name)}</span>${icon('chev')}</button>`).join('')}</div>`, { label: 'Add to a project' });
      s.el.addEventListener('click', async e => {
        const b = e.target.closest('[data-id]'); if (!b) return; s.close();
        const p = await getProject(b.dataset.id); if (!p) return;
        const blob = await bigChart();
        const m = await importPattern(p, new File([blob], td('Chart from photo') + '.png', { type: 'image/png' }));
        await putProject(p); location.hash = `#/project/${p.id}/pattern/${m.id}`;
      });
    };
  }

  if (t.id === 'rounds') {
    const st = { shape: 'ball', d: metric() ? 8 : 3, len: metric() ? 6 : 2.5, s: metric() ? 20 : 8, r: metric() ? 22 : 9, ...prefs.get('rounds', {}) };
    shell(root, t, `
      <div class="seg" id="rdShape">${[['ball', 'Ball'], ['circle', 'Flat circle'], ['tube', 'Tube']].map(([k, l]) => `<button data-k="${k}" class="${st.shape === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="grid2" style="margin-top:12px">${field('rdD', `Diameter (${U})`, st.d)}<span id="rdLenBox">${field('rdL', `Length (${U})`, st.len)}</span></div>
      <p class="tiny" style="margin-top:14px">Your single crochet gauge (a small swatch worked in the round is best):</p>
      <div class="grid2">${field('rdS', `Stitches in ${base} ${U}`, st.s)}${field('rdR', `Rows in ${base} ${U}`, st.r)}</div>
      <div class="card rd-out tr-out" id="rdOut" style="margin-top:12px"></div>
      <div class="grid2" style="margin-top:12px">
        <button class="btn btn-soft" id="rdCopy">${icon('copy')}Copy</button>
        <button class="btn btn-primary" id="rdUse">${icon('list')}Follow it step by step</button>
      </div>
      <p class="tiny" style="margin-top:10px">sc = single crochet, inc = 2 sc in the same stitch, dec = single crochet 2 together. Work in a spiral without joining; a stitch marker helps.</p>`);
    let text = '';
    const draw = () => {
      st.d = num($('#rdD', root)); st.len = num($('#rdL', root)); st.s = num($('#rdS', root)); st.r = num($('#rdR', root));
      prefs.set('rounds', st);
      $('#rdLenBox', root).style.visibility = st.shape === 'tube' ? '' : 'hidden';
      const out = $('#rdOut', root);
      if (!(st.d > 0 && st.s > 0 && st.r > 0 && (st.shape !== 'tube' || st.len > 0))) { out.innerHTML = '<p class="err">Fill in the size and your gauge.</p>'; text = ''; return; }
      const r = makeRounds(st.shape, st.d, st.len, st.s, st.r, base);
      text = r.lines.join('\n');
      out.innerHTML = `<p class="rz-sum">${fmtNum(r.rounds)} rounds, up to ${fmtNum(r.max)} stitches</p><div translate="no">${r.lines.map(l => { const y = translateLine(l); return `<span class="tr-l">${esc(y)}${y !== l ? `<small>${esc(l)}</small>` : ''}</span>`; }).join('')}</div>`;
    };
    page(root).addEventListener('input', draw);
    $('#rdShape', root).onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; st.shape = b.dataset.k;
      $$('#rdShape button', root).forEach(x => x.classList.toggle('on', x === b)); draw(); };
    $('#rdCopy', root).onclick = async () => {
      try { await navigator.clipboard.writeText(text); }
      catch (e) { const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e2) {} ta.remove(); }
      toast('Copied');
    };
    $('#rdUse', root).onclick = async () => {
      if (!text) return;
      const c = await caches.open('lk-share'); for (const k of await c.keys()) await c.delete(k);
      const baseUrl = new URL('./', location.href).href;
      const title = { ball: 'Ball', circle: 'Flat circle', tube: 'Tube' }[st.shape];
      await c.put(baseUrl + '__share/meta', new Response(JSON.stringify({ title: td(title), text, url: '', files: [], at: Date.now() }), { headers: { 'content-type': 'application/json' } }));
      location.hash = '#/share';
    };
    draw();
  }

  if (t.id === 'measure') renderMeasure(root, t, shell);

  if (t.id === 'yarnleft') {
    const W = metric() ? 'g' : 'oz', saved = prefs.get('yl', {});
    const wf = (id, label, v, step = 'any') => `<label class="field"><span>${label}</span><input class="input" id="${id}" type="number" inputmode="decimal" min="0" step="${step}" value="${v ?? ''}"></label>`;
    shell(root, t, `
      <label class="field"><span>Project</span><select class="input" id="ylP" translate="no"><option value="">—</option></select></label>
      <h3 class="yl-h"><span>1</span>Weigh the ball</h3>
      <div class="grid2">${wf('w1', `Ball weight (${W})`, saved.w1)}${wf('r1', 'At row', saved.r1, 1)}</div>
      <h3 class="yl-h"><span>2</span>Weigh it again a few rows later</h3>
      <div class="grid2">${wf('w2', `Ball weight (${W})`, saved.w2)}${wf('r2', 'At row', saved.r2, 1)}</div>
      <h3 class="yl-h"><span>3</span>Your project</h3>
      ${wf('tot', 'Rows in the whole project', saved.tot, 1)}
      <div class="grid2">${wf('spare', 'Spare balls', saved.spare ?? 0, 1)}${wf('ball', `Weight of one ball (${W})`, saved.ball ?? (metric() ? 50 : 1.75))}</div>
      ${result('ylR')}
      <p class="tiny" style="margin-top:10px">Weigh only the ball, not the knitting. Let the work rest next to the scale so it doesn’t pull. The more rows between the two weighings, the more exact the result.</p>`);
    const ids = ['w1', 'r1', 'w2', 'r2', 'tot', 'spare', 'ball'];
    const val = () => Object.fromEntries(ids.map(k => [k, num($('#' + k, root))]));
    let proj = null, saveT;
    const f1 = v => fmtNum(Math.round(v * 10) / 10);
    const calc = () => {
      const v = val(), out = $('#ylR', root);
      if (![v.w1, v.r1, v.w2, v.r2].every(Number.isFinite)) { out.innerHTML = '<p class="tiny">Weigh the ball twice, a few rows apart, to see the result.</p>'; return; }
      if (!(v.w2 < v.w1) || !(v.r2 > v.r1)) { out.innerHTML = '<p class="err">The second weighing must be lighter and at a later row.</p>'; return; }
      const per = (v.w1 - v.w2) / (v.r2 - v.r1);
      const have = v.w2 + (v.spare > 0 ? v.spare : 0) * (v.ball > 0 ? v.ball : 0);
      const endRow = Math.floor(v.r2 + have / per);
      let html = `<p class="tiny">About ${f1(per)} ${W} of yarn per row</p>`;
      if (Number.isFinite(v.tot) && v.tot > v.r2) {
        const need = (v.tot - v.r2) * per, left = have - need;
        if (left >= 0) html += `<div class="yl-ok">${icon('check')}<div><b>You have enough yarn</b><span>About ${f1(left)} ${W} will be left over.</span></div></div>`;
        else {
          const balls = v.ball > 0 ? Math.ceil(-left / v.ball) : null;
          html += `<div class="big-res"><div><b>${fmtNum(endRow)}</b><span>row where your yarn runs out</span></div>${balls ? `<div><b>${fmtNum(balls)}</b><span>more balls to buy</span></div>` : ''}</div>
            <p class="tiny">You need about ${f1(-left)} ${W} more yarn.</p>`;
        }
      } else html += `<div class="big-res"><div><b>${fmtNum(endRow)}</b><span>row where your yarn runs out</span></div></div>`;
      out.innerHTML = html;
    };
    const persist = () => {
      const v = val(); prefs.set('yl', v);
      if (!proj) return;
      clearTimeout(saveT); saveT = setTimeout(async () => {
        const p = await getProject(proj); if (!p) return;
        p.yarnCheck = v; putProject(p).catch(() => {});
      }, 600);
    };
    page(root).addEventListener('input', () => { calc(); persist(); });
    allProjects().then(ps => {
      const sel = $('#ylP', root); if (!sel) return;
      ps.filter(p => p.status !== 'done').sort((a, b) => (b.lastWorkedAt || 0) - (a.lastWorkedAt || 0))
        .forEach(p => sel.insertAdjacentHTML('beforeend', `<option value="${esc(p.id)}">${esc(td(p.name || ''))}</option>`));
      sel.onchange = async () => {
        proj = sel.value || null; if (!proj) return;
        const p = await getProject(proj); if (!p) return;
        const yc = p.yarnCheck || {};
        for (const k of ids) if (yc[k] != null) $('#' + k, root).value = yc[k];
        if (p.counter?.rows != null && yc.r2 == null) $('#r2', root).value = p.counter.rows;
        if (p.counter?.goal && yc.tot == null) $('#tot', root).value = p.counter.goal;
        calc();
      };
    });
    calc();
  }

  if (t.id === 'resize') {
    const s0 = prefs.get('rz', {});
    shell(root, t, `
      <p class="tiny">Your gauge is different from the pattern’s? Paste the pattern and every stitch and row count is rewritten for your gauge.</p>
      <div class="grid2" style="margin-top:10px">${field('ps', `Pattern: stitches in ${base} ${U}`, s0.ps ?? 20)}${field('pr', `Pattern: rows in ${base} ${U}`, s0.pr ?? 28)}</div>
      <div class="grid2">${field('ys', `You: stitches in ${base} ${U}`, s0.ys ?? 22)}${field('yr', `You: rows in ${base} ${U}`, s0.yr ?? 30)}</div>
      <div class="seg" id="rzMode" style="margin-top:6px"><button data-m="parity" class="${s0.mode !== 'mult' ? 'on' : ''}">Odd or even, like the pattern</button><button data-m="mult" class="${s0.mode === 'mult' ? 'on' : ''}">Multiple of a repeat</button></div>
      <div class="grid2" id="rzMult" style="margin-top:10px" ${s0.mode === 'mult' ? '' : 'hidden'}>${field('rm', 'Stitch repeat', s0.rm ?? 4)}${field('rp', 'Plus extra stitches', s0.rp ?? 2)}</div>
      <textarea class="textarea" id="rzIn" translate="no" maxlength="200000" placeholder="CO 88 (96, 104) sts. Work in rib for 20 rows…" style="min-height:150px;margin-top:12px"></textarea>
      <div class="card rz-out" id="rzOut" style="margin-top:12px" hidden></div>
      <div class="grid2" id="rzBtns" style="margin-top:12px" hidden>
        <button class="btn btn-soft" id="rzCopy">${icon('copy')}Copy</button>
        <button class="btn btn-primary" id="rzUse">${icon('list')}Follow it step by step</button>
      </div>
      <p class="tiny" style="margin-top:10px">Counts like “88 sts”, “CO 88” and “20 rows” are changed. Measurements, row numbers, small numbers and counts inside instructions (like k20) stay the same, so check shaping and stitch repeats yourself.</p>`);
    let mode = s0.mode === 'mult' ? 'mult' : 'parity', last = '';
    const draw = () => {
      const v = { ps: num($('#ps', root)), pr: num($('#pr', root)), ys: num($('#ys', root)), yr: num($('#yr', root)), rm: num($('#rm', root)), rp: num($('#rp', root)) };
      prefs.set('rz', { ...v, mode });
      const text = $('#rzIn', root).value, out = $('#rzOut', root);
      const ok = text.trim() && v.ps > 0 && v.pr > 0 && v.ys > 0 && v.yr > 0;
      out.hidden = !text.trim(); $('#rzBtns', root).hidden = !ok;
      if (!text.trim()) return;
      if (!ok) { out.innerHTML = '<p class="err">Fill in both gauges.</p>'; return; }
      const r = resizePattern(text.slice(0, 200000), v.ys / v.ps, v.yr / v.pr, { mode, mult: v.rm, plus: v.rp });
      last = r.text;
      out.innerHTML = `<p class="rz-sum">${r.changes ? `${fmtNum(r.changes)} numbers changed` : 'No stitch or row counts found to change.'}</p>
        <div class="rz-text" translate="no">${r.parts.map(x => x.old != null ? `<b class="rz-new">${esc(x.t)}</b><s class="rz-old">${esc(x.old)}</s>` : esc(x.t)).join('')}</div>`;
    };
    let tt; page(root).addEventListener('input', () => { clearTimeout(tt); tt = setTimeout(draw, 200); });
    $('#rzMode', root).onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; mode = b.dataset.m;
      $$('#rzMode button', root).forEach(x => x.classList.toggle('on', x === b)); $('#rzMult', root).hidden = mode !== 'mult'; draw(); };
    $('#rzCopy', root).onclick = async () => {
      try { await navigator.clipboard.writeText(last); }
      catch (e) { const ta = document.createElement('textarea'); ta.value = last; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e2) {} ta.remove(); }
      toast('Copied');
    };
    $('#rzUse', root).onclick = async () => {
      if (!last.trim()) return;
      const c = await caches.open('lk-share'); for (const k of await c.keys()) await c.delete(k);
      const baseUrl = new URL('./', location.href).href;
      await c.put(baseUrl + '__share/meta', new Response(JSON.stringify({ title: '', text: last, url: '', files: [], at: Date.now() }), { headers: { 'content-type': 'application/json' } }));
      location.hash = '#/share';
    };
    draw();
  }

  if (t.id === 'stitches') {
    let kind = prefs.get('craft-guide', 'k');
    shell(root, t, `
      <div class="seg" id="sgk"><button data-k="k">Knitting</button><button data-k="c">Crochet</button></div>
      <div class="sg-list" id="sg"></div>`);
    const draw = () => {
      $$('#sgk button', root).forEach(x => x.classList.toggle('on', x.dataset.k === kind));
      $('#sg', root).innerHTML = STITCH_GUIDE.filter(x => x.craft === kind).map(x => `
        <details class="card sg">
          <summary><span class="sg-n">${icon(kind === 'k' ? 'needles' : 'hook')}</span><b class="grow">${esc(x.name)}</b>${icon('chev', 'class="sg-chev"')}</summary>
          <ol class="sg-steps">${x.steps.map(st => `<li>${esc(st)}</li>`).join('')}</ol>
          <a class="btn btn-soft small sg-vid" data-v="${esc(x.id)}" target="_blank" rel="noopener noreferrer" href="#">${icon('play')}Watch a video</a>
        </details>`).join('');
      // Video araması uygulamanın dilinde: ilmeğin adı + "örgü/tığ anlatımı"
      $$('[data-v]', root).forEach(a => {
        const x = STITCH_GUIDE.find(z => z.id === a.dataset.v);
        a.href = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(td(x.name) + ' ' + td(x.craft === 'k' ? 'knitting tutorial' : 'crochet tutorial'));
      });
    };
    $('#sgk', root).onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; kind = b.dataset.k; prefs.set('craft-guide', kind); draw(); };
    draw();
  }

  if (t.id === 'palette') {
    shell(root, t, `
      <div class="stack">
        <label class="pal-drop" id="drop">${icon('image')}<b>Choose a photo</b><span class="tiny">A sunset, a flower, a room you love — we’ll find its colours</span>
          <input type="file" accept="image/*" id="pin" class="sr"></label>
        <div id="pal"></div>
      </div>`);
    $('#pin', root).onchange = async e => {
      const f = e.target.files[0]; if (!f || !/^image\//.test(f.type)) return;
      const url = URL.createObjectURL(f);
      try {
        const colors = await extractPalette(f, 6);
        $('#drop', root).innerHTML = `<img src="${url}" alt="Your photo"><input type="file" accept="image/*" id="pin2" class="sr">`;
        $('#pal', root).innerHTML = `
          <div class="pal-strip">${colors.map(c => `<i style="background:${c.hex};flex:${Math.max(6, c.share)}"></i>`).join('')}</div>
          <div class="pal-list">${colors.map(c => `
            <div class="pal-row"><span class="pal-sw" style="background:${c.hex}"></span><b>${c.hex.toUpperCase()}</b><span class="tiny">${fmtPct(c.share)}</span>
              <button class="btn btn-ghost small" data-copy="${c.hex}">Copy</button>
              <button class="btn btn-soft small" data-yarn="${c.hex}">Add yarn</button></div>`).join('')}</div>`;
        $$('[data-copy]', root).forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copy); toast('Copied ' + b.dataset.copy); } catch (er) { toast(b.dataset.copy); } });
        $$('[data-yarn]', root).forEach(b => b.onclick = () => { prefs.set('draftColor', b.dataset.yarn); location.hash = '#/stash/new'; });
      } catch (er) { toast('Couldn’t read that photo'); }
    };
  }

  if (t.id === 'terms') {
    shell(root, t, `
      <p class="tiny">The same stitch can have different names. Check which terms your pattern uses — it’s usually stated near the top.</p>
      <div class="card table-card" style="margin-top:12px"><table class="tbl"><thead><tr><th>US</th><th>UK</th></tr></thead><tbody>
        ${TERMS.map(([a, an, b, bn]) => { const loc = td(an); return `<tr><td><b>${a}</b><br><span class="tiny" translate="no">${an}</span></td><td><b>${b}</b><br><span class="tiny" translate="no">${bn}</span></td></tr>${loc !== an ? `<tr class="term-loc"><td colspan="2" translate="no">= ${esc(loc)}</td></tr>` : ''}`; }).join('')}
      </tbody></table></div>`);
  }
}

// Fotoğraftan baskın renkleri bulur (k-ortalamalar kümeleme, tamamen telefonda çalışır)
async function extractPalette(file, k) {
  const bmp = await createImageBitmap(file);
  const W = 96, H = Math.max(1, Math.round(W * bmp.height / bmp.width));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data, px = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) px.push([d[i], d[i + 1], d[i + 2]]);
  // Başlangıç merkezleri: aydınlığa göre sıralı piksellerden eşit aralıklı seçim
  const sorted = [...px].sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));
  let cent = Array.from({ length: k }, (_, i) => [...sorted[Math.floor((i + .5) * sorted.length / k)]]);
  let assign = new Array(px.length).fill(0);
  for (let it = 0; it < 12; it++) {
    const sum = cent.map(() => [0, 0, 0, 0]);
    px.forEach((p, i) => {
      let best = 0, bd = Infinity;
      cent.forEach((q, j) => { const dd = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (dd < bd) { bd = dd; best = j; } });
      assign[i] = best; const s = sum[best]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++;
    });
    cent = sum.map((s, j) => s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : cent[j]);
  }
  const counts = cent.map((_, j) => assign.filter(a => a === j).length);
  const hex = q => '#' + q.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  return cent.map((q, j) => ({ hex: hex(q), share: Math.round(counts[j] / px.length * 100) }))
    .filter(x => x.share > 0).sort((a, b) => b.share - a.share);
}


/* ---------- Ölçü defteri ---------- */
const MEAS = [['head', 'Head'], ['neck', 'Neck'], ['chest', 'Chest'], ['waist', 'Waist'], ['hips', 'Hips'], ['arm', 'Arm length'], ['hand', 'Hand'], ['foot', 'Foot length'], ['height', 'Height']];
const HEAD = [['Premature baby', 30, 33], ['Newborn', 33, 36], ['Baby, 3–6 months', 36, 43], ['Baby, 6–12 months', 41, 48], ['Toddler', 46, 51], ['Child', 48, 53], ['Teen', 51, 56], ['Woman', 53, 56], ['Man', 56, 58]];
const CHEST = [['XS', 71, 76, 0], ['S', 81, 86, 86], ['M', 91, 97, 97], ['L', 102, 107, 107], ['XL', 112, 117, 117], ['2XL', 122, 127, 127], ['3XL', 132, 137, 137], ['4XL', 142, 147, 0], ['5XL', 152, 157, 0]];
export function renderMeasure(root, t, shell) {
  const M = metric(), u = M ? 'cm' : 'in', cv = v => M ? v : Math.round(v / 2.54 * 10) / 10;
  const people = () => prefs.get('people', []);
  shell(root, t, `
    <button class="btn btn-primary btn-block" id="msAdd">${icon('plus')}Add a person</button>
    <div class="ms-list" id="msList"></div>
    <h3 class="yl-h">Size charts</h3>
    <div class="seg" id="msTab"><button data-k="head" class="on">Hats</button><button data-k="chest">Sweaters</button><button data-k="foot">Socks</button></div>
    <div class="card" id="msChart" style="margin-top:10px"></div>`);
  const fmt = v => v == null || v === '' ? '' : fmtNum(cv(v));
  const drawList = () => {
    const ps = people();
    $('#msList', root).innerHTML = ps.length ? ps.map(p => `
      <button class="card ms-p" data-id="${esc(p.id)}">
        <b translate="no">${esc(p.name || '—')}</b>
        <span class="ms-chips">${MEAS.filter(([k]) => p[k] != null && p[k] !== '').slice(0, 6).map(([k, l]) => `<span class="chip">${l} <i translate="no">${fmt(p[k])} ${u}</i></span>`).join('')}${p.shoe ? `<span class="chip">Shoe size <i translate="no">${esc(String(p.shoe))}</i></span>` : ''}</span>
      </button>`).join('') : '<p class="muted center" style="margin:14px 0">Save head, chest and foot sizes of the people you knit for. No more guessing when you make a gift.</p>';
    $$('.ms-p', root).forEach(b => b.onclick = () => edit(b.dataset.id));
  };
  const edit = id => {
    const p = people().find(x => x.id === id) || { id: uid() };
    const s = sheet(`<h2>${id ? 'Edit measurements' : 'Add a person'}</h2>
      <label class="field"><span>Name</span><input class="input" id="msName" maxlength="60" value="${esc(p.name || '')}" translate="no"></label>
      <div class="grid2">${MEAS.map(([k, l]) => `<label class="field"><span>${l} (${u})</span><input class="input" data-k="${k}" type="number" inputmode="decimal" min="0" step="any" value="${fmt(p[k])}"></label>`).join('')}
        <label class="field"><span>Shoe size</span><input class="input" id="msShoe" maxlength="10" value="${esc(p.shoe || '')}" translate="no"></label></div>
      <label class="field"><span>Notes</span><textarea class="textarea" id="msNotes" maxlength="1000" translate="no">${esc(p.notes || '')}</textarea></label>
      <div class="acts">${id ? `<button class="btn btn-danger" data-del>${icon('trash')}Delete</button>` : ''}<button class="btn btn-primary" data-ok>Save</button></div>`, { label: 'Measurements' });
    $('[data-ok]', s.el).onclick = () => {
      p.name = $('#msName', s.el).value.trim().slice(0, 60) || td('Someone');
      for (const el of $$('[data-k]', s.el)) { const v = parseFloat(el.value.replace(',', '.')); p[el.dataset.k] = Number.isFinite(v) && v > 0 ? Math.round((M ? v : v * 2.54) * 10) / 10 : null; }
      p.shoe = $('#msShoe', s.el).value.trim().slice(0, 10); p.notes = $('#msNotes', s.el).value.slice(0, 1000);
      const list = people().filter(x => x.id !== p.id); list.push(p); list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      prefs.set('people', list.slice(0, 100)); s.close(); toast('Saved'); drawList();
    };
    $('[data-del]', s.el)?.addEventListener('click', () => { prefs.set('people', people().filter(x => x.id !== p.id)); s.close(); drawList(); });
  };
  const charts = {
    head: () => `<table class="ms-t"><tr><th></th><th>Head (${u})</th></tr>${HEAD.map(([l, a, b]) => `<tr><td>${l}</td><td translate="no">${fmtNum(cv(a))}–${fmtNum(cv(b))}</td></tr>`).join('')}</table>
      <p class="tiny">Make hats 2.5–5 cm (1–2 in) smaller than the head so they fit snugly.</p>`,
    chest: () => `<table class="ms-t"><tr><th>Size</th><th>Women (${u})</th><th>Men (${u})</th></tr>${CHEST.map(([l, a, b, m]) => `<tr><td translate="no">${l}</td><td translate="no">${fmtNum(cv(a))}–${fmtNum(cv(b))}</td><td translate="no">${m ? `${fmtNum(cv(m - 5))}–${fmtNum(cv(m))}` : '—'}</td></tr>`).join('')}</table>
      <p class="tiny">Body chest measurements. Add ease: about 5–10 cm (2–4 in) for a classic fit, more for oversized.</p>`,
    foot: () => `<table class="ms-t"><tr><th>Shoe size (EU)</th><th>Foot length (${u})</th></tr>${[20, 22, 24, 26, 28, 30, 32, 34, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46].map(e => `<tr><td translate="no">${e}</td><td translate="no">${fmtNum(cv(Math.round((e / 1.5 - 1.5) * 10) / 10))}</td></tr>`).join('')}</table>
      <p class="tiny">Knit socks about 10% shorter around than the foot so they stay up.</p>`
  };
  const drawChart_ = k => { $('#msChart', root).innerHTML = charts[k](); };
  $('#msTab', root).onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; $$('#msTab button', root).forEach(x => x.classList.toggle('on', x === b)); drawChart_(b.dataset.k); };
  $('#msAdd', root).onclick = () => edit(null);
  drawList(); drawChart_('head');
}
