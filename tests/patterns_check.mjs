// Kalıp doğrulayıcı: üretilen her kalıbın ilmek sayılarını bağımsız olarak yeniden sayar.
globalThis.localStorage = { getItem: () => null, setItem() {} };
const g = await import('../js/granny.js');
let bad = 0;
for (const x of g.GRANNIES) { const e = g.verify(x.seq); if (e) { bad++; console.log('FAIL', x.id, e); } }
const ids = new Set(g.GRANNIES.map(x => x.id));
if (ids.size !== g.GRANNIES.length) { bad++; console.log('FAIL duplicate ids'); }
console.log(`${g.GRANNIES.length - bad}/${g.GRANNIES.length} granny squares verified`);
process.exit(bad ? 1 : 0);
