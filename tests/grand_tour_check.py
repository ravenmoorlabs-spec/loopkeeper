import asyncio, sys, re
from playwright.async_api import async_playwright
U='http://localhost:8765/index.html'
L=sys.argv[1:] or ['en']
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for lg in L:
      pro = 'pro' in lg; lg=lg.replace('pro','')
      c=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
      await c.add_init_script(f"localStorage.setItem('lks-lang','\"{lg}\"');sessionStorage.setItem('lks-skip-splash','1');window.__tourTest=1;"+("localStorage.setItem('lks-proPreview','true');" if pro else ""))
      pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
      await pg.goto(U+'#/welcome'); await pg.wait_for_timeout(1200)
      print(lg,'slides:', await pg.locator('.slide').count())
      master=open('tools/i18n/master.txt',encoding='utf8').read().split('\n')
      en=set(x for x in master if len(x)>3 and re.search('[a-z]{3}',x))
      bad=set()
      for t in await pg.locator('.slide h1, .slide p').all_inner_texts():
        if lg!='en' and t.strip() in en: bad.add(t)
      for k in range(5): await pg.tap('#slides',position={'x':300,'y':200}); await pg.wait_for_timeout(700)
      await pg.wait_for_selector('.tour-card b',timeout=10000)
      seen=[]; n=0
      while n<60:
        for _ in range(80):
          if await pg.evaluate("!!document.querySelector('.tour') && !document.querySelector('.tour.busy') || !document.querySelector('.tour')"): break
          await pg.wait_for_timeout(100)
        if not await pg.locator('.tour').count(): break
        await pg.wait_for_timeout(300)
        ch=await pg.inner_text('.tour-ch') if await pg.locator('.tour-ch').count() else ''
        t=await pg.inner_text('.tour-card b'); h=await pg.evaluate('location.hash')
        seen.append((ch.replace('\n',' '),t,h.split('/')[1] if '/' in h else h))
        parts=await pg.evaluate("[...document.querySelectorAll('.tour-list li span')].flatMap(sp=>[sp.querySelector('b').textContent, sp.lastChild.textContent])")
        for x in [t, await pg.inner_text('.tour-card p')]+parts:
          if lg!='en' and x.strip() in en: bad.add(x)
        if n in (0,): pass
        if 'project' in h and n<30 and not any('shot' in x for x in []): pass
        await pg.screenshot(path=f'/tmp/gt-{lg}-{n:02d}.png')
        await pg.mouse.click(195,30); n+=1
        await pg.wait_for_timeout(350)
      if len(L)==1:
        for x in seen: print(lg, x)
      print(lg,'steps',len(seen),'untranslated',sorted(bad))
      await pg.wait_for_timeout(800)
      print(lg,'end hash', await pg.evaluate('location.hash'), 'projects left', await pg.evaluate("(async()=>{const db=await import('./js/db.js');return (await db.allProjects()).length})()"))
      print(lg,'errors', errs); await c.close()
    await b.close()
asyncio.run(m())
