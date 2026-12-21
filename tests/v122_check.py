import asyncio, sys
from playwright.async_api import async_playwright
sys.path.insert(0,'/home/claude/tools')
from native_mock_check import MOCK
U='http://localhost:8765/index.html'
MOCK2 = MOCK.replace("if(k==='counterNotify') return {on:true};", """if(k==='counterNotify') return {on:true};
      if(k==='recognizeText') return {text:'DROPS\\nMERINO EXTRA FINE\\n100% Wool\\n50 g = 105 m\\nColour 21 Lot 3349\\nNeedles 4 mm', lines:[{t:'DROPS',h:80},{t:'MERINO EXTRA FINE',h:50},{t:'100% Wool',h:20},{t:'50 g = 105 m',h:18},{t:'Colour 21 Lot 3349',h:18}]};""")
L=sys.argv[1:] or ['en']
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for lg in L:
      c=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
      await c.add_init_script(MOCK2)
      await c.add_init_script(f"localStorage.setItem('lks-lang','\"{lg}\"');localStorage.setItem('lks-onboarded','true');localStorage.setItem('lks-i18nCollect','1');sessionStorage.setItem('lks-skip-splash','1');['home','counter','list','pattern','tools','stats','steps','settings'].forEach(t=>localStorage.setItem('lks-tour-'+t,'99'))")
      pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
      await pg.goto(U+'#/home'); await pg.wait_for_timeout(1800)
      print(lg,'home lib link:', await pg.locator('.lib-link').count())
      await pg.goto(U+'#/stash/new'); await pg.wait_for_timeout(1000)
      await pg.set_input_files('#scanIn','/home/claude/lk-repo/samples/bunny-1.jpg'); await pg.wait_for_timeout(1500)
      vals=await pg.evaluate("['brand','name','colorName','dyeLot','grams','len','fiber','weight','notes'].map(n=>n+'='+document.querySelector('#f').elements[n].value)")
      print(lg,'scan:', vals, '|', await pg.inner_text('#scanMsg'))
      await pg.screenshot(path=f'/tmp/v122-scan-{lg}.png')
      await pg.goto(U+'#/library'); await pg.wait_for_timeout(1000)
      print(lg,'library cards:', await pg.locator('.lib-card').count())
      await pg.screenshot(path=f'/tmp/v122-lib-{lg}.png', full_page=True)
      await pg.goto(U+'#/library/beanie'); await pg.wait_for_timeout(800)
      await pg.screenshot(path=f'/tmp/v122-one-{lg}.png', full_page=True)
      await pg.click('#libStart'); await pg.wait_for_timeout(2000)
      print(lg,'start ->', await pg.evaluate('location.hash'), '| step:', (await pg.inner_text('body'))[:0])
      await pg.goto(U+'#/library/ball'); await pg.wait_for_timeout(800)
      print(lg,'ball lines:', await pg.locator('.tr-l').count())
      await pg.goto(U+'#/tools'); await pg.wait_for_timeout(800)
      miss=await pg.evaluate("[...(window.__i18nMiss||[])]"); open(f'/tmp/miss122-{lg}.txt','w').write('\n'.join(sorted(miss)))
      print(lg,'errors', errs); await c.close()
    # tablet
    c=await b.new_context(viewport={'width':1280,'height':800})
    await c.add_init_script("localStorage.setItem('lks-lang','\"tr\"');localStorage.setItem('lks-onboarded','true');localStorage.setItem('lks-demo','true');sessionStorage.setItem('lks-skip-splash','1');['home','counter','list','pattern','tools','stats','steps','settings'].forEach(t=>localStorage.setItem('lks-tour-'+t,'99'))")
    pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(U+'#/library/granny'); await pg.wait_for_timeout(1500); await pg.click('#libStart'); await pg.wait_for_timeout(2000)
    h=await pg.evaluate('location.hash'); pid=h.split('/')[2]
    for n,hh in [('home','#/home'),('tools','#/tools'),('lib','#/library'),('proj',f'#/project/{pid}'),('stats','#/stats')]:
      await pg.goto(U+hh); await pg.wait_for_timeout(1500); await pg.screenshot(path=f'/tmp/tab-{n}.png')
    print('tablet side visible:', await pg.evaluate("!document.querySelector('#side')?.hidden"))
    print('tablet errors', errs)
    await b.close()
asyncio.run(m())
