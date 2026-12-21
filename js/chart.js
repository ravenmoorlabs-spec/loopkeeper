// Fotoğraftan şema: resmi ilmek ızgarasına küçültür, renkleri k-means ile azaltır, sayıları ve simgeleri olan bir şema çizer.

// İlmeğin en/boy oranı (yükseklik / genişlik). Örgü ilmeği geniş ve basıktır.
export const CELL = { k: 0.75, c: 0.9, x: 1 };
const SYMBOLS = ['●', '▲', '■', '◆', '★', '✚', '○', '△', '□', '◇', '☆', '✕', '♥', '♦', '▼', '◐'];

export async function loadImage(file) {
  const bmp = await createImageBitmap(file);
  return bmp;
}

/** Resmi W ilmek genişliğinde ızgaraya çevirir. */
export function makeChart(img, W, colors, craft = 'k') {
  const ratio = CELL[craft] || 1;
  const H = Math.max(4, Math.min(400, Math.round(W * (img.height / img.width) / ratio)));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, W, H);
  const d = ctx.getImageData(0, 0, W, H).data;
  const px = new Float32Array(W * H * 3);
  for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { px[j] = d[i]; px[j + 1] = d[i + 1]; px[j + 2] = d[i + 2]; }
  const { centers, labels } = kmeans(px, W * H, colors);
  // renkleri kullanım sayısına göre sırala
  const count = new Array(centers.length).fill(0);
  for (const l of labels) count[l]++;
  const order = centers.map((_, i) => i).filter(i => count[i] > 0).sort((a, b) => count[b] - count[a]);
  const remap = new Map(order.map((o, i) => [o, i]));
  const cells = new Uint8Array(labels.length);
  for (let i = 0; i < labels.length; i++) cells[i] = remap.get(labels[i]);
  const palette = order.map((o, i) => ({ rgb: centers[o].map(v => Math.round(v)), count: count[o], sym: SYMBOLS[i % SYMBOLS.length] }));
  return { W, H, cells, palette, ratio };
}

function kmeans(px, n, k) {
  k = Math.max(2, Math.min(16, k));
  // k-means++ başlangıcı (örneklemle hızlı)
  const step = Math.max(1, Math.floor(n / 4000));
  const sample = []; for (let i = 0; i < n; i += step) sample.push(i);
  const centers = [];
  const first = sample[Math.floor(sample.length / 2)];
  centers.push([px[first * 3], px[first * 3 + 1], px[first * 3 + 2]]);
  const dist = new Float32Array(sample.length).fill(Infinity);
  while (centers.length < k) {
    const c = centers[centers.length - 1]; let sum = 0;
    for (let s = 0; s < sample.length; s++) {
      const i = sample[s] * 3, dd = (px[i] - c[0]) ** 2 + (px[i + 1] - c[1]) ** 2 + (px[i + 2] - c[2]) ** 2;
      if (dd < dist[s]) dist[s] = dd; sum += dist[s];
    }
    if (!sum) break;
    let r = Math.random() * sum, pick = 0;
    for (let s = 0; s < sample.length; s++) { r -= dist[s]; if (r <= 0) { pick = s; break; } }
    const i = sample[pick] * 3; centers.push([px[i], px[i + 1], px[i + 2]]);
  }
  const labels = new Uint8Array(n);
  for (let it = 0; it < 10; it++) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    let moved = 0;
    for (let p = 0; p < n; p++) {
      const i = p * 3; let best = 0, bd = Infinity;
      for (let c = 0; c < centers.length; c++) {
        const C = centers[c], dd = (px[i] - C[0]) ** 2 + (px[i + 1] - C[1]) ** 2 + (px[i + 2] - C[2]) ** 2;
        if (dd < bd) { bd = dd; best = c; }
      }
      if (labels[p] !== best) moved++;
      labels[p] = best; const S = sums[best]; S[0] += px[i]; S[1] += px[i + 1]; S[2] += px[i + 2]; S[3]++;
    }
    sums.forEach((S, c) => { if (S[3]) centers[c] = [S[0] / S[3], S[1] / S[3], S[2] / S[3]]; });
    if (it > 2 && moved < n / 500) break;
  }
  return { centers, labels };
}

const hex = ([r, g, b]) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
const ink = ([r, g, b]) => (r * 299 + g * 587 + b * 114) / 1000 > 140 ? 'rgba(0,0,0,.7)' : 'rgba(255,255,255,.85)';

/** Şemayı bir tuvale çizer. cw: ilmek genişliği (px). numbers: kenar numaraları. */
export function drawChart(canvas, ch, cw, { numbers = true, symbols = true, legend = null } = {}) {
  const chh = cw * ch.ratio, pad = numbers ? Math.max(18, cw * 1.6) : 0;
  const gw = ch.W * cw, gh = ch.H * chh;
  const lh = legend ? Math.ceil(ch.palette.length / legend.cols) * legend.row + legend.top : 0;
  canvas.width = Math.ceil(gw + pad * 2); canvas.height = Math.ceil(gh + pad * 2 + lh);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < ch.H; y++) for (let x = 0; x < ch.W; x++) {
    const p = ch.palette[ch.cells[y * ch.W + x]];
    ctx.fillStyle = hex(p.rgb); ctx.fillRect(pad + x * cw, pad + y * chh, cw + .5, chh + .5);
  }
  if (symbols && cw >= 11) {
    ctx.font = `${Math.round(Math.min(cw, chh) * .62)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let y = 0; y < ch.H; y++) for (let x = 0; x < ch.W; x++) {
      const p = ch.palette[ch.cells[y * ch.W + x]];
      ctx.fillStyle = ink(p.rgb); ctx.fillText(p.sym, pad + x * cw + cw / 2, pad + y * chh + chh / 2 + 1);
    }
  }
  if (cw >= 4) {
    for (let x = 0; x <= ch.W; x++) {
      const major = (ch.W - x) % 10 === 0;
      ctx.strokeStyle = major ? 'rgba(0,0,0,.55)' : 'rgba(0,0,0,.18)'; ctx.lineWidth = major ? 1.2 : .6;
      ctx.beginPath(); ctx.moveTo(pad + x * cw, pad); ctx.lineTo(pad + x * cw, pad + gh); ctx.stroke();
    }
    for (let y = 0; y <= ch.H; y++) {
      const major = (ch.H - y) % 10 === 0;
      ctx.strokeStyle = major ? 'rgba(0,0,0,.55)' : 'rgba(0,0,0,.18)'; ctx.lineWidth = major ? 1.2 : .6;
      ctx.beginPath(); ctx.moveTo(pad, pad + y * chh); ctx.lineTo(pad + gw, pad + y * chh); ctx.stroke();
    }
  }
  if (numbers) {
    // Örgü şemaları sağ alttan okunur: 1. sıra en altta, ilmekler sağdan sola
    ctx.fillStyle = '#555'; ctx.font = `${Math.round(Math.min(pad * .5, 14))}px sans-serif`; ctx.textBaseline = 'middle';
    for (let r = 1; r <= ch.H; r++) if (r === 1 || r % 10 === 0) {
      const y = pad + (ch.H - r) * chh + chh / 2;
      ctx.textAlign = 'left'; ctx.fillText(r, pad + gw + 4, y);
    }
    ctx.textAlign = 'center';
    for (let s = 1; s <= ch.W; s++) if (s === 1 || s % 10 === 0) ctx.fillText(s, pad + (ch.W - s) * cw + cw / 2, pad + gh + pad / 2);
  }
  if (legend) {
    const top = pad * 2 + gh + legend.top / 2, colW = (canvas.width - pad * 2) / legend.cols;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = `600 ${legend.font}px sans-serif`;
    ch.palette.forEach((p, i) => {
      const x = pad + (i % legend.cols) * colW, y = top + Math.floor(i / legend.cols) * legend.row;
      const s = legend.row * .7;
      ctx.fillStyle = hex(p.rgb); ctx.fillRect(x, y - s / 2, s, s);
      ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.strokeRect(x, y - s / 2, s, s);
      ctx.fillStyle = ink(p.rgb); ctx.textAlign = 'center'; ctx.fillText(p.sym, x + s / 2, y + 1);
      ctx.fillStyle = '#333'; ctx.textAlign = 'left'; ctx.fillText(legend.label(p), x + s + 10, y);
    });
  }
}

export { hex };
