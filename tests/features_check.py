import asyncio, json
from playwright.async_api import async_playwright
U='http://localhost:8765/index.html'
async def m():
    async with async_playwright() as p:
        b=await p.chromium.launch(); c=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
        await c.add_init_script("localStorage.setItem('lks-onboarded','true');localStorage.setItem('lks-tour-home','true');localStorage.setItem('lks-tour-counter','true');sessionStorage.setItem('lks-skip-splash','1');localStorage.setItem('lks-demo','true');localStorage.setItem('lks-pro',JSON.stringify({plan:'pro_lifetime',sku:'pro_lifetime',dev:true}))")
        pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append('console:'+m.text))
        await pg.goto(U+'#/projects'); await pg.wait_for_timeout(2500)
        print('tag chips:', await pg.locator('#tagF .chip').count())
        if await pg.locator('#tagF .chip').count():
            await pg.click('#tagF .chip >> nth=0'); await pg.wait_for_timeout(300); print(' filtered cards:', await pg.locator('#cards > *').count())
        await pg.click('#cards a >> nth=0'); await pg.wait_for_timeout(1200)
        pid=(await pg.evaluate('location.hash')).split('/')[2]; print('project',pid)
        # keyboard counting
        r0=await pg.text_content('#rows'); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(200); await pg.keyboard.press('PageDown'); await pg.wait_for_timeout(300)
        r1=await pg.text_content('#rows'); await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(300); r2=await pg.text_content('#rows')
        print('keys rows', r0, r1, r2)
        # pattern tab: written pattern
        await pg.click('.tabs [data-t=pattern]'); await pg.wait_for_timeout(600)
        await pg.click('#addWritten'); await pg.wait_for_timeout(300)
        await pg.fill('#wName','Test scarf'); await pg.fill('#wText','Row 1: ch 21\nRow 2: sc across\n\nRow 3: dc across, turn')
        await pg.click('.scrim [data-ok]'); await pg.wait_for_timeout(1200)
        print('steps route', await pg.evaluate('location.hash'), await pg.locator('.st').count(), await pg.text_content('#stInd'))
        rr=await pg.text_content('#stRowsN'); await pg.click('#stNext'); await pg.wait_for_timeout(300); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(300)
        print(' after 2 next:', await pg.text_content('#stInd'), 'rows', rr,'->',await pg.text_content('#stRowsN'))
        await pg.click('#stBack'); await pg.wait_for_timeout(300); print(' back:', await pg.text_content('#stInd'))
        await pg.screenshot(path='/tmp/f-steps.png')
        await pg.goto(U+f'#/project/{pid}/pattern'); await pg.wait_for_timeout(1000)
        print('written card:', await pg.locator('.pat-w').count())
        # link
        await pg.click('#addLink'); await pg.fill('#lUrl','ravelry.com/patterns/library/test'); await pg.fill('#lName','My Ravelry'); await pg.click('.scrim [data-ok]'); await pg.wait_for_timeout(800)
        print('links:', await pg.locator('.pat-l').count(), await pg.get_attribute('.pat-l a.btn','href'))
        await pg.screenshot(path='/tmp/f-pattab.png', full_page=True)
        # reload persistence
        await pg.reload(); await pg.wait_for_timeout(1500); print('after reload links/written:', await pg.locator('.pat-l').count(), await pg.locator('.pat-w').count())
        # finish sheet
        await pg.click('#more'); await pg.wait_for_timeout(300)
        items=await pg.locator('.menu-item').all_inner_texts(); print('menu:', items)
        await pg.click('.menu-item:has-text("Mark as finished")'); await pg.wait_for_timeout(1200)
        print('finish sheet:', await pg.locator('.fin-head').count(), 'yarns', await pg.locator('.fin-y').count())
        await pg.screenshot(path='/tmp/f-finish.png')
        if await pg.locator('[data-done]').count(): await pg.click('[data-done]'); await pg.wait_for_timeout(800)
        # share card render
        ok=await pg.evaluate(f"""(async()=>{{const {{makeCard}}=await import('./js/shareCard.js');const {{getProject}}=await import('./js/db.js');const p=await getProject('{pid}');const b=await makeCard(p);const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;window.__card=await new Promise(r=>{{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(b)}});return b.size}})()""")
        print('card bytes', ok)
        import base64
        d=await pg.evaluate('window.__card'); open('/tmp/f-card.png','wb').write(base64.b64decode(d.split(',')[1]))
        # stitch guide
        await pg.goto(U+'#/tools/stitches'); await pg.wait_for_timeout(1000)
        print('stitches:', await pg.locator('.sg').count()); await pg.click('.sg summary >> nth=0'); await pg.wait_for_timeout(200)
        print(' video href:', (await pg.get_attribute('.sg-vid >> nth=0','href'))[:90])
        await pg.click('#sgk [data-k=c]'); await pg.wait_for_timeout(200); print(' crochet:', await pg.locator('.sg').count())
        # share screen via cache
        await pg.evaluate("""(async()=>{const c=await caches.open('lk-share');const base=new URL('./',location.href).href;
           await c.put(base+'__share/meta', new Response(JSON.stringify({title:'Cozy hat',text:'Check this https://example.com/hat',url:'',files:[]})));})()""")
        await pg.goto(U+'#/share'); await pg.wait_for_timeout(1000)
        print('share screen:', await pg.locator('.sh-p').count(), await pg.inner_text('.sh-what'))
        await pg.screenshot(path='/tmp/f-share.png')
        await pg.click('#shAdd'); await pg.wait_for_timeout(1200); print(' after add:', await pg.evaluate('location.hash'), await pg.locator('.pat-l').count())
        # backup sheet
        await pg.goto(U+'#/settings'); await pg.wait_for_timeout(900); await pg.click('#export'); await pg.wait_for_timeout(300)
        print('backup options:', await pg.locator('[data-to]').count())
        # reader column marker
        await pg.goto(U+'#/projects'); await pg.wait_for_timeout(800)
        print('errors:', errs)
        await b.close()
asyncio.run(m())
