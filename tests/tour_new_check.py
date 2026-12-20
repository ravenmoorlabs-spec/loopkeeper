import asyncio, sys
from playwright.async_api import async_playwright
U='http://localhost:8765/index.html'
L=sys.argv[1:] or 'cs da de es fi fr id it ja ko nb nl pl pt ru sv tr uk zh'.split()
master=open('tools/i18n/master.txt',encoding='utf8').read().split('\n')
async def steps(pg):
    out=[]
    for _ in range(12):
        if not await pg.locator('.tour-card').count(): break
        out.append(await pg.inner_text('.tour-head b')+' | '+await pg.inner_text('.tour-card p'))
        await pg.click('.tour [data-t=next]'); await pg.wait_for_timeout(350)
    return out
async def m():
    async with async_playwright() as p:
        b=await p.chromium.launch(); bad=0
        for lg in L:
            tr=dict(zip(master,open(f'tools/i18n/{lg}.txt',encoding='utf8').read().split('\n')))
            eng=set(k for k,v in tr.items() if k and v and k!=v)
            for mode in ['updater','new']:
                c=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
                pre="localStorage.setItem('lks-tour-home','true');localStorage.setItem('lks-tour-counter','true');" if mode=='updater' else ''
                await c.add_init_script(f"window.__tourTest=true;localStorage.setItem('lks-lang','\"{lg}\"');localStorage.setItem('lks-onboarded','true');sessionStorage.setItem('lks-skip-splash','1');localStorage.setItem('lks-demo','true');{pre}")
                pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
                res={}
                await pg.goto(U+'#/home'); await pg.wait_for_timeout(1800); res['home']=await steps(pg)
                await pg.goto(U+'#/projects'); await pg.wait_for_timeout(1500); res['list']=await steps(pg)
                await pg.click('#cards a >> nth=0'); await pg.wait_for_timeout(1800); res['counter']=await steps(pg)
                await pg.click('.tabs [data-t=pattern]'); await pg.wait_for_timeout(1500); res['pattern']=await steps(pg)
                await pg.goto(U+'#/tools'); await pg.wait_for_timeout(1500); res['tools']=await steps(pg)
                flat=[s for v in res.values() for s in v]
                untr=[s for s in flat if any(part.strip() in eng for part in s.replace(' | ','|').split('|'))]
                bad+=len(untr)+len(errs)
                print(lg, mode, {k:len(v) for k,v in res.items()}, 'untranslated:',untr[:3], errs[:2])

                await c.close()
        print('TOTAL PROBLEMS', bad); await b.close()
asyncio.run(m())
