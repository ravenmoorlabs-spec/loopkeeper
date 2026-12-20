import asyncio, sys
from playwright.async_api import async_playwright
U='http://localhost:8765/index.html'
L=sys.argv[1:] or ['tr']
SEED="""(async()=>{const db=await import('./js/db.js');const m=await import('./js/model.js');const st=await import('./js/stats.js');
 const p=m.newProject({name:'Mavi hırka',craft:'knit',status:'active',dueDate:new Date(Date.now()+20*864e5).toISOString().slice(0,10)});
 p.counter.goal=200;p.counter.rows=60;p.log={};const d=new Date();
 for(let i=0;i<40;i++){const x=new Date(d);x.setDate(x.getDate()-i);if(i%2==0)p.log[st.dayKey(x)]={r:6+i%5,m:(25+i)*60000};}
 p.lastWorkedAt=Date.now();p.startDate=new Date(Date.now()-60*864e5).toISOString().slice(0,10);
 p.written={name:'Hırka',text:'Row 1: K2tog, yo, ssk, k5, p2, rep to end.\\nRow 2: Purl.\\nBO all sts knitwise.',steps:['Row 1: K2tog, yo, ssk, k5, p2, rep to end.','Row 2: Purl.','BO all sts knitwise.'],at:0,rows:true};
 const q=m.newProject({name:'Atkı',craft:'crochet',status:'done',finishDate:new Date().toISOString().slice(0,10)});q.log={};q.log[st.dayKey(new Date(Date.now()-3*864e5))]={r:40,m:7200000};
 await db.putProject(p);await db.putProject(q);return p.id})()"""
async def m():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for lg in L:
            c=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
            await c.add_init_script(f"localStorage.setItem('lks-lang','\"{lg}\"');localStorage.setItem('lks-onboarded','true');sessionStorage.setItem('lks-skip-splash','1');['home','counter','list','pattern','tools','stats','steps','settings'].forEach(t=>localStorage.setItem('lks-tour-'+t,'9'))")
            pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto(U+'#/home'); await pg.wait_for_timeout(1500)
            pid=await pg.evaluate(SEED)
            await pg.goto(U+f'#/project/{pid}'); await pg.wait_for_timeout(1500)
            print(lg,'forecast:', await pg.inner_text('#forecast') if await pg.locator('#forecast:not([hidden])').count() else None)
            await pg.screenshot(path=f'/tmp/h-counter-{lg}.png')
            await pg.goto(U+f'#/project/{pid}/steps'); await pg.wait_for_timeout(1200)
            print(lg,'steps:', [t.replace('\n',' / ') for t in await pg.locator('.st-t').all_inner_texts()])
            await pg.screenshot(path=f'/tmp/h-steps-{lg}.png')
            await pg.goto(U+'#/tools/translate'); await pg.wait_for_timeout(800)
            await pg.fill('#trIn','Rnd 2: 2 sc in each st around (12 sts).\nFasten off and weave in ends.'); await pg.wait_for_timeout(600)
            print(lg,'tool:', (await pg.inner_text('#trOut')).replace('\n',' / '))
            await pg.goto(U+'#/stats'); await pg.wait_for_timeout(1000)
            print(lg,'stats link:', await pg.inner_text('.wr-link') if await pg.locator('.wr-link').count() else None)
            await pg.goto(U+'#/home'); await pg.wait_for_timeout(1000)
            print(lg,'home banner:', (await pg.inner_text('#wrBan')).replace('\n',' / ') if await pg.locator('#wrBan').count() else None)
            await pg.goto(U+'#/wrapped'); await pg.wait_for_timeout(1200)
            print(lg,'wrapped:', (await pg.inner_text('.wr')).replace('\n',' | ')[:400])
            await pg.screenshot(path=f'/tmp/h-wrapped-{lg}.png', full_page=True)
            print(lg,'errors:', errs)
            await c.close()
        await b.close()
asyncio.run(m())
