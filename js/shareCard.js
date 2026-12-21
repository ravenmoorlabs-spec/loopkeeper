// PAYLAŞILABİLİR PROJE KARTI: proje fotoğrafı + emek istatistikleri, Instagram/WhatsApp'a paylaşmak için 1080×1350 görsel.
import { td, fmtNum } from './i18n.js';
import { photoUrl } from './db.js';
import { fmtDuration, toast } from './ui.js';
import { totalTime } from './model.js';

const W = 1080, H = 1350;
const FONT = 'Inter, system-ui, "Noto Sans", sans-serif';

const loadImg = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
// Görseli kutuya kırparak sığdır (object-fit: cover)
function cover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height), sw = w / s, sh = h / s;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}
// Uzun proje adını en fazla iki satıra böl
function wrap(ctx, text, maxW, maxLines) {
  const words = String(text).split(/\s+/), lines = []; let line = '';
  const chars = !/\s/.test(text) && ctx.measureText(text).width > maxW;   // boşluksuz diller (ja/zh)
  for (const w of chars ? [...text] : words) {
    const t = line ? (chars ? line + w : line + ' ' + w) : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].replace(/.{1,2}$/, '') + '…'; }
  return lines;
}
const days = p => {
  if (!p.startDate) return 0;
  const end = p.finishDate ? new Date(p.finishDate) : new Date();
  return Math.max(1, Math.round((end - new Date(p.startDate)) / 864e5) + 1);
};

export async function makeCard(p) {
  await document.fonts?.ready;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  // Arka plan: sıcak krem → gül
  const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#fbf3ee'); g.addColorStop(1, '#f3dcd6');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = .5; ctx.fillStyle = '#f7c9bd'; ctx.beginPath(); ctx.arc(W - 90, 120, 260, 0, 7); ctx.fill();
  ctx.fillStyle = '#e6d6f5'; ctx.beginPath(); ctx.arc(60, H - 120, 240, 0, 7); ctx.fill(); ctx.globalAlpha = 1;

  // Fotoğraf (yoksa uygulama simgesi)
  const PX = 60, PY = 60, PW = W - 120, PH = 760;
  const url = p.coverId ? await photoUrl(p.coverId, 'full') || await photoUrl(p.coverId, 'thumb') : null;
  const img = url ? await loadImg(url) : null;
  ctx.save(); ctx.shadowColor = 'rgba(80,40,30,.22)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14;
  rr(ctx, PX, PY, PW, PH, 44); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
  ctx.save(); rr(ctx, PX, PY, PW, PH, 44); ctx.clip();
  if (img) cover(ctx, img, PX, PY, PW, PH);
  else {
    const bg = ctx.createLinearGradient(0, PY, 0, PY + PH); bg.addColorStop(0, '#f08a74'); bg.addColorStop(1, '#d9604c');
    ctx.fillStyle = bg; ctx.fillRect(PX, PY, PW, PH);
    const icon = await loadImg('icon-512.png');
    if (icon) ctx.drawImage(icon, W / 2 - 230, PY + PH / 2 - 230, 460, 460);
  }
  ctx.restore();

  // Durum rozeti
  const badge = td(p.status === 'done' ? 'Finished' : 'In progress');
  ctx.font = `700 34px ${FONT}`;
  const bw = ctx.measureText(badge).width + 56;
  rr(ctx, PX + 28, PY + 28, bw, 64, 32); ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fill();
  ctx.fillStyle = p.status === 'done' ? '#2e7d5b' : '#c2563f'; ctx.textBaseline = 'middle';
  ctx.fillText(badge, PX + 56, PY + 61);

  // Proje adı
  ctx.fillStyle = '#2a1b18'; ctx.font = `800 68px ${FONT}`; ctx.textBaseline = 'alphabetic';
  const lines = wrap(ctx, p.name || td('Project'), W - 120, 2);
  let y = PY + PH + 100;
  for (const l of lines) { ctx.fillText(l, PX, y); y += 78; }

  // İstatistikler
  const t = totalTime(p), rows = p.counter?.rows || 0, d = days(p);
  const stats = [
    rows ? [fmtNum(rows), td('rows')] : null,
    t > 60000 ? [fmtDuration(t), td('crafting time')] : null,
    d ? [fmtNum(d), td(d === 1 ? 'day' : 'days')] : null
  ].filter(Boolean).slice(0, 3);
  const top = Math.max(y + 10, H - 300), colW = (W - 120) / Math.max(1, stats.length);
  stats.forEach(([v, k], i) => {
    const x = PX + i * colW;
    ctx.fillStyle = '#c2563f';
    let fs = 64; do { ctx.font = `800 ${fs}px ${FONT}`; } while (ctx.measureText(v).width > colW - 28 && (fs -= 4) > 30);
    ctx.fillText(v, x, top + 60);
    ctx.fillStyle = '#7a5a52'; ctx.font = `600 32px ${FONT}`;
    ctx.fillText(k, x, top + 108);
  });

  // Alt bilgi
  const logo = await loadImg('icon-192.png');
  const fy = H - 92;
  if (logo) { ctx.save(); rr(ctx, PX, fy - 8, 64, 64, 16); ctx.clip(); ctx.drawImage(logo, PX, fy - 8, 64, 64); ctx.restore(); }
  ctx.fillStyle = '#2a1b18'; ctx.font = `700 34px ${FONT}`; ctx.textBaseline = 'middle';
  ctx.fillText(td('Made with Loopkeeper'), PX + 84, fy + 24);
  return new Promise(r => c.toBlob(r, 'image/jpeg', .92));
}

// Kartı oluştur ve paylaşım menüsünü aç (olmazsa indir)
export async function shareCard(p) {
  toast(td('Preparing your card…'));
  const blob = await makeCard(p);
  const name = (p.name || 'project').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 40) || 'project';
  const file = new File([blob], `${name} - Loopkeeper.jpg`, { type: 'image/jpeg' });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: p.name }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast(td('Card saved to your downloads'));
}

// Herhangi bir dosyayı paylaşım menüsüyle gönder; olmazsa indir
export async function shareBlob(blob, filename, title = '') {
  const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title }); return 'shared'; }
  } catch (e) { if (e.name === 'AbortError') return 'cancel'; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  toast(td('Saved to your downloads'));
  return 'saved';
}
