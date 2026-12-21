// Fotoğraf zaman tüneli: projenin fotoğraflarından ilerleme videosu (MediaRecorder) ya da kolaj yapar.
import { getPhoto } from './db.js';
import { td, fmtNum, locale } from './i18n.js';

const W = 1080, H = 1920, FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const PER = 1500, FADE = 450, END = 2200;

async function load(p) {
  const out = [];
  for (const id of p.photoIds || []) {
    const ph = await getPhoto(id); if (!ph?.blob) continue;
    try { out.push({ bmp: await createImageBitmap(ph.blob), at: ph.createdAt || 0 }); } catch (e) {}
  }
  return out.sort((a, b) => a.at - b.at);
}
const dateLabel = t => t ? new Date(t).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' }) : '';

function cover(ctx, bmp, x, y, w, h, zoom = 1) {
  const s = Math.max(w / bmp.width, h / bmp.height) * zoom;
  const dw = bmp.width * s, dh = bmp.height * s;
  ctx.drawImage(bmp, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}
function footer(ctx, p) {
  const g = ctx.createLinearGradient(0, H - 520, 0, H);
  g.addColorStop(0, 'rgba(20,10,8,0)'); g.addColorStop(1, 'rgba(20,10,8,.82)');
  ctx.fillStyle = g; ctx.fillRect(0, H - 520, W, 520);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.font = `800 76px ${FONT}`; ctx.fillText(fit(ctx, p.name || '', W - 140), 70, H - 210);
}
function fit(ctx, s, max) { while (ctx.measureText(s).width > max && s.length > 3) s = s.slice(0, -2); return s; }

// t (ms) anındaki kareyi çizer
function frame(ctx, p, shots, t, rows) {
  const n = shots.length, total = n * PER;
  ctx.fillStyle = '#1d1210'; ctx.fillRect(0, 0, W, H);
  if (t < total) {
    const i = Math.min(n - 1, Math.floor(t / PER)), local = t - i * PER;
    cover(ctx, shots[i].bmp, 0, 0, W, H, 1.04 + .06 * (local / PER));
    if (local > PER - FADE && i < n - 1) {
      ctx.globalAlpha = (local - (PER - FADE)) / FADE;
      cover(ctx, shots[i + 1].bmp, 0, 0, W, H, 1.04);
      ctx.globalAlpha = 1;
    }
    footer(ctx, p);
    ctx.font = `600 44px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.fillText(dateLabel(shots[i].at), 70, H - 140);
    // ilerleme çubuğu
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(70, H - 90, W - 140, 8);
    ctx.fillStyle = '#ff7a59'; ctx.fillRect(70, H - 90, (W - 140) * Math.min(1, t / total), 8);
  } else {
    const last = shots[n - 1];
    cover(ctx, last.bmp, 0, 0, W, H, 1.1);
    ctx.fillStyle = 'rgba(20,10,8,.62)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.font = `800 84px ${FONT}`; ctx.fillText(fit(ctx, p.name || '', W - 120), W / 2, H / 2 - 60);
    ctx.font = `600 50px ${FONT}`; ctx.fillStyle = '#ffd2c4';
    if (rows) ctx.fillText(td(`${fmtNum(rows)} rows`), W / 2, H / 2 + 30);
    ctx.font = `700 40px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.fillText(td('Made with Loopkeeper'), W / 2, H - 160);
  }
}

export const canRecord = () => typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;
function pickType() {
  for (const t of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'])
    if (MediaRecorder.isTypeSupported?.(t)) return t;
  return '';
}

/** Önizleme: verilen tuvalde döngüyle oynatır; durdurma fonksiyonu döner. */
export async function preview(canvas, p) {
  const shots = await load(p); if (!shots.length) return () => {};
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d'); let raf, t0 = performance.now(), stop = false;
  const total = shots.length * PER + END;
  const loop = now => { if (stop) return; frame(ctx, p, shots, Math.max(0, now - t0) % total, p.counter?.rows); raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);
  return () => { stop = true; cancelAnimationFrame(raf); };
}

/** Videoyu gerçek zamanlı kaydeder. */
export async function makeVideo(p, onProgress) {
  const shots = await load(p); if (shots.length < 2) throw new Error('photos');
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const type = pickType();
  const stream = c.captureStream(30);
  const rec = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 6e6 } : {});
  const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const done = new Promise(r => rec.onstop = r);
  const total = shots.length * PER + END;
  frame(ctx, p, shots, 0, p.counter?.rows);
  rec.start(250);
  await new Promise(res => {
    const t0 = performance.now();
    const tick = () => {
      const t = performance.now() - t0;
      frame(ctx, p, shots, Math.min(t, total - 1), p.counter?.rows); onProgress?.(Math.min(1, t / total));
      if (t >= total) return res();
      setTimeout(tick, 1000 / 30);
    };
    tick();
  });
  rec.stop(); await done;
  stream.getTracks().forEach(tr => tr.stop());
  const mime = (rec.mimeType || type || 'video/webm').split(';')[0];
  return { blob: new Blob(chunks, { type: mime }), ext: mime.includes('mp4') ? 'mp4' : 'webm' };
}

/** Kolaj: en fazla 9 fotoğraf, 1080×1350. */
export async function makeCollage(p) {
  let shots = await load(p); if (!shots.length) throw new Error('photos');
  if (shots.length > 9) { const step = (shots.length - 1) / 8; shots = Array.from({ length: 9 }, (_, i) => shots[Math.round(i * step)]); }
  const CW = 1080, CH = 1350, c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fbf6f1'; ctx.fillRect(0, 0, CW, CH);
  const n = shots.length, cols = n <= 1 ? 1 : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols);
  const top = 190, gap = 14, pad = 40, gw = (CW - pad * 2 - gap * (cols - 1)) / cols, gh = (CH - top - 110 - gap * (rows - 1)) / rows;
  ctx.fillStyle = '#2a1b18'; ctx.font = `800 64px ${FONT}`; ctx.textBaseline = 'alphabetic';
  ctx.fillText(fit(ctx, p.name || '', CW - pad * 2), pad, 110);
  ctx.font = `600 34px ${FONT}`; ctx.fillStyle = '#8a6f66';
  ctx.fillText(`${dateLabel(shots[0].at)} → ${dateLabel(shots[n - 1].at)}`, pad, 160);
  shots.forEach((s, i) => {
    const x = pad + (i % cols) * (gw + gap), y = top + Math.floor(i / cols) * (gh + gap);
    ctx.save(); ctx.beginPath(); ctx.roundRect?.(x, y, gw, gh, 18) ?? ctx.rect(x, y, gw, gh); ctx.clip();
    cover(ctx, s.bmp, x, y, gw, gh); ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.arc(x + 40, y + 40, 24, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `700 26px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(i + 1, x + 40, y + 49); ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#ff7a59'; ctx.font = `700 34px ${FONT}`; ctx.fillText(td('Made with Loopkeeper'), pad, CH - 45);
  return new Promise(r => c.toBlob(r, 'image/jpeg', .9));
}
