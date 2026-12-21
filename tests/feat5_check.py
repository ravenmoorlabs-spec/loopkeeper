import asyncio, sys
from playwright.async_api import async_playwright
U='http://localhost:8765/index.html'
L=sys.argv[1:] or ['en']
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for lg in L:
      c=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
      await c.add_init_script(f"localStorage.setItem('lks-lang','\"{lg}\"');localStorage.setItem('lks-onboarded','true');localStorage.setItem('lks-proPreview','true');localStorage.setItem('lks-i18nCollect','1');sessionStorage.setItem('lks-skip-splash','1');['home','counter','list','pattern','tools','stats','steps','settings'].forEach(t=>localStorage.setItem('lks-tour-'+t,'9'))")
      pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
      await pg.goto(U+'#/home'); await pg.wait_for_timeout(1500)
      # project with photos
      pid=await pg.evaluate("""(async()=>{const m=await import('./js/model.js');const db=await import('./js/db.js');const p=m.newProject({name:'Mavi hırka',craft:'knit',status:'active'});p.counter.rows=30;
        for(const f of ['granny-1','granny-2','granny-3']){const r=await fetch('samples/'+f+'.jpg');const ph=await db.addPhoto(p.id,await r.blob());p.photoIds.push(ph.id);} p.coverId=p.photoIds[0];
        p.log={};p.log[(await import('./js/stats.js')).dayKey()]={r:4,m:600000};await db.putProject(p);return p.id})()""")
      await pg.goto(U+'#/home'); await pg.wait_for_timeout(1200)
      print(lg,'goal card:', (await pg.inner_text('#goalCard')).replace('\n',' | '))
      await pg.click('#goalSet'); await pg.wait_for_timeout(400); await pg.click('#glOpts [data-v="5"]'); await pg.click('.scrim [data-ok]'); await pg.wait_for_timeout(1200)
      print(lg,'goal set:', (await pg.inner_text('#goalCard')).replace('\n',' | '))
      # reach goal: add a row via counter
      await pg.goto(U+f'#/project/{pid}'); await pg.wait_for_timeout(1200); await pg.click('#plus'); await pg.wait_for_timeout(2500)
      print(lg,'celebration:', (await pg.inner_text('.cele')).replace('\n',' | ') if await pg.locator('.cele').count() else None)
      await pg.screenshot(path=f'/tmp/f5-cele-{lg}.png')
      await pg.wait_for_timeout(4500)
      print(lg,'2nd celebration:', (await pg.inner_text('.cele')).replace('\n',' | ') if await pg.locator('.cele').count() else None)
      await pg.goto(U+'#/badges'); await pg.wait_for_timeout(1000)
      print(lg,'badges:', (await pg.inner_text('.page .sub')), await pg.locator('.bd.on').count())
      await pg.screenshot(path=f'/tmp/f5-badges-{lg}.png', full_page=True)
      # photos video
      await pg.goto(U+f'#/project/{pid}'); await pg.wait_for_timeout(1000); await pg.click('.tabs [data-t=photos]'); await pg.wait_for_timeout(800)
      await pg.click('#phStory'); await pg.wait_for_timeout(1500)
      await pg.screenshot(path=f'/tmp/f5-story-{lg}.png')
      has_vid = await pg.locator('#stVid').count()
      print(lg,'video button:', has_vid)
      if lg=='en' and has_vid:
        res=await pg.evaluate("(async()=>{const S=await import('./js/story.js');const db=await import('./js/db.js');const p=await db.getProject('%s');const v=await S.makeVideo(p);const c=await S.makeCollage(p);return [v.blob.size,v.ext,c.size]})()"%pid)
        print(lg,'video/collage:',res)
      await pg.keyboard.press('Escape')
      # chart
      await pg.goto(U+'#/tools/chart'); await pg.wait_for_timeout(800)
      await pg.set_input_files('#chIn','/home/claude/lk-repo/samples/bunny-1.jpg'); await pg.wait_for_timeout(1500)
      print(lg,'chart:', await pg.inner_text('#chSum'), '| legend', (await pg.inner_text('#chLeg')).replace('\n',' '))
      await pg.screenshot(path=f'/tmp/f5-chart-{lg}.png', full_page=True)
      if lg=='en':
        await pg.click('#chAdd'); await pg.wait_for_timeout(500); await pg.click('.scrim [data-id]'); await pg.wait_for_timeout(2500)
        print(lg,'chart added ->', await pg.evaluate('location.hash'))
      # rounds
      await pg.goto(U+'#/tools/rounds'); await pg.wait_for_timeout(800)
      print(lg,'rounds:', (await pg.inner_text('#rdOut'))[:300].replace('\n',' / '))
      await pg.click('#rdShape [data-k=tube]'); await pg.wait_for_timeout(300)
      print(lg,'tube:', (await pg.inner_text('#rdOut .rz-sum')))
      await pg.screenshot(path=f'/tmp/f5-rounds-{lg}.png', full_page=True)
      # measure
      await pg.goto(U+'#/tools/measure'); await pg.wait_for_timeout(800)
      await pg.click('#msAdd'); await pg.wait_for_timeout(400); await pg.fill('#msName','Ayşe'); await pg.fill('.scrim [data-k=head]','54'); await pg.fill('.scrim [data-k=foot]','23.5'); await pg.fill('#msShoe','37')
      await pg.click('.scrim [data-ok]'); await pg.wait_for_timeout(600)
      print(lg,'people:', (await pg.inner_text('#msList')).replace('\n',' | '))
      await pg.click('#msTab [data-k=foot]'); await pg.wait_for_timeout(200)
      await pg.screenshot(path=f'/tmp/f5-measure-{lg}.png', full_page=True)
      bk=await pg.evaluate("(async()=>{const s=await import('./js/views/settings.js');return 0})()")
      await pg.click('#msTab [data-k=chest]'); await pg.wait_for_timeout(200)
      await pg.goto(U+'#/settings'); await pg.wait_for_timeout(800); await pg.click('#goalRow'); await pg.wait_for_timeout(500)
      await pg.keyboard.press('Escape'); await pg.goto(U+'#/stats'); await pg.wait_for_timeout(800)
      miss=await pg.evaluate("[...(window.__i18nMiss||[])]")
      print(lg,'MISS', len(miss)); open(f'/tmp/miss-{lg}.txt','w').write('\n'.join(sorted(miss)))
      print(lg,'errors:', errs); await c.close()
    await b.close()
asyncio.run(m())
