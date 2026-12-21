// İp etiketi okuyucu: cihazdaki yazı tanımadan gelen metinden marka, renk, gram, metre, elyaf ve şiş numarasını çıkarır.

const NUM = String.raw`(\d+(?:[.,]\d+)?)`;
const num = s => parseFloat(String(s).replace(',', '.'));

// Şiş numarasına göre iplik kalınlığı (Craft Yarn Council aralıkları)
function weightFromNeedle(mm) {
  if (!mm) return null;
  if (mm < 2.25) return 'lace';
  if (mm < 3.25) return 'fingering';
  if (mm < 3.75) return 'sport';
  if (mm < 4.5) return 'dk';
  if (mm < 5.5) return 'worsted';
  if (mm < 6.5) return 'aran';
  if (mm < 9) return 'bulky';
  return 'superbulky';
}
const FIBRES = /(wool|yün|yun|merino|acrylic|akrilik|cotton|pamuk|alpaca|alpaka|mohair|tiftik|polyamide|poliamid|nylon|naylon|viscose|viskon|bamboo|bambu|silk|ipek|polyester|cashmere|kaşmir|linen|keten|lana|laine|wolle|baumwolle|coton|algodón|cotone|seta|soie|seide|lã|wol|katoen|ull|bomull|villa|puuvilla|vlna|bawełna|wełna|шерсть|хлопок|акрил|ウール|コットン|アクリル|羊毛|棉|腈纶)/iu;

export function parseLabel(text, lines = []) {
  const t = String(text || '').replace(/[|]/g, ' ');
  const out = {};
  // gram
  let m = t.match(new RegExp(NUM + String.raw`\s*(?:g|gr|grs|gram|grams|gramm|grammes|grammi|gramos)\b`, 'i'));
  if (m && num(m[1]) >= 5 && num(m[1]) <= 1000) out.grams = Math.round(num(m[1]));
  else if ((m = t.match(new RegExp(NUM + String.raw`\s*oz\b`, 'i')))) out.grams = Math.round(num(m[1]) * 28.35);
  // metre / yard ("mm" değil)
  m = t.match(new RegExp(String.raw`(\d{2,4}(?:[.,]\d)?)\s*(?:m|mt|mtr|mts|metre|meter|meters|metres|metri|mètres|metros|метр\w*)(?![m\p{L}])`, 'iu'));
  if (m && num(m[1]) >= 10) out.meters = Math.round(num(m[1]));
  else if ((m = t.match(/(\d{2,4})\s*(?:yds?|yards?)\b/i))) out.meters = Math.round(num(m[1]) * 0.9144);
  // şiş numarası: "3,5-4 mm", "4.5mm", "US 7 / 4.5 mm"
  m = t.match(new RegExp(NUM + String.raw`\s*(?:[-–/]\s*` + NUM + String.raw`)?\s*mm\b`, 'i'));
  if (m) { const a = num(m[1]), b = m[2] ? num(m[2]) : a; if (a >= 1 && b <= 25) { out.needle = (a + b) / 2; out.needleText = m[0].replace(/\s+/g, ' ').trim(); } }
  const w = weightFromNeedle(out.needle); if (w) out.weight = w;
  // elyaf: "50% Wool 50% Acrylic"
  const fib = [...t.matchAll(/(?:(\d{1,3})\s*%|%\s*(\d{1,3}))\s*([\p{L}][\p{L} -]{2,20})/gu)].map(x => `${x[1] || x[2]}% ${x[3].trim().split(/\s{2,}|\n/)[0]}`)
    .filter(x => FIBRES.test(x)).slice(0, 4);
  if (fib.length) out.fiber = fib.join(', ').slice(0, 60);
  // renk numarası / adı
  m = t.match(/(?:colou?r|col\.?|renk|farbe|couleur|coloris|colore|kleur|shade|cor|färg|farve|farge|väri|barva|kolor|цвет)\s*(?:no\.?|nr\.?|n°|#|:)?\s*([A-Z0-9][\w-]{0,11})/i);
  if (m && !/^(lot|no|nr)$/i.test(m[1])) out.colorName = m[1];
  // boya partisi
  m = t.match(/(?:dye\s*lot|lot|parti|partie|bain|lote|charge|partij|parti nr|erä|šarže|partia|партия)\s*(?:no\.?|nr\.?|n°|#|:)?\s*([A-Z0-9][\w-]{1,12})/i);
  if (m) out.dyeLot = m[1];
  // marka ve ad: en büyük yazılı satırlar (sayı ve ölçü satırları hariç)
  const cand = lines.filter(l => {
    const s = (l.t || '').trim();
    return s.length >= 2 && s.length <= 30 && /\p{L}{2,}/u.test(s) && !/\d\s*(g|m|mm|yds?|oz|%)\b/i.test(s) && !/lot|colou?r|renk|made in|www\.|http/i.test(s);
  }).sort((a, b) => (b.h || 0) - (a.h || 0));
  if (cand[0]) out.brand = cand[0].t.trim();
  if (cand[1] && (cand[1].h || 0) >= (cand[0].h || 0) * .55) out.name = cand[1].t.trim();
  return out;
}

/** Fotoğrafı küçültüp base64 JPEG yapar (köprüden hızlı geçsin). */
export async function imageToData(file, max = 1600) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .88);
}
