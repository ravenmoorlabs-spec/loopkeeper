import asyncio, sys, re
from playwright.async_api import async_playwright
U='http://localhost:8765/index.html'
L='cs da de es fi fr id it ja ko nb nl pl pt ru sv tr uk zh'.split()
if len(sys.argv)>1: L=sys.argv[1:]
master=open('tools/i18n/master.txt',encoding='utf8').read().split('\n')
JS="""()=>{const out=new Set();const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
while(n=w.nextNode()){const t=n.textContent.trim();if(!t||n.parentElement.closest('[translate=no],script,style,svg'))continue;const cs=getComputedStyle(n.parentElement);if(cs.display==='none'||cs.visibility==='hidden')continue;out.add(t)}
document.querySelectorAll('[placeholder],[aria-label]').forEach(e=>{if(e.closest('[translate=no]'))return;['placeholder','aria-label'].forEach(a=>{const v=e.getAttribute(a);if(v)out.add(v.trim())})});return [...out]}"""
async def m():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for lg in L:
            tr=open(f'tools/i18n/{lg}.txt',encoding='utf8').read().split('\n')
            en2={k:v for k,v in zip(master,tr) if k and v and k!=v}
            c=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
            await c.add_init_script(f"localStorage.setItem('lks-lang','\"{lg}\"');localStorage.setItem('lks-onboarded','true');localStorage.setItem('lks-tour-home','true');localStorage.setItem('lks-tour-counter','true');sessionStorage.setItem('lks-skip-splash','1');localStorage.setItem('lks-demo','true');localStorage.setItem('lks-proPreview','true');localStorage.setItem('lks-tip-reader','true');localStorage.setItem('lks-first-seen','1')")
            pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            seen=set(); bad=set()
            async def grab():
                await pg.wait_for_timeout(500)
                for t in await pg.evaluate(JS):
                    if t in en2: bad.add(t)
                    elif lg in ("ja","zh","ko","ru","uk") and re.search(r"[A-Za-z]{4,}", t) and not re.search(r"Loopkeeper|Google|Drive|PDF|Pro\b|Ravelry|example|Row [12]|http", t): bad.add("?"+t)
            await pg.goto(U+'#/home'); await pg.wait_for_timeout(2200); await grab()
            await pg.goto(U+'#/projects'); await pg.wait_for_timeout(900); await grab()
            await pg.click('#cards a >> nth=0'); await pg.wait_for_timeout(1000)
            pid=(await pg.evaluate('location.hash')).split('/')[2]
            await pg.click('.tabs [data-t=pattern]'); await grab()
            await pg.click('#addLink'); await grab(); await pg.keyboard.press('Escape')
            await pg.click('#addWritten'); await grab()
            await pg.fill('#wText','Row 1\nRow 2'); await pg.click('.scrim [data-ok]'); await pg.wait_for_timeout(900); await grab()
            await pg.click('#stMenu'); await grab(); await pg.keyboard.press('Escape')
            await pg.goto(U+f'#/project/{pid}'); await pg.wait_for_timeout(900)
            await pg.click('#more'); await grab(); await pg.click('.menu-item >> nth=1'); await pg.wait_for_timeout(1000); await grab()
            await pg.keyboard.press('Escape')
            await pg.goto(U+'#/tools'); await grab()
            await pg.goto(U+'#/tools/stitches'); await pg.wait_for_timeout(500)
            for d in await pg.locator('.sg summary').all(): await d.click()
            await grab(); await pg.click('#sgk [data-k=c]'); await pg.wait_for_timeout(200)
            for d in await pg.locator('.sg summary').all(): await d.click()
            await grab()
            await pg.goto(U+'#/settings'); await pg.wait_for_timeout(700); await grab(); await pg.click('#export'); await grab(); await pg.keyboard.press('Escape')
            await pg.evaluate("""(async()=>{const c=await caches.open('lk-share');const base=new URL('./',location.href).href;
               await c.put(base+'__share/meta', new Response(JSON.stringify({title:'X',text:'https://example.com/a',url:'',files:[]})));})()""")
            await pg.goto(U+'#/share'); await pg.wait_for_timeout(800); await grab()
            await pg.goto(U+'#/projects'); await pg.wait_for_timeout(600)
            await pg.click('#cards a >> nth=0'); await pg.wait_for_timeout(800); await pg.click('.tabs [data-t=pattern]'); await pg.wait_for_timeout(400)
            if await pg.locator('.pat a.btn-primary[href*="/pattern/"]').count():
                await pg.click('.pat a.btn-primary[href*="/pattern/"] >> nth=0'); await pg.wait_for_timeout(1500); await pg.click('#menu'); await grab()
            await pg.goto(U+'#/tools/yarnleft'); await pg.wait_for_timeout(700); await grab()
            for k,v in [('w1','100'),('r1','10'),('w2','90'),('r2','20'),('tot','300'),('spare','1'),('ball','50')]: await pg.fill('#'+k,v)
            await grab(); await pg.fill('#w2','101'); await grab(); await pg.fill('#tot','30'); await pg.fill('#w2','90'); await grab()
            await pg.goto(U+'#/tools/resize'); await pg.wait_for_timeout(700); await grab()
            await pg.fill('#rzIn','CO 88 sts'); await grab(); await pg.click('#rzMode [data-m=mult]'); await grab(); await pg.fill('#rzIn','hello'); await grab()
            await pg.fill('#ps',''); await grab()
            await pg.goto(U+'#/settings'); await pg.wait_for_timeout(700); await pg.click('#knock'); await pg.wait_for_timeout(2200); await grab()
            print(lg, 'untranslated:', sorted(bad), errs[:2])
            await c.close()
        await b.close()
asyncio.run(m())
