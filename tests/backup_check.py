"""Yedekleme testleri: ücretsiz kullanıcı tam tur (yedek al → verileri sil → geri yükle),
Android köprüsü sahte eklentiyle kaydetme/paylaşma sonuçları ve yedek hatırlatması kuralı."""
import asyncio, json, hashlib
from playwright.async_api import async_playwright
U = 'http://localhost:8765/index.html'
OK = []
def check(c, m): OK.append((bool(c), m)); print('PASS' if c else 'FAIL', m)
TOURS = "localStorage.setItem('lks-onboarded','true');localStorage.setItem('lks-tour-done','true');['home','counter','list','pattern','tools','stats','steps','settings','stash','projects'].forEach(t=>localStorage.setItem('lks-tour-'+t,'99'));"
def digest(d):
    h = lambda x: hashlib.sha1(json.dumps(x, sort_keys=True).encode()).hexdigest()[:10]
    proj = sorted((p['id'], p['name'], json.dumps(p.get('counters')), p.get('notes', '')) for p in d['projects'])
    return dict(projects=len(d['projects']), photos=sorted((x['id'], h(x['blob'])) for x in d['photos']),
                files=sorted((x['id'], h(x['blob'])) for x in d['files']), yarns=sorted(y['id'] for y in d['yarns']), proj=h(proj))

async def roundtrip(b):
    c = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, accept_downloads=True)
    await c.add_init_script(TOURS + "if(!sessionStorage.getItem('nodemo'))localStorage.setItem('lks-demo','true');")
    pg = await c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)) if 'Access is denied' not in str(e) else None)
    await pg.goto(U + '#/home'); await pg.wait_for_timeout(3500)
    check(not await pg.evaluate("localStorage.getItem('lks-proPreview')"), 'user is free (no Pro)')
    await pg.goto(U + '#/settings'); await pg.wait_for_timeout(800)
    t = await pg.text_content('#export'); check('Pro' not in t, 'no "· Pro" label on export')
    await pg.click('#export'); await pg.wait_for_timeout(400)
    check('#/pro' not in await pg.evaluate('location.hash'), 'export not locked for free user')
    async with pg.expect_download() as dl: await pg.click('[data-to=save]')
    d = await dl.value; await d.save_as('/tmp/bk/backup.json'); await pg.wait_for_timeout(500)
    A = json.load(open('/tmp/bk/backup.json')); da = digest(A)
    check(da['projects'] >= 3 and len(da['photos']) >= 5 and len(da['files']) >= 1 and len(da['yarns']) >= 3, f'backup has data {dict((k, len(v) if isinstance(v, list) else v) for k, v in da.items())}')
    check(await pg.evaluate("!!JSON.parse(localStorage.getItem('lks-last-backup'))"), 'last-backup recorded after save')
    # "Uygulama verisini temizle": tüm IndexedDB ve localStorage silinir
    await pg.goto('about:blank')
    cdp = await c.new_cdp_session(pg)
    await cdp.send('Storage.clearDataForOrigin', {'origin': 'http://localhost:8765', 'storageTypes': 'all'})
    await pg.goto('http://localhost:8765/sw.js')
    await pg.evaluate("sessionStorage.setItem('nodemo','1'); localStorage.clear();"); await pg.evaluate(TOURS)
    await pg.goto(U + '#/projects'); await pg.wait_for_timeout(2500)
    check(await pg.locator('.pcard').count() == 0, 'app data cleared (no projects)')
    await pg.goto(U + '#/settings'); await pg.wait_for_timeout(800)
    await pg.set_input_files('#import', '/tmp/bk/backup.json'); await pg.wait_for_timeout(800)
    await pg.click('[data-ok]'); await pg.wait_for_timeout(3500)
    await pg.goto(U + '#/settings'); await pg.wait_for_timeout(800)
    await pg.click('#export'); await pg.wait_for_timeout(400)
    async with pg.expect_download() as dl: await pg.click('[data-to=save]')
    d = await dl.value; await d.save_as('/tmp/bk/backup2.json')
    db = digest(json.load(open('/tmp/bk/backup2.json')))
    for k in ('projects', 'photos', 'files', 'yarns', 'proj'): check(da[k] == db[k], f'restored {k} identical')
    await pg.goto(U + '#/projects'); await pg.wait_for_timeout(1200)
    check(await pg.locator('.pcard img').count() >= 1, 'cover photos visible after restore')
    check(not errs, f'no page errors {errs[:2]}')
    await c.close()

MOCK = r"""(()=>{ const calls=[]; window.__calls=calls; window.__mode={save:'ok', share:'chosen'};
 const P=new Proxy({},{get:(t,k)=>{ if(k==='addListener') return ()=>({remove(){}}); if(k==='then') return undefined;
  return async a=>{ calls.push(k);
   if(k==='saveFile'){ if(__mode.save==='fail') throw new Error('save failed'); return {}; }
   if(k==='shareFiles'){ if(__mode.share==='chosen') return {chosen:true}; if(__mode.share==='cancel') return {chosen:false}; return {}; }
   if(k==='info') return {native:true}; if(k==='takeShared') return {item:null}; if(k==='billingPurchases'||k==='billingDetails') return {items:[]};
   if(k==='counterTakePending') return {id:'',delta:0}; return {}; }; }});
 window.Capacitor={isNativePlatform:()=>true, Plugins:{Loopkeeper:P}}; })();"""

async def native(b):
    c = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    await c.add_init_script(MOCK); await c.add_init_script(TOURS + "localStorage.setItem('lks-demo','true');")
    pg = await c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)) if 'Access is denied' not in str(e) else None)
    await pg.goto(U + '#/settings'); await pg.wait_for_timeout(3000)
    last = lambda: pg.evaluate("JSON.parse(localStorage.getItem('lks-last-backup')||'0')")
    toast = lambda: pg.evaluate("[...document.querySelectorAll('.toast')].map(t=>t.textContent).join('|')")
    async def run(to, setup):
        await pg.evaluate("localStorage.removeItem('lks-last-backup')"); await pg.evaluate(setup)
        await pg.click('#export'); await pg.wait_for_timeout(300); await pg.click(f'[data-to={to}]'); await pg.wait_for_timeout(1500)
    await run('save', "__mode.save='fail'")
    tt = await toast(); check(await last() == 0 and 'Could not save' in tt and 'Backup saved' not in tt, f'save fails → no success, no date ({tt})')
    await run('save', "__mode.save='ok'"); check(await last() > 0, 'save ok → date recorded')
    await run('share', "__mode.share='cancel'"); check(await last() == 0, 'share menu closed → not counted')
    await run('share', "__mode.share='chosen'"); check(await last() > 0, 'app chosen in share menu → counted')
    await run('share', "__mode.share='old'"); await pg.wait_for_timeout(300)
    check(await pg.locator('.sheet [data-no]').count() == 1, 'old app build → asks "Did you save the backup?"')
    await pg.click('.sheet [data-no]'); await pg.wait_for_timeout(300); check(await last() == 0, 'answer No → not counted')
    await run('share', "__mode.share='old'"); await pg.click('.sheet [data-ok]'); await pg.wait_for_timeout(300); check(await last() > 0, 'answer Yes → counted')
    check(not errs, f'no page errors {errs[:2]}')
    await c.close()

async def reminder(b):
    c = await b.new_context(); pg = await c.new_page()
    await pg.goto(U + '#/settings'); await pg.wait_for_timeout(1500)
    r = await pg.evaluate("""(async()=>{ const {backupDue}=await import('./js/views/home.js'); const D=864e5, now=Date.now(), real=[{sample:false}];
      const set=(k,v)=>localStorage.setItem('lks-'+k, JSON.stringify(v)); const clr=()=>['last-backup','backup-snooze','data-changed','first-seen'].forEach(k=>localStorage.removeItem('lks-'+k));
      const o={};
      clr(); set('first-seen', now-2*D); set('data-changed', now); o.day2=backupDue(real, now);
      clr(); set('first-seen', now-3*D-1); set('data-changed', now); o.day3=backupDue(real, now);
      clr(); set('first-seen', now-30*D); o.onlySamples=backupDue([{sample:true}], now);
      clr(); set('first-seen', now-30*D); set('last-backup', now-13*D); set('data-changed', now); o.after13=backupDue(real, now);
      clr(); set('first-seen', now-30*D); set('last-backup', now-15*D); set('data-changed', now); o.after15=backupDue(real, now);
      clr(); set('first-seen', now-30*D); set('last-backup', now-15*D); set('data-changed', now-16*D); o.noChange=backupDue(real, now);
      clr(); set('first-seen', now-30*D); set('last-backup', now-15*D); set('data-changed', now); set('backup-snooze', now-6*D); o.snooze6=backupDue(real, now);
      clr(); set('first-seen', now-30*D); set('last-backup', now-15*D); set('data-changed', now); set('backup-snooze', now-8*D); o.snooze8=backupDue(real, now);
      return o; })()""")
    exp = dict(day2=False, day3=True, onlySamples=False, after13=False, after15=True, noChange=False, snooze6=False, snooze8=True)
    for k, v in exp.items(): check(r[k] == v, f'reminder {k} = {v}')
    w = await pg.evaluate("""(async()=>{ const db=await import('./js/db.js'); localStorage.removeItem('lks-data-changed'); await db.putYarn({id:'y1',name:'Test',color:'#fff'}); return !!localStorage.getItem('lks-data-changed'); })()""")
    check(w, 'saving data marks it changed')
    await c.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for f in (roundtrip, native, reminder):
            try: await f(b)
            except Exception as e: check(False, f'{f.__name__} crashed: {e}')
        await b.close()
    print(f"\n{sum(o for o, _ in OK)}/{len(OK)} passed")
asyncio.run(main())
