import asyncio, sys
from playwright.async_api import async_playwright
U='http://localhost:8765/index.html'
L=sys.argv[1:] or ['tr']
SEED="""(async()=>{const db=await import('./js/db.js');const m=await import('./js/model.js');
 const p=m.newProject({name:'Mavi hırka',craft:'knit',status:'active'});p.counter.goal=200;p.counter.rows=60;
 await db.putProject(p);return p.id})()"""
SIM="""async (plan)=>{ // plan: list of [ms, magnitude]
 const sleep=t=>new Promise(r=>setTimeout(r,t)); let t=0;
 for (const [ms,mag] of plan){ while(t<ms){ dispatchEvent(new DeviceMotionEvent('devicemotion',{acceleration:{x:0.02,y:0.01,z:0.03},accelerationIncludingGravity:{x:0,y:0,z:9.8},interval:16}));await sleep(16);t+=16;}
  dispatchEvent(new DeviceMotionEvent('devicemotion',{acceleration:{x:0,y:0,z:mag},accelerationIncludingGravity:{x:0,y:0,z:9.8+mag},interval:16})); await sleep(16); t+=16; }
 for(let i=0;i<70;i++){dispatchEvent(new DeviceMotionEvent('devicemotion',{acceleration:{x:0.02,y:0.01,z:0.03},accelerationIncludingGravity:{x:0,y:0,z:9.8},interval:16}));await sleep(16);}
}"""
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for lg in L:
      c=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
      await c.add_init_script(f"localStorage.setItem('lks-lang','\"{lg}\"');localStorage.setItem('lks-onboarded','true');localStorage.setItem('lks-proPreview','true');sessionStorage.setItem('lks-skip-splash','1');['home','counter','list','pattern','tools','stats','steps','settings'].forEach(t=>localStorage.setItem('lks-tour-'+t,'9'))")
      pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
      await pg.goto(U+'#/home'); await pg.wait_for_timeout(1200)
      pid=await pg.evaluate(SEED)
      await pg.goto(U+f'#/project/{pid}'); await pg.wait_for_timeout(1500)
      rows=lambda: pg.evaluate("(async()=>{const db=await import('./js/db.js');return (await db.getProject('%s')).counter.rows})()"%pid)
      await pg.click('#knockBtn'); await pg.wait_for_timeout(500)
      print(lg,'toast:',await pg.locator('.toast').last.inner_text() if await pg.locator('.toast').count() else None)
      await pg.wait_for_timeout(2500)
      r0=await rows()
      await pg.evaluate(SIM,[[300,4.0],[560,3.5]]); await pg.wait_for_timeout(600); r1=await rows()
      await pg.evaluate(SIM,[[300,4.0]]); await pg.wait_for_timeout(600); r2=await rows()
      await pg.evaluate(SIM,[[100,4],[200,5],[300,4],[400,6],[500,5],[600,4],[700,5]]); await pg.wait_for_timeout(600); r3=await rows()
      print(lg,'knock rows', r0, '-> double', r1, '-> single', r2, '-> shake', r3)
      await pg.screenshot(path=f'/tmp/u-counter-{lg}.png')
      await pg.goto(U+'#/settings'); await pg.wait_for_timeout(1200)
      await pg.locator('#knockBox').scroll_into_view_if_needed()
      await pg.evaluate(SIM,[[300,3.0],[600,3.0]]); await pg.wait_for_timeout(400)
      print(lg,'settings pad:', (await pg.inner_text('#knockPad')).replace('\n',' / '))
      await pg.screenshot(path=f'/tmp/u-settings-{lg}.png')
      await pg.goto(U+'#/tools'); await pg.wait_for_timeout(1000)
      print(lg,'cards:', [x.replace('\n',' | ') for x in await pg.locator('a.tcard[href$=yarnleft], a.tcard[href$=resize]').all_inner_texts()])
      await pg.goto(U+'#/tools/yarnleft'); await pg.wait_for_timeout(1200)
      await pg.select_option('#ylP', pid); await pg.wait_for_timeout(500)
      for k,v in [('w1','100'),('r1','20'),('w2','82')]: await pg.fill('#'+k,v)
      await pg.wait_for_timeout(400); print(lg,'yarn:', (await pg.inner_text('#ylR')).replace('\n',' / '))
      await pg.fill('#spare','2'); await pg.wait_for_timeout(400); print(lg,'yarn+2:', (await pg.inner_text('#ylR')).replace('\n',' / '))
      await pg.screenshot(path=f'/tmp/u-yarn-{lg}.png', full_page=True)
      await pg.wait_for_timeout(900)
      print(lg,'saved:', await pg.evaluate("(async()=>{const db=await import('./js/db.js');return JSON.stringify((await db.getProject('%s')).yarnCheck)})()"%pid))
      await pg.goto(U+'#/tools/resize'); await pg.wait_for_timeout(1000)
      await pg.fill('#rzIn','CO 88 (96, 104) sts.\nWork in rib for 20 rows.\nNext row: k10, k2tog, knit to end (87 sts).\nWork even for 15 cm.')
      await pg.wait_for_timeout(500); print(lg,'resize:', (await pg.inner_text('#rzOut')).replace('\n',' / '))
      await pg.screenshot(path=f'/tmp/u-resize-{lg}.png', full_page=True)
      await pg.click('#rzUse'); await pg.wait_for_timeout(1200); print(lg,'use ->', await pg.evaluate('location.hash'))
      print(lg,'errors:', errs); await c.close()
    await b.close()
asyncio.run(m())
