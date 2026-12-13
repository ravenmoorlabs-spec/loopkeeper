// SÖZLÜK: Kalıplarda geçen İngilizce kısaltmalar ve tığ grafik sembolleri.
// Kalıpların büyük çoğunluğu İngilizce olduğu için kısaltmalar İngilizce kalır;
// açıklamalar dil dosyalarından gelir (anahtar: g.<id>). Çeviri yoksa İngilizce gösterilir.

// [kısaltma, tür: k=örgü c=tığ b=ikisi, anahtar, İngilizce açıklama]
export const TERMS = [
  ['alt', 'b', 'alt', 'Alternate'], ['approx', 'b', 'approx', 'Approximately'], ['beg', 'b', 'beg', 'Beginning'],
  ['BO', 'k', 'bo', 'Bind off — finish the edge so stitches don’t unravel'], ['CC', 'b', 'cc', 'Contrast colour'],
  ['ch', 'c', 'ch', 'Chain'], ['ch-sp', 'c', 'chsp', 'Chain space — the gap under a chain'], ['CO', 'k', 'co', 'Cast on'],
  ['cont', 'b', 'cont', 'Continue'], ['dc', 'c', 'dc', 'Double crochet (US) · treble in UK terms'],
  ['dec', 'b', 'dec', 'Decrease — make the row narrower'], ['dpn', 'k', 'dpn', 'Double-pointed needles'],
  ['dtr', 'c', 'dtr', 'Double treble (US)'], ['FLO', 'c', 'flo', 'Front loop only'], ['BLO', 'c', 'blo', 'Back loop only'],
  ['foll', 'b', 'foll', 'Following'], ['hdc', 'c', 'hdc', 'Half double crochet (US) · half treble in UK terms'],
  ['inc', 'b', 'inc', 'Increase — make the row wider'], ['k', 'k', 'k', 'Knit'], ['k2tog', 'k', 'k2tog', 'Knit two together — a right-leaning decrease'],
  ['kfb', 'k', 'kfb', 'Knit into front and back of the same stitch — an increase'], ['LH', 'k', 'lh', 'Left-hand (needle)'],
  ['m', 'k', 'm', 'Marker'], ['M1', 'k', 'm1', 'Make one — lift the bar between stitches and knit it'],
  ['M1L', 'k', 'm1l', 'Make one left — left-leaning increase'], ['M1R', 'k', 'm1r', 'Make one right — right-leaning increase'],
  ['MC', 'b', 'mc', 'Main colour'], ['MR', 'c', 'mr', 'Magic ring — adjustable start for working in the round'],
  ['p', 'k', 'p', 'Purl'], ['p2tog', 'k', 'p2tog', 'Purl two together — a decrease'], ['pm', 'b', 'pm', 'Place marker'],
  ['psso', 'k', 'psso', 'Pass slipped stitch over'], ['rem', 'b', 'rem', 'Remaining'], ['rep', 'b', 'rep', 'Repeat'],
  ['rnd', 'b', 'rnd', 'Round'], ['RH', 'k', 'rh', 'Right-hand (needle)'], ['RS', 'b', 'rs', 'Right side — the side that shows'],
  ['sc', 'c', 'sc', 'Single crochet (US) · double crochet in UK terms'], ['sc2tog', 'c', 'sc2tog', 'Single crochet two together — a decrease'],
  ['sk', 'c', 'sk', 'Skip'], ['sl', 'b', 'sl', 'Slip'], ['sl st', 'c', 'slst', 'Slip stitch'], ['sm', 'b', 'sm', 'Slip marker'],
  ['sp', 'c', 'sp', 'Space'], ['ssk', 'k', 'ssk', 'Slip, slip, knit — a left-leaning decrease'], ['st(s)', 'b', 'sts', 'Stitch(es)'],
  ['St st', 'k', 'stst', 'Stockinette stitch — knit right-side rows, purl wrong-side rows'], ['tbl', 'k', 'tbl', 'Through the back loop'],
  ['tog', 'b', 'tog', 'Together'], ['tr', 'c', 'tr', 'Treble (US) · double treble in UK terms'], ['WS', 'b', 'ws', 'Wrong side — the inside'],
  ['wyib', 'k', 'wyib', 'With yarn in back'], ['wyif', 'k', 'wyif', 'With yarn in front'], ['yo', 'b', 'yo', 'Yarn over'],
  ['inv dec', 'c', 'invdec', 'Invisible decrease — through front loops, neat in amigurumi'], ['FPdc', 'c', 'fpdc', 'Front post double crochet'],
  ['BPdc', 'c', 'bpdc', 'Back post double crochet'], ['puff', 'c', 'puff', 'Puff stitch — several loose loops pulled through together'],
  ['bobble', 'c', 'bobble', 'Bobble — several unfinished stitches closed together'], ['picot', 'c', 'picot', 'Picot — small decorative loop of chains'],
  ['cable', 'k', 'cable', 'Cable — stitches crossed over each other using a cable needle'], ['C4F', 'k', 'c4f', 'Cable 4 front — 2 sts held in front'],
  ['C4B', 'k', 'c4b', 'Cable 4 back — 2 sts held in back'], ['w&t', 'k', 'wt', 'Wrap and turn — for short rows'],
  ['gauge', 'b', 'gauge', 'Gauge (tension) — stitches and rows per 10 cm / 4 in']
];

// Tığ grafik sembolleri (uluslararası standart çizimler)
const S = (d) => `<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const SYMBOLS = [
  ['ch', S('<ellipse cx="20" cy="20" rx="9" ry="5.5"/>')],
  ['slst', S('<circle cx="20" cy="20" r="4" fill="currentColor"/>')],
  ['sc', S('<path d="M12 12l16 16M28 12L12 28"/>')],
  ['hdc', S('<path d="M20 30V10M13 10h14"/>')],
  ['dc', S('<path d="M20 31V9M13 9h14M15 23l10-6"/>')],
  ['tr', S('<path d="M20 32V8M13 8h14M15 26l10-6M15 19l10-6"/>')],
  ['mr', S('<circle cx="20" cy="20" r="10"/><path d="M27 13l5-5"/>')],
  ['inc', S('<path d="M20 32L12 10M20 32l8-22"/>')],
  ['dec', S('<path d="M12 30L20 10M28 30L20 10"/>')],
  ['flo', S('<path d="M10 26c4-10 16-10 20 0"/>')],
  ['blo', S('<path d="M10 14c4 10 16 10 20 0"/>')],
  ['picot', S('<circle cx="20" cy="16" r="7"/><circle cx="20" cy="30" r="3" fill="currentColor"/>')]
];
