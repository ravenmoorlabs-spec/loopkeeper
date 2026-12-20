# Android köprüsünü sahte bir Capacitor eklentisiyle tarayıcıda test eder
import asyncio, json, sys
from playwright.async_api import async_playwright
U='http://localhost:8765/index.html'
MOCK = r"""
(()=>{
  const L={}, calls=[]; window.__calls=calls;
  const state={pending:{id:'',delta:0}, shared:null, owned:[]};
  window.__mock=state;
  const P=new Proxy({}, {get:(t,k)=>{
    if(k==='addListener') return (ev,fn)=>{(L[ev]||(L[ev]=[])).push(fn); return {remove(){}}};
    if(k==='then') return undefined;
    return async (args)=>{ calls.push([k,args]);
      if(k==='info') return {native:true, notifyOn:false, speech:true};
      if(k==='counterTakePending'){ const r=state.pending; state.pending={id:'',delta:0}; return r; }
      if(k==='takeShared'){ const r=state.shared; state.shared=null; return {item:r}; }
      if(k==='billingDetails') return {items:[{itemId:'pro_yearly',price:{value:499.99,currency:'TRY'}},{itemId:'pro_monthly',price:{value:99.99,currency:'TRY'}},{itemId:'pro_lifetime',price:{value:999.99,currency:'TRY'}}]};
      if(k==='billingPurchases') return {items:state.owned};
      if(k==='billingPurchase'){ state.owned=[{itemId:args.sku,purchaseToken:'tok123',acknowledged:true}]; return {purchaseToken:'tok123',itemId:args.sku}; }
      if(k==='counterNotify') return {on:true};
      return {};
    };
  }});
  window.__emit=(ev,d)=>(L[ev]||[]).forEach(f=>f(d||{}));
  window.Capacitor={isNativePlatform:()=>true, Plugins:{Loopkeeper:P}};
})();
"""
async def m():
    async with async_playwright() as p:
        b=await p.chromium.launch(); c=await b.new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
        await c.add_init_script(MOCK)
        await c.add_init_script("localStorage.setItem('lks-onboarded','true');localStorage.setItem('lks-tour-home','3');localStorage.setItem('lks-tour-counter','3');localStorage.setItem('lks-tour-list','1');localStorage.setItem('lks-tour-pattern','1');localStorage.setItem('lks-tour-tools','1');sessionStorage.setItem('lks-skip-splash','1');localStorage.setItem('lks-demo','true')")
        pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route('**/*', lambda r: r.continue_())
        await pg.goto(U+'#/home'); await pg.wait_for_timeout(2500)
        calls=lambda: pg.evaluate("window.__calls.map(c=>c[0])")
        print('native class:', await pg.evaluate("document.documentElement.classList.contains('native')"))
        print('startup calls:', sorted(set(await calls())))
        print('counterUpdate:', await pg.evaluate("JSON.stringify(window.__calls.filter(c=>c[0]==='counterUpdate').at(-1)?.[1])"))
        # theme
        await pg.click('#themeBtn'); await pg.click('.theme-menu [data-v=dark]'); await pg.wait_for_timeout(300)
        print('setTheme:', await pg.evaluate("JSON.stringify(window.__calls.filter(c=>c[0]==='setTheme').at(-1)?.[1])"))
        # counter page: volume keys on, volume up adds row
        await pg.goto(U+'#/projects'); await pg.wait_for_timeout(900); await pg.click('#cards a >> nth=0'); await pg.wait_for_timeout(1200)
        print('volume enabled:', await pg.evaluate("JSON.stringify(window.__calls.filter(c=>c[0]==='setVolumeKeys').at(-1)?.[1])"))
        r0=await pg.text_content('#rows'); await pg.evaluate("__emit('volume',{dir:1})"); await pg.wait_for_timeout(400); r1=await pg.text_content('#rows')
        await pg.evaluate("__emit('volume',{dir:-1})"); await pg.wait_for_timeout(400); r2=await pg.text_content('#rows')
        print('volume rows:', r0, r1, r2)
        print('counterUpdate after rows:', await pg.evaluate("JSON.stringify(window.__calls.filter(c=>c[0]==='counterUpdate').at(-1)?.[1])"))
        pid=(await pg.evaluate('location.hash')).split('/')[2]
        # widget pending +3
        await pg.evaluate(f"__mock.pending={{id:'{pid}',delta:3}}; __emit('pending')"); await pg.wait_for_timeout(1200)
        print('after widget +3:', await pg.text_content('#rows'))
        # wake lock
        print('keepAwake calls:', await pg.evaluate("JSON.stringify(window.__calls.filter(c=>c[0]==='keepAwake').map(c=>c[1]))"))
        await pg.goto(U+'#/home'); await pg.wait_for_timeout(900)
        print('volume disabled off-screen:', await pg.evaluate("JSON.stringify(window.__calls.filter(c=>c[0]==='setVolumeKeys').at(-1)?.[1])"))
        # billing
        res=await pg.evaluate("(async()=>{const m=await import('./js/pro.js');const prices=await m.loadPrices();const r=await m.purchase('pro_yearly');return {prices:prices.map(x=>x.price), r, pro:m.isPro()}})()")
        print('billing:', res)
        print('refresh:', await pg.evaluate("(async()=>{const m=await import('./js/pro.js');return await m.refreshEntitlement()})()"), await pg.evaluate("localStorage.getItem('lks-acked')"))
        # share card → shareFiles
        await pg.evaluate("(async()=>{const {shareCard}=await import('./js/shareCard.js');const {allProjects}=await import('./js/db.js');await shareCard((await allProjects())[0])})()"); await pg.wait_for_timeout(2500)
        sf=await pg.evaluate("JSON.stringify(window.__calls.filter(c=>c[0]==='shareFiles').map(c=>c[1].files.map(f=>[f.name,f.type,f.data.length])))")
        print('shareFiles:', sf)
        # backup save → saveFile
        await pg.goto(U+'#/settings'); await pg.wait_for_timeout(900)
        print('native settings rows:', await pg.locator('#volKeys').count(), await pg.locator('#notifCounter').count())
        await pg.click('#notifCounter'); await pg.wait_for_timeout(300); print('notify:', await pg.is_checked('#notifCounter'))
        await pg.evaluate("(async()=>{const m=await import('./js/pro.js');await m.purchase('pro_lifetime')})()")
        await pg.click('#export'); await pg.wait_for_timeout(300); await pg.click('[data-to=save]'); await pg.wait_for_timeout(2500)
        print('saveFile:', await pg.evaluate("JSON.stringify(window.__calls.filter(c=>c[0]==='saveFile').map(c=>[c[1].name,c[1].mime,c[1].data.length]))"))
        # shared PDF from another app
        pdf=await pg.evaluate("(async()=>{const b=await (await fetch('samples/granny-square-pattern.pdf')).blob();return await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(b)})})()")
        await pg.evaluate("(d)=>{__mock.shared={title:'',text:'',files:[{name:'Hat.pdf',type:'application/pdf',data:d}]}; __emit('shared')}", pdf); await pg.wait_for_timeout(1500)
        print('share screen:', await pg.evaluate('location.hash'), await pg.inner_text('.sh-what') if await pg.locator('.sh-what').count() else None)
        # voice via native speech
        await pg.goto(U+'#/projects'); await pg.wait_for_timeout(900); await pg.click('#cards a >> nth=0'); await pg.wait_for_timeout(1200)
        r0=await pg.text_content("#rows"); await pg.click("#micBtn"); await pg.wait_for_timeout(400)
        await pg.evaluate("__emit('speechResult',{alts:['next']}); __emit('speechEnd')"); await pg.wait_for_timeout(700)
        print('voice:', r0, '->', await pg.text_content('#rows'), 'speechStart calls:', await pg.evaluate("window.__calls.filter(c=>c[0]==='speechStart').length"))
        print('errors:', errs)
        await b.close()
asyncio.run(m())
