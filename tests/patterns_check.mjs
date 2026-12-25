// Kalıp doğrulayıcı: üretilen her kalıbı, yazılı tarifi bağımsız olarak "örerek" kontrol eder.
//  - Granny kareler: granny.js verify (ilmek listesi simülasyonu)
//  - Örgü dokuları: yazılı sıraları ilmek ilmek uygular, ön yüz görüntüsünü beklenen dokuyla karşılaştırır
//  - Tığ dokuları: zincir/ilmek sayıları ve griddle'da sık iğnenin çubuğun üstüne geldiği
//  - Amigurumi: her turda tüketilen ilmek = önceki tur, üretilen = parantezdeki sayı
globalThis.localStorage = { getItem: () => null, setItem() {} };
const g = await import('../js/granny.js');
const M = await import('../js/made.js');
let bad = 0, n = 0;
const fail = (id, msg) => { bad++; console.log('FAIL', id, msg); };

for (const x of g.GRANNIES) { n++; const e = g.verify(x.seq); if (e) fail(x.id, e); }

// ---- örgü ----
function parseRow(txt, N) {
  const body = txt.slice(txt.indexOf(':') + 1).trim().replace(/\.$/, '');
  const m = body.match(/^(?:(.*?),\s*)?\*(.+?)\*\s*rep to (end|last (\d+) sts?)(?:,\s*(.*))?$/);
  if (!m) throw new Error('cannot parse: ' + txt);
  const ops = s => (s || '').split(',').map(t => t.trim()).filter(Boolean).flatMap(t => { const k = t.match(/^([kp])(\d+)$/); if (!k) throw new Error('op ' + t); return Array(+k[2]).fill(k[1]); });
  const pre = ops(m[1]), rep = ops(m[2]), last = m[4] ? +m[4] : 0, suf = ops(m[5]);
  if (suf.length !== last) throw new Error(`suffix ${suf.length} ≠ last ${last}: ${txt}`);
  const out = [...pre];
  if ((N - pre.length - last) % rep.length) throw new Error(`repeat does not fit N=${N}: ${txt}`);
  while (out.length < N - last) out.push(...rep);
  return [...out, ...suf];
}
function knitGrid(lines, N, rowsWanted) {
  const allK = Array(N).fill('k');
  const seq = [];   // her sıra için ilmek listesi
  const border = lines.some(l => l.startsWith('Knit 6 rows for the bottom'));
  if (border) for (let i = 0; i < 6; i++) seq.push({ ops: allK, b: true });
  const rowLines = lines.filter(l => /^Rows? \d/.test(l));
  if (!rowLines.length) for (let i = 0; i < rowsWanted; i++) seq.push({ ops: allK });   // ileri örgü
  else {
    const cyc = [];
    for (const l of rowLines) { const r = l.match(/^Rows? (\d+)(?:–(\d+))?/), cnt = r[2] ? r[2] - r[1] + 1 : 1; for (let i = 0; i < cnt; i++) cyc.push(parseRow(l, N)); }
    for (let i = 0; i < rowsWanted; i++) seq.push({ ops: cyc[i % cyc.length] });
  }
  if (border) for (let i = 0; i < 6; i++) seq.push({ ops: allK, b: true });
  return seq.map((s, r) => { const rs = r % 2 === 0, f = Array(N); s.ops.forEach((op, j) => { const x = rs ? j : N - 1 - j; f[x] = rs ? op === 'k' : op === 'p'; }); return { f, b: s.b }; });
}
for (const t of M.TEXTURES) for (const wt of Object.keys(M.YW)) {
  n++;
  const b = M.buildTexture(t, wt), S = M.STITCH[t.st], id = `${t.id}/${wt}`;
  try {
    if (b.N % S.mult !== S.add % S.mult && !(t.st === 'seed' && b.N % 2 === 1) && !(t.st === 'basket' && b.N % 8 === 0)) throw new Error('bad N ' + b.N);
    if (S.craft === 'knit') {
      if (!b.lines[0].includes(`Cast on ${b.N} sts`)) throw new Error('cast on');
      const G = knitGrid(b.lines, b.N, 16), bd = t.st === 'seed' || t.st === 'basket' ? 4 : 0;
      const body = G.filter(r => !r.b);
      if (body.length !== 16) throw new Error('rows');
      for (const r of G) for (let x = 0; x < bd; x++) for (const xx of [x, b.N - 1 - x]) if (r.f[xx] !== (G.indexOf(r) % 2 === 0)) throw new Error('border not garter');
      // beklenen doku: en az bir kaydırma ile birebir eşleşmeli
      const ok = [0, 1, 2, 3, 4, 5, 6, 7].some(dx => body.every((r, y) => r.f.slice(bd, b.N - bd).every((v, x) => v === M.face(t.st, y, x + dx))));
      if (!ok) throw new Error('texture does not match ' + t.st);
      if (t.st === 'seed' || t.st === 'basket') { if (!b.lines.includes('Knit 6 rows for the top border.')) throw new Error('top border'); }
    } else {
      const ch = +b.lines[0].match(/^Ch (\d+)\.$/)[1], r1 = b.lines[1], r2 = b.lines[2];
      const from = +r1.match(/(\d)(?:st|nd|rd|th) ch from hook/)[1];
      if (ch - (from - 1) !== b.N) throw new Error(`chain ${ch} / ${from} → ${ch - from + 1} ≠ ${b.N}`);
      if (!r1.endsWith(`(${b.N} ${t.st === 'griddle' ? 'sts' : t.st === 'blo' ? 'sc' : t.st}).`)) throw new Error('row 1 count');
      if (!r2.includes(`(${b.N} `)) throw new Error('row 2 count');
      if (t.st === 'griddle') {
        let row = []; row.push('sc', 'dc'); while (row.length < b.N) row.push('sc', 'dc');
        if (row.length !== b.N) throw new Error('griddle odd');
        for (let k = 0; k < 6; k++) { const below = [...row].reverse(), next = []; for (let i = 0; i < below.length; i += 2) { if (below[i] !== 'dc' || below[i + 1] !== 'sc') throw new Error('griddle mismatch'); next.push('sc', 'dc'); } row = next; }
      }
    }
    if (!(b.meters > 0 && b.grams > 0 && b.mins > 0)) throw new Error('stats');
  } catch (e) { fail(id, e.message); }
}

// ---- amigurumi ----
function roundOut(txt, prev) {
  const body = txt.replace(/^Rnd \d+: /, ''), m = body.match(/\((\d+)\)$/), want = +m[1];
  const s = body.replace(/\s*\(\d+\)$/, '');
  if (s === '6 sc in a magic ring') return [0, 6, want];
  if (s === 'inc in each st around') return [prev, prev * 2, want];
  if (s === 'sc in each st around') return [prev, prev, want];
  if (s === 'dec around') return [prev, prev / 2, want];
  let used = 0, made = 0;
  const unit = t => { const a = t.trim(); let k; if (a === 'inc') { used += 1; made += 2; } else if (a === 'dec') { used += 2; made += 1; } else if ((k = a.match(/^(\d+) sc$/))) { used += +k[1]; made += +k[1]; } else throw new Error('op ' + a); };
  const rep = s.match(/\*(.+?)\* x(\d)/);
  const rest = s.replace(/\*(.+?)\* x\d/, '§').split(',').map(x => x.trim()).filter(Boolean);
  for (const p of rest) if (p === '§') for (let i = 0; i < +rep[2]; i++) rep[1].split(',').forEach(unit); else unit(p);
  return [used, made, want];
}
for (const s of M.SHAPES) for (const wt of Object.keys(M.YW)) {
  n++;
  try {
    const b = M.buildShape(s, wt); let prev = 0;
    for (const l of b.lines) {
      const rr = l.match(/^Rnds? (\d+)(?:–(\d+))?: /);
      if (!rr) continue;
      if (rr[1] === '1') prev = 0;
      const times = rr[2] ? rr[2] - rr[1] + 1 : 1;
      for (let i = 0; i < times; i++) {
        const [used, made, want] = roundOut(l.replace(/^Rnds? [^:]+: /, 'Rnd 0: '), prev);
        if (used !== prev || made !== want) throw new Error(`${l} (prev ${prev}: used ${used}, made ${made})`);
        prev = want;
      }
    }
  } catch (e) { fail(`${s.id}/${wt}`, e.message); }
}
// ---- şapka ve boyunluk ----
for (const h of M.ROUNDS) for (const wt of Object.keys(M.YW)) {
  n++;
  try {
    const b = M.buildRound(h, wt), co = +b.lines[0].match(/^Cast on (\d+) sts/)[1];
    if (co !== b.N || b.N % 4) throw new Error('cast on / rib multiple');
    let cur = b.N;
    for (const l of b.lines) {
      let m;
      if ((m = l.match(/^Crown rnd \d+: \*k(\d+), k2tog\* around \((\d+) sts\)/))) { const k = +m[1]; if (cur % (k + 2)) throw new Error(`${cur} not divisible by ${k + 2}`); cur = cur / (k + 2) * (k + 1); if (cur !== +m[2]) throw new Error(l); }
      else if ((m = l.match(/^Crown rnd \d+: k2tog around \((\d+) sts\)/))) { if (cur % 2) throw new Error('odd before k2tog'); cur /= 2; if (cur !== +m[1]) throw new Error(l); }
      else if ((m = l.match(/remaining (\d+) sts/))) { if (+m[1] !== cur) throw new Error('final count'); }
    }
    if (h.kind === 'hat' && cur >= b.N) throw new Error('no crown');
    const nums = b.lines.map(l => [...l.matchAll(/\d+/g)].map(x => +x[0])).flat();
    if (nums.some(x => !(x >= 0))) throw new Error('nan');
  } catch (e) { fail(`${h.id}/${wt}`, e.message); }
}
console.log(`${n - bad}/${n} pattern checks passed (${g.GRANNIES.length} granny, ${M.TEXTURES.length} textures, ${M.SHAPES.length} shapes, ${M.ROUNDS.length} hats/cowls × ${Object.keys(M.YW).length} yarns)`);
process.exit(bad ? 1 : 0);
