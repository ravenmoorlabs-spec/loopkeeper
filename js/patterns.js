// KALIP DOSYALARI: PDF ve fotoğraf kalıplarını içe aktarma, açma ve küçük önizleme üretme.
// PDF'leri çizmek için Mozilla'nın PDF.js kütüphanesi kullanılır (vendor/pdfjs klasöründe,
// uygulamayla birlikte gelir, internet gerektirmez). Sadece kalıp açılınca yüklenir.
import { uid, putFile, getFile, deleteFile, shrink, allProjects } from './db.js';
import { isPro } from './pro.js';
import { td } from './i18n.js';

let lib = null;
export async function pdfjs() {
  if (lib) return lib;
  lib = await import('../vendor/pdfjs/pdf.min.mjs');
  lib.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  return lib;
}

export async function openPdf(blob) {
  const L = await pdfjs();
  // Güvenlik: PDF içindeki kodların çalıştırılmasını ve eval kullanımını kapat
  const base = new URL('../vendor/pdfjs/', import.meta.url).href;
  return L.getDocument({
    data: new Uint8Array(await blob.arrayBuffer()),
    isEvalSupported: false, enableXfa: false,
    // Gömülü olmayan yazı tipleri, Japonca/Çince karakterler ve taranmış (siyah-beyaz) kalıplar için
    standardFontDataUrl: base + 'standard_fonts/', cMapUrl: base + 'cmaps/', cMapPacked: true, wasmUrl: base + 'wasm/'
  }).promise;
}

// Bir PDF sayfasını belirli genişlikte tuvale (canvas) çizer
export async function renderPage(pdf, n, canvas, cssWidth) {
  const page = await pdf.getPage(n);
  const base = page.getViewport({ scale: 1 });
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const scale = cssWidth / base.width;
  const vp = page.getViewport({ scale: scale * dpr });
  canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
  canvas.style.width = cssWidth + 'px'; canvas.style.height = Math.floor(vp.height / dpr) + 'px';
  await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
  return { w: cssWidth, h: vp.height / dpr };
}

// Projeye kalıp ekler. Proje kaydına sadece bilgi (meta) yazılır; dosyanın kendisi ayrı saklanır.
export const MAX_PATTERN = 60 * 1024 * 1024;
export async function importPattern(p, file, name) {
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  if (!isPdf && !/^image\//.test(file.type || '')) throw new Error('type');
  if (file.size > MAX_PATTERN) throw new Error('size');
  const id = uid();
  let blob = file, thumb, pages = 1, ratio = 1.414;
  if (isPdf) {
    const pdf = await openPdf(file);
    pages = pdf.numPages;
    const c = document.createElement('canvas');
    const size = await renderPage(pdf, 1, c, 360);
    ratio = size.h / size.w;
    thumb = await new Promise(r => c.toBlob(r, 'image/jpeg', .8));
    pdf.destroy?.();
  } else {
    blob = await shrink(file, 2400, .9);
    thumb = await shrink(file, 480, .8);
    const bmp = await createImageBitmap(blob); ratio = bmp.height / bmp.width;
  }
  await putFile({ id, projectId: p.id, name: name || (file.name || 'Pattern').replace(/\.[^.]+$/, ''), type: isPdf ? 'pdf' : 'image', blob, thumb, pages, createdAt: Date.now() });
  const meta = { id, name: name || (file.name || 'Pattern').replace(/\.[^.]+$/, ''), type: isPdf ? 'pdf' : 'image', pages, ratio,
    ruler: { page: 1, y: .12, size: 'm', on: true }, markers: [], zoom: 1, follow: true, addedAt: Date.now() };
  (p.patterns ||= []).push(meta);
  return meta;
}

export async function removePattern(p, id) {
  p.patterns = (p.patterns || []).filter(x => x.id !== id);
  await deleteFile(id);
}

export { getFile };

// Ücretsiz planda: örnek projeler dışında toplam 1 kalıp
export const FREE_PATTERNS = 1;
export async function canAddPattern() {
  if (isPro()) return true;
  // Bizim eklediğimiz örnek kalıp sayılmaz; kullanıcının eklediği her kalıp sayılır (örnek projeye eklenenler dahil)
  const all = await allProjects();
  return all.reduce((n, p) => n + (p.patterns || []).filter(m => !m.sample).length, 0) < FREE_PATTERNS;
}

// Örnek battaniye projesine örnek kalıbı ekler (bir kez)
export async function addSamplePattern() {
  const { prefs, putProject } = await import('./db.js');
  if (prefs.get('sample-pattern-v1', false)) return false;
  try {
    const p = (await allProjects()).find(x => x.name === 'Granny square blanket' && x.sample);
    if (p && !(p.patterns || []).length) {
      const res = await fetch('samples/granny-square-pattern.pdf');
      if (!res.ok) throw new Error('offline');
      const blob = await res.blob();
      // Hızlı yol: küçük resim önceden hazırlandı, PDF okuyucuyu açılışta çalıştırmaya gerek yok (telefonda saniyeler sürüyordu)
      let meta;
      try {
        const tr = await fetch('samples/granny-square-pattern-thumb.jpg'); if (!tr.ok) throw new Error('thumb');
        const id = uid(), name = 'Classic Granny Square';
        await putFile({ id, projectId: p.id, name, type: 'pdf', blob: new File([blob], 'Classic Granny Square.pdf', { type: 'application/pdf' }), thumb: await tr.blob(), pages: 2, createdAt: Date.now() });
        meta = { id, name, type: 'pdf', pages: 2, ratio: 841.89 / 595.276, ruler: { page: 1, y: .12, size: 'm', on: true }, markers: [], zoom: 1, follow: true, addedAt: Date.now() };
        (p.patterns ||= []).push(meta);
      } catch (e) {
        meta = await importPattern(p, new File([blob], 'Classic Granny Square.pdf', { type: 'application/pdf' }), 'Classic Granny Square');
      }
      meta.ruler = { page: 1, y: .62, size: 'm', on: true };
      meta.sample = true;
      meta.markers = [{ id: uid(), page: 1, x: .78, y: .66, text: td('Remember: ch 1 between clusters on the sides') }];
      p.pattern ||= 'Classic Granny Square';
      await putProject(p);
    }
    prefs.set('sample-pattern-v1', true);
    return true;
  } catch (e) { return false; }
}
