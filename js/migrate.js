// VERİ TAŞIMA — YENİ ADRES TARAFI (Cloudflare). Uygulama açılırken, her şeyden önce çalışır.
//  pending   → eski adresteki taşıma sayfasına git (veriler telefondaki dosyaya yazılır)
//  ready     → dosyadaki verileri bu adrese yükle, sonra dosyayı sil
//  empty     → eski adreste veri yokmuş: bitti
//  exporting → eski sayfa yarıda kaldı (uygulama kapandı vb.): başarısız say, bir dahaki açılışta tekrar denenir
// Eski adresteki veriler hiçbir durumda silinmez; taşıma başarısız olursa orada durmaya devam eder.
import { isNative, N } from './native.js';
import { openDb } from './db.js';
import { restore } from './lkdump.js';

const OLD_EXPORT = 'https://ravenmoorlabs-spec.github.io/loopkeeper/migrate.html';

export async function runMigration() {
  if (!isNative || !N?.migrationState) return 'none';
  let state;
  try { ({ state } = await N.migrationState()); } catch (e) { return 'none'; }
  if (state === 'pending') {
    // İnternet yoksa deneme: eski sayfa açılamaz. Bir sonraki açılışta tekrar bakılır.
    if (navigator.onLine === false) return 'later';
    await N.migrationSet({ state: 'exporting' });
    location.replace(OLD_EXPORT);
    return 'redirected';
  }
  if (state === 'exporting') { await N.migrationSet({ state: 'failed' }).catch(() => {}); return 'failed'; }
  if (state === 'empty') { await N.migrationSet({ state: 'done' }).catch(() => {}); return 'done'; }
  if (state === 'ready') {
    try {
      const r = await restore(async index => (await N.migrationRead({ index })).data ?? null, openDb);
      await N.migrationSet({ state: 'done' });
      return r.records || r.prefs ? 'imported' : 'done';
    } catch (e) {
      await N.migrationSet({ state: 'failed' }).catch(() => {});
      return 'failed';
    }
  }
  return 'none';
}
