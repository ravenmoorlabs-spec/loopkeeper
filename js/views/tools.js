// EKRAN: Araçlar — hesaplayıcılar ve başvuru tabloları.
import { icon } from '../icons.js';
import { esc, $, $$ } from '../ui.js';
import { prefs } from '../db.js';
import { isPro } from '../pro.js';
import { stitchesFor, convertCount, spread, substitute, NEEDLES, HOOKS, TERMS, CONVERT, convert } from '../calc.js';

const TOOLS = [
  { id: 'gauge', title: 'Gauge calculator', text: 'How many stitches and rows for your size', ic: 'grid', pro: true, tone: 'coral' },
  { id: 'spread', title: 'Increase & decrease evenly', text: 'Exact instructions to spread changes across a row', ic: 'sort', pro: true, tone: 'sky' },
  { id: 'substitute', title: 'Yarn substitution', text: 'How many skeins of your yarn to buy', ic: 'yarn', pro: true, tone: 'sage' },
  { id: 'sizes', title: 'Needle & hook sizes', text: 'Metric, US and UK sizes side by side', ic: 'needles', tone: 'sun' },
  { id: 'convert', title: 'Unit converter', text: 'Centimetres, inches, yards, grams and ounces', ic: 'arrow', tone: 'plum' },
  { id: 'terms', title: 'US ↔ UK crochet terms', text: 'Never mix up a double and a treble again', ic: 'hook', tone: 'slate' }
];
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
    <header class="page-head"><div class="grow"><h1>Tools</h1><p class="sub">Calculators and quick references</p></div></header>
    <div class="tgrid">${TOOLS.map(t => `
      <a class="tcard t-${t.tone}" href="#/tools/${t.id}">
        <span class="tcard-ic">${icon(t.ic)}</span>
        ${t.pro && !isPro() ? `<span class="lock">${icon('star')}Pro</span>` : ''}
        <b>${t.title}</b><span class="tiny">${t.text}</span>
      </a>`).join('')}
    </div>
  </div>`;
}

function shell(root, t, body) {
  root.innerHTML = `
  <div class="page tool">
    <header class="page-head">
      <a class="icon-btn" href="#/tools" aria-label="Back to tools">${icon('back')}</a>
      <h1 class="h-sm grow">${t.title}</h1>
    </header>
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
        <label class="field"><span>Safety margin</span><select class="input select" id="mg"><option value="0">None</option><option value="5">5%</option><option value="10" selected>10%</option><option value="15">15%</option></select></label>
        ${result('r')}
        <p class="tiny">Swap yarns of the same weight and check your gauge with a swatch. Buy from one dye lot if you can.</p>
      </div>`);
    const calc = () => {
      const r = substitute(num($('#ns', root)), num($('#nl', root)), num($('#yl', root)), +$('#mg', root).value);
      $('#r', root).innerHTML = r ? `<div class="big-res"><div><b>${r.buy}</b><span>skeins to buy</span></div><div><b>${Math.round(r.total).toLocaleString('en-US')}</b><span>${L} needed in total</span></div></div>
        <p class="tiny">${r.exact.toFixed(1)} skeins exactly, rounded up with your margin.</p>` : '<p class="tiny">Fill in all three lengths.</p>';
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
        ? `<thead><tr><th>Metric</th><th>US</th><th>UK</th></tr></thead><tbody>${NEEDLES.map(([a, b, c]) => `<tr><td><b>${a} mm</b></td><td>${b || '—'}</td><td>${c || '—'}</td></tr>`).join('')}</tbody>`
        : `<thead><tr><th>Metric</th><th>US</th></tr></thead><tbody>${HOOKS.map(([a, b]) => `<tr><td><b>${a} mm</b></td><td>${b}</td></tr>`).join('')}</tbody>`;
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
        return `<div><b>${r == null ? '—' : (Math.round(r * 100) / 100).toLocaleString('en-US')}</b><span>${u}</span></div>`;
      }).join('');
    });
    page(root).addEventListener('input', calc); page(root).addEventListener('change', calc); calc();
  }

  if (t.id === 'terms') {
    shell(root, t, `
      <p class="tiny">The same stitch can have different names. Check which terms your pattern uses — it’s usually stated near the top.</p>
      <div class="card table-card" style="margin-top:12px"><table class="tbl"><thead><tr><th>US</th><th>UK</th></tr></thead><tbody>
        ${TERMS.map(([a, an, b, bn]) => `<tr><td><b>${a}</b><br><span class="tiny">${an}</span></td><td><b>${b}</b><br><span class="tiny">${bn}</span></td></tr>`).join('')}
      </tbody></table></div>`);
  }
}
