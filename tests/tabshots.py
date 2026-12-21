import asyncio, sys, os
from playwright.async_api import async_playwright
L = sys.argv[1] if len(sys.argv) > 1 else 'tr'
B = 'http://localhost:8765/index.html'
OUT = f'/home/claude/out/tablet/{L}'; os.makedirs(OUT, exist_ok=True)
async def run():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        c = await b.new_context(viewport={'width': 1280, 'height': 720}, device_scale_factor=1.5, has_touch=True)
        await c.add_init_script(f"""localStorage.setItem('lks-onboarded','true');localStorage.setItem('lks-lang','"{L}"');localStorage.setItem('lks-proPreview','true');localStorage.setItem('lks-demo','true');
          localStorage.setItem('lks-goalRows','30');localStorage.setItem('lks-knock','true');localStorage.setItem('lks-badges-init','true');localStorage.setItem('lks-badges','["row1","row100","row1000","cast","fin1","h10","s7","photo","pattern","goal1"]');
          ['home','counter','list','pattern','tools','stats','steps','settings'].forEach(t=>localStorage.setItem('lks-tour-'+t,'99'));""")
        pg = await c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        async def go(h, w=1400): await pg.goto(B + h); await pg.wait_for_timeout(w)
        async def shot(n):
            await pg.evaluate('window.scrollTo(0,0); document.querySelectorAll("*").forEach(e=>{if(e.scrollTop)e.scrollTop=0})'); await pg.add_style_tag(content='.tip,.rd-tip,.toast,.cele,#wrBan{display:none!important}'); await pg.wait_for_timeout(250)
            await pg.screenshot(path=f'{OUT}/{n}.png')
        def fill(sel, v): return pg.evaluate("([s,v])=>{const e=document.querySelector(s);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}", [sel, v])
        await go('', 3500)
        await pg.evaluate("""(async()=>{const db=await import('./js/db.js');const st=await import('./js/stats.js');const ps=await db.allProjects();
          ps.sort((a,b)=>(b.lastWorkedAt||0)-(a.lastWorkedAt||0));
          for(const [i,p] of ps.entries()){p.sample=false; if(i===0){p.log=p.log||{};p.log[st.dayKey()]={r:22,m:3600000};} await db.putProject(p);} })()""")
        await go('#/home', 2500); await shot('1-home')
        await go('#/library/granny', 1500); await pg.click('#libStart'); await pg.wait_for_timeout(1500)
        h = await pg.evaluate("location.hash"); pid = h.split('/')[2]
        await go('#/project/'+pid, 2000)
        for _ in range(14): await pg.click('#plus'); await pg.wait_for_timeout(60)
        for _ in range(2): await pg.click('#sideNext'); await pg.wait_for_timeout(300)
        await pg.wait_for_timeout(1200); await shot('2-counter-split')
        await pg.emulate_media(color_scheme='dark'); await pg.wait_for_timeout(500); await shot('3-counter-dark'); await pg.emulate_media(color_scheme='light')
        await go('#/library', 2000); await shot('4-library')
        await go('#/library/beanie', 1800); await shot('5-pattern')
        await go('#/tools', 1800); await shot('6-tools')
        await go('#/stats', 1800); await shot('7-stats')
        await go('#/stash', 1800); await shot('8-stash')
        print('errors', errs)
        await b.close()
asyncio.run(run())
