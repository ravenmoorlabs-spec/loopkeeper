// Kalıbı kendi ölçüne yeniden yazma: kalıptaki ilmek ve sıra sayılarını senin örgü sıklığına göre değiştirir.
// Ölçüler (cm/inç), sıra etiketleri (Row 12:), k2tog gibi kısaltmalar ve küçük sayılar (artırma/eksiltme adetleri) değişmez.

const N = String.raw`\d{1,4}`;
// 88 ya da 88 (96, 104, 112) — beden seçenekleri de birlikte
const GROUP = String.raw`${N}(?:\s*\(\s*${N}(?:\s*[,/;]\s*${N})*\s*\))?`;
const ST_WORD = String.raw`(?:sts|st|stitches|stitch|ilmek|ilmik|ilmeği|ilmekle|ilmekten)`;
const ROW_WORD = String.raw`(?:rows|rnds|rounds|row|rnd|round|sıra|tur)`;
const ST_VERB = String.raw`(?:CO|cast\s+on|caston|pick\s+up(?:\s+and\s+knit)?|PU|PUK|ch|chain|foundation\s+ch|başla|ilmek\s+başla)`;

const RE = new RegExp(
  String.raw`(?<![\p{L}\d])(${GROUP})(\s*)(${ST_WORD})(?![\p{L}])` +        // 1..3: "88 sts"
  String.raw`|(?<![\p{L}])(${ST_VERB})(\s+)(${GROUP})(?![\d\p{L}])` +       // 4..6: "CO 88"
  String.raw`|(?<![\p{L}\d])(${GROUP})(\s*)(${ROW_WORD})(?![\p{L}])`,       // 7..9: "20 rows"
  'giu');

function roundSts(v, opt, orig) {
  const m = Math.max(1, opt.mult | 0 || 1), plus = opt.plus | 0;
  if (opt.mode === 'mult') return Math.max(m + plus, Math.round((v - plus) / m) * m + plus);
  return roundRows(v, orig);   // en yakın sayı, kalıptaki gibi tek/çift
}
// Sıralar: tek/çift korunur ki parça aynı yüzde bitsin
function roundRows(v, orig) {
  let r = Math.max(1, Math.round(v));
  if (r % 2 !== orig % 2) r += (v >= r ? 1 : -1);
  return Math.max(1, r);
}

/**
 * @param text kalıp
 * @param sRatio senin ilmek sıklığın / kalıbınki
 * @param rRatio senin sıra sıklığın / kalıbınki
 * @param opt { mode: 'parity'|'mult', mult, plus }
 * @returns { text, parts: [{t, old?}] , changes }
 */
export function resizePattern(text, sRatio, rRatio, opt = {}) {
  const parts = []; let out = '', last = 0, changes = 0;
  const push = (t, old) => { out += t; if (old != null && String(old) !== String(t)) { parts.push({ t, old }); changes++; } else parts.push({ t }); };
  const scaleGroup = (g, kind) => g.replace(/\d+/g, d => {
    const n = +d;
    if (kind === 's' ? n < 6 : n < 4) return d;      // küçük sayılar: tarif (k2, 1 st dec, 2 rows) — dokunma
    return String(kind === 's' ? roundSts(n * sRatio, opt, n) : roundRows(n * rRatio, n));
  });
  const emitGroup = (g, kind) => {
    // grup içindeki her sayıyı ayrı işaretle
    let i = 0;
    g.replace(/\d+/g, (d, at) => {
      if (at > i) push(g.slice(i, at));
      const nd = scaleGroup(d, kind); push(nd, d); i = at + d.length; return d;
    });
    if (i < g.length) push(g.slice(i));
  };
  text.replace(RE, (all, g1, sp1, w1, v4, sp4, g4, g7, sp7, w7, at) => {
    if (at > last) push(text.slice(last, at));
    if (g1 != null) { emitGroup(g1, 's'); push(sp1 + w1); }
    else if (v4 != null) { push(v4 + sp4); emitGroup(g4, 's'); }
    else { emitGroup(g7, 'r'); push(sp7 + w7); }
    last = at + all.length; return all;
  });
  if (last < text.length) push(text.slice(last));
  return { text: out, parts, changes };
}
