import asyncio, sys
sys.path.insert(0,'/home/claude/tools')
from native_mock_check import MOCK
from playwright.async_api import async_playwright
L=sys.argv[1:] or 'cs da de es fi fr id it ja ko nb nl pl pt ru sv tr uk zh'.split()
master=open('tools/i18n/master.txt',encoding='utf8').read().split('\n')
async def m():
    async with async_playwright() as p:
        b=await p.chromium.launch(); bad=0
        for lg in L:
            tr=dict(zip(master,open(f'tools/i18n/{lg}.txt',encoding='utf8').read().split('\n'))); eng={k for k,v in tr.items() if k and v and k!=v}
            c=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
            await c.add_init_script(MOCK)
            await c.add_init_script(f"window.__tourTest=true;localStorage.setItem('lks-lang','\"{lg}\"');localStorage.setItem('lks-onboarded','true');sessionStorage.setItem('lks-skip-splash','1');localStorage.setItem('lks-demo','true');localStorage.setItem('lks-tour-home','2');localStorage.setItem('lks-tour-counter','2');localStorage.setItem('lks-tour-list','1');localStorage.setItem('lks-tour-pattern','1')")
            pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            texts=[]
            await pg.goto('http://localhost:8765/index.html#/home'); await pg.wait_for_timeout(2200)
            for _ in range(4):
                if not await pg.locator('.tour-card').count(): break
                texts.append(await pg.inner_text('.tour-card')); await pg.click('.tour [data-t=next]'); await pg.wait_for_timeout(300)
            await pg.goto('http://localhost:8765/index.html#/projects'); await pg.wait_for_timeout(800); await pg.click('#cards a >> nth=0'); await pg.wait_for_timeout(1800)
            for _ in range(4):
                if not await pg.locator('.tour-card').count(): break
                texts.append(await pg.inner_text('.tour-card')); await pg.click('.tour [data-t=next]'); await pg.wait_for_timeout(300)
            await pg.goto('http://localhost:8765/index.html#/settings'); await pg.wait_for_timeout(900)
            texts.append(await pg.inner_text('body'))
            calls=await pg.evaluate("JSON.stringify(window.__calls.filter(c=>c[0]==='counterUpdate').at(-1)?.[1])")
            lines=[l.strip() for t in texts for l in t.split('\n') if l.strip()]
            untr=[l for l in lines if l in eng]
            bad+=len(untr)+len(errs)
            print(lg, 'tour steps:', len(texts)-1, 'untranslated:', untr[:4], errs[:1], '| widget labels:', calls[-110:] if calls else None)
            await c.close()
        print('TOTAL', bad); await b.close()
asyncio.run(m())
