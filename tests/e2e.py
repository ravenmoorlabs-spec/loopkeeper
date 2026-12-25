"""Loopkeeper end-to-end and adversarial test suite.
Run: python3 e2e.py [filter]   (server must be serving the repo on :8765)
Every test gets a fresh browser context (empty storage)."""
import asyncio, json, json, sys, re, base64, os, traceback
from playwright.async_api import async_playwright

B = 'http://localhost:8765/index.html'
EXT = 'http://lk.test:8765/index.html'          # same app on a non-dev hostname
RESULTS = []
SHOTS = '/tmp/e2e'
os.makedirs(SHOTS, exist_ok=True)
JPG = '/tmp/shots/yarn.jpg'
PDF = '/home/claude/lk-repo/samples/granny-square-pattern.pdf'

INIT = """
window.__csp = []; window.__errs = [];
document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
"""

MISS = set()
class Ctx:
    def __init__(self, browser, onboarded=True, pro=False, size=(390, 844), scheme='light', host=B, offline_ok=False, demo=True):
        self.demo = demo
        self.browser, self.onboarded, self.pro, self.size, self.scheme, self.host = browser, onboarded, pro, size, scheme, host
        self.errors, self.external = [], []
    async def __aenter__(self):
        self.ctx = await self.browser.new_context(viewport={'width': self.size[0], 'height': self.size[1]}, device_scale_factor=2,
                                                  is_mobile=True, has_touch=True, color_scheme=self.scheme, accept_downloads=True)
        init = INIT
        if self.onboarded: init += "localStorage.setItem('lks-onboarded','true');"
        if self.pro: init += "localStorage.setItem('lks-proPreview','true');"
        if self.demo: init += "if(!sessionStorage.getItem('nodemo'))localStorage.setItem('lks-demo','true');"
        if os.environ.get('UILANG'): init += "localStorage.setItem('lks-lang','\"%s\"');" % os.environ['UILANG']
        if os.environ.get('COLLECT'): init += "localStorage.setItem('lks-i18nCollect','1');"
        await self.ctx.add_init_script(init)
        self.pg = await self.ctx.new_page()
        self.pg.on('console', lambda m: MISS.add(m.text[9:]) if m.text.startswith('I18NMISS ') else None)
        self.pg.on('pageerror', lambda e: self.errors.append('PAGEERROR ' + str(e)))
        self.pg.on('console', lambda m: self.errors.append('CONSOLE ' + m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        def req(r):
            u = r.url
            if not (u.startswith('http://localhost') or u.startswith('http://lk.test') or u.startswith('data:') or u.startswith('blob:')):
                self.external.append(u)
        self.pg.on('request', req)
        return self
    async def __aexit__(self, *a):
        await self.ctx.close()
    async def go(self, h='', wait=600):
        await self.pg.goto(self.host + h); await self.pg.wait_for_timeout(wait)
    async def boot(self):
        await self.go('', 3500)
    async def text(self, sel): return (await self.pg.text_content(sel) or '').strip()
    async def count(self, sel): return await self.pg.locator(sel).count()
    async def hash(self): return await self.pg.evaluate('location.hash')
    async def csp(self): return await self.pg.evaluate('window.__csp')
    async def shot(self, name): await self.pg.screenshot(path=f'{SHOTS}/{name}.png')
    async def open_project(self, name):
        await self.go('#/projects', 700)
        await self.pg.fill('#q', name); await self.pg.wait_for_timeout(250)
        await self.pg.click('.pcard'); await self.pg.wait_for_selector('#plus, .tap', timeout=5000)
    async def new_project(self, name, extra=None):
        await self.go('#/new', 600)
        if '#/pro' in await self.hash(): return False
        await self.pg.fill('[name=name]', name)
        if extra: await extra(self.pg)
        await self.pg.click('#save'); await self.pg.wait_for_selector('#plus', timeout=5000)
        return True

def check(cond, msg):
    if not cond: raise AssertionError(msg)

TESTS = []
def test(fn): TESTS.append(fn); return fn

# ------------------------------------------------------------------ ONBOARDING / HOME
@test
async def onboarding(b):
    async with Ctx(b, onboarded=False) as c:
        await c.go('', 1500)
        check('#/welcome' in await c.hash(), 'welcome not shown on first run')
        for _ in range(5): await c.pg.click('#next'); await c.pg.wait_for_timeout(700)
        check('Get started' in await c.text('#next'), 'last slide button')
        await c.pg.click('#next'); await c.pg.wait_for_selector('.home', timeout=5000)
        await c.pg.reload(); await c.pg.wait_for_timeout(1500)
        check('#/welcome' not in await c.hash(), 'welcome shown again after finishing')
        return c.errors

@test
async def home_dashboard(b):
    async with Ctx(b) as c:
        await c.boot(); await c.go('#/home', 1200)
        check(await c.count('.kpi') == 3, 'home KPIs')
        check(await c.count('.bars .bar') == 7, '7-day chart bars')
        r0 = int(await c.text('.cont-num'))
        await c.pg.click('#quickRow'); await c.pg.wait_for_timeout(600)
        check(int(await c.text('.cont-num')) == r0 + 1, 'quick +Row on home')
        await c.pg.click('[data-m=m]'); await c.pg.wait_for_timeout(200)
        await c.shot('home')
        return c.errors

@test
async def fresh_install_empty(b):
    """A real first launch has no sample data: no projects, no yarn, every counter at 0."""
    async with Ctx(b, demo=False) as c:
        await c.boot(); await c.go('#/home', 1200)
        check(await c.count('.start-card') == 1, 'empty home shows start card')
        nums = [ (await c.pg.locator('.kpi b').nth(i).text_content() or '') for i in range(await c.pg.locator('.kpi b').count()) ]
        check(all(re.match(r'^\s*0', n) for n in nums), 'KPIs not zero: %r' % nums)
        await c.go('#/projects', 900); check(await c.count('.pcard') == 0, 'projects not empty')
        await c.go('#/stash', 900); check(await c.count('.ycard') == 0, 'stash not empty')
        n = await c.pg.evaluate("new Promise(r=>{const q=indexedDB.open('loopkeeper-studio');q.onsuccess=()=>{const db=q.result;const t=db.transaction(['projects','yarns']);let n=0,k=0;for(const st of ['projects','yarns']){const s=t.objectStore(st).count();s.onsuccess=()=>{n+=s.result;if(++k==2)r(n)}}}})")
        check(n == 0, 'db not empty: %s' % n)
        return c.errors

@test
async def try_sample_project(b):
    """Empty home offers an optional sample project; it opens with counters at zero and doesn't use the free slot."""
    async with Ctx(b, demo=False) as c:
        await c.boot(); await c.go('#/home', 1200)
        await c.pg.click('#trySample'); await c.pg.wait_for_selector('#plus', timeout=8000); await c.pg.wait_for_timeout(1500)
        check('#/project/' in c.pg.url, 'did not open project: ' + c.pg.url)
        rows = (await c.pg.locator('#rows').first.text_content() or '').strip() if await c.pg.locator('#rows').count() else '0'
        check(rows.startswith('0'), 'sample rows not zero: %r' % rows)
        p = await c.pg.evaluate("(async()=>{const m=await import('./js/db.js');const ps=await m.allProjects();return ps.map(p=>({s:p.sample,r:p.counter.rows,ph:p.photoIds.length,pat:(p.patterns||[]).length}))})()")
        check(len(p) == 1 and p[0]['s'] and p[0]['r'] == 0, 'bad sample: %r' % p)
        check(p[0]['ph'] >= 1 and p[0]['pat'] == 1, 'sample photos/pattern missing: %r' % p)
        await c.go('#/home', 1200)
        nums = [ (await c.pg.locator('.kpi b').nth(i).text_content() or '') for i in range(await c.pg.locator('.kpi b').count()) ]
        check(all(re.match(r'^\s*0', n) for n in nums), 'KPIs not zero after sample: %r' % nums)
        check(await c.pg.evaluate("(async()=>{const m=await import('./js/pro.js');return m.canAddProject()})()"), 'sample used the free project slot')
        return c.errors

@test
async def guided_tour(b):
    """First run shows the home tour, it can be stepped through and finishes once; the counter tour runs on the first project."""
    async with Ctx(b, demo=False) as c:
        await c.pg.add_init_script("window.__tourTest = true")
        await c.boot(); await c.go('#/home', 600)
        await c.pg.wait_for_selector('.tour-card', timeout=6000)
        pages, n = set(), 0
        while await c.count('.tour') and n < 60:
            for _ in range(60):
                if not await c.pg.evaluate("!!document.querySelector('.tour.busy')"): break
                await c.pg.wait_for_timeout(100)
            if not await c.count('.tour'): break
            pages.add((await c.hash()).split('/')[1] if '/' in await c.hash() else '')
            await c.pg.click('.tour-card [data-t=next]'); await c.pg.wait_for_timeout(450); n += 1
        check(8 <= n <= 12, 'grand tour steps: %d' % n)
        check({'home', 'project', 'tools', 'settings'} <= pages, 'tour did not visit pages: %r' % pages)
        check(await c.count('.tour') == 0, 'tour did not close')
        check(await c.pg.evaluate("localStorage.getItem('lks-tour-home')") not in (None, 'false', '0'), 'home tour not saved')
        check(await c.pg.evaluate("(async()=>{const m=await import('./js/db.js');return (await m.allProjects()).length})()") == 0, 'tour sample project left behind')
        await c.pg.reload(); await c.pg.wait_for_timeout(2500)
        check(await c.count('.tour') == 0, 'home tour shown twice')
        await c.pg.evaluate("localStorage.setItem('lks-tour-counter','false')")
        await c.pg.click('#trySample'); await c.pg.wait_for_selector('#plus', timeout=8000)
        await c.pg.wait_for_selector('.tour-card', timeout=6000)
        t = (await c.pg.locator('.tour-card b').first.text_content()).strip()
        check(t == 'Count a row', 'counter tour first step: %r' % t)
        await c.pg.click('.tour-card [data-t=skip]'); await c.pg.wait_for_timeout(400)
        check(await c.count('.tour') == 0 and await c.pg.evaluate("localStorage.getItem('lks-tour-counter')") not in (None, 'false', '0'), 'skip did not end counter tour')
        return c.errors

@test
async def legacy_samples_cleared(b):
    """Testers who installed an older version get the old sample data removed once."""
    async with Ctx(b) as c:
        await c.boot(); await c.go('#/projects', 900)
        check(await c.count('.pcard') == 4, 'demo samples seeded')
        await c.pg.evaluate("sessionStorage.setItem('nodemo','1');localStorage.removeItem('lks-demo')")
        await c.pg.reload(); await c.pg.wait_for_timeout(2500)
        await c.go('#/projects', 900); check(await c.count('.pcard') == 0, 'old samples not cleared')
        await c.go('#/stash', 900); check(await c.count('.ycard') == 0, 'old sample yarn not cleared')
        return c.errors

@test
async def no_long_press_menu(b):
    """Long-pressing links/buttons must not open the browser's link menu; text fields still work."""
    async with Ctx(b) as c:
        await c.boot(); await c.go('#/home', 1000)
        r = await c.pg.evaluate("""() => {
          const out = {};
          const a = document.querySelector('a[href], button');
          out.callout = getComputedStyle(a).webkitTouchCallout;
          const ev = new MouseEvent('contextmenu', {bubbles:true, cancelable:true});
          a.dispatchEvent(ev); out.blocked = ev.defaultPrevented;
          const i = document.createElement('textarea'); document.body.appendChild(i);
          const ev2 = new MouseEvent('contextmenu', {bubbles:true, cancelable:true});
          i.dispatchEvent(ev2); out.inputBlocked = ev2.defaultPrevented; i.remove();
          out.imgDrag = [...document.querySelectorAll('img')].every(x => getComputedStyle(x).webkitUserDrag === 'none' || x.draggable === false);
          return out; }""")
        check(r['blocked'], 'contextmenu not blocked on links/buttons')
        check(not r['inputBlocked'], 'contextmenu blocked in text field')
        check(r['callout'] in ('none', None), 'touch callout not disabled: %r' % r['callout'])
        return c.errors

# ------------------------------------------------------------------ PROJECTS
@test
async def projects_list(b):
    async with Ctx(b) as c:
        await c.boot(); await c.go('#/projects', 900)
        check(await c.count('.pcard.g') == 4, 'grid shows 4 samples')
        await c.pg.click('#viewBtn'); await c.pg.wait_for_timeout(300)
        check(await c.count('.pcard.l') == 4, 'list view')
        await c.pg.reload(); await c.pg.wait_for_timeout(900)
        check(await c.count('.pcard.l') == 4, 'list view remembered')
        await c.pg.fill('#q', 'beanie'); await c.pg.wait_for_timeout(250)
        check(await c.count('.pcard') == 1, 'search')
        await c.pg.fill('#q', ''); await c.pg.click('[data-f=done]'); await c.pg.wait_for_timeout(250)
        check(await c.count('.pcard') == 1, 'filter finished')
        return c.errors

@test
async def project_crud(b):
    async with Ctx(b) as c:
        await c.boot(); await c.go('#/new')
        await c.pg.click('#save'); await c.pg.wait_for_timeout(200)
        check(await c.pg.is_visible('#nameErr'), 'empty name error shown')
        await c.pg.fill('[name=name]', 'Test shawl'); await c.pg.click('#craft [data-v=knit]'); await c.pg.fill('[name=goal]', '1000000000')
        await c.pg.fill('[name=tags]', 'gift, Gift, lace'); await c.pg.click('#save'); await c.pg.wait_for_selector('#plus')
        check('Test shawl' in await c.text('.hero-title h1'), 'created')
        check('99999' in await c.text('#goalLine'), 'goal clamped to 99999: ' + await c.text('#goalLine'))
        # edit -> finished
        await c.pg.click('a[aria-label="Edit project"]'); await c.pg.wait_for_selector('#f')
        await c.pg.fill('[name=name]', 'Test shawl 2'); await c.pg.click('#status [data-v=done]'); await c.pg.click('#save'); await c.pg.wait_for_selector('#plus')
        check('Finished' in await c.text('.hero-title'), 'status finished')
        await c.pg.click('[data-t=details]'); await c.pg.wait_for_timeout(300)
        check('—' not in (await c.text('.dl')).split('Finished')[1][:20], 'finish date set')
        check('gift, lace' in await c.text('.dl'), 'tags deduped')
        # duplicate & delete
        await c.pg.click('#more'); await c.pg.click('text=Duplicate'); await c.pg.wait_for_timeout(700)
        check('(copy)' in await c.text('.hero-title h1'), 'duplicate')
        await c.pg.click('#more'); await c.pg.click('text=Delete project'); await c.pg.click('[data-ok]'); await c.pg.wait_for_timeout(700)
        check('#/projects' in await c.hash(), 'deleted -> list')
        return c.errors

# ------------------------------------------------------------------ COUNTER
@test
async def counter_flows(b):
    async with Ctx(b, pro=True) as c:
        await c.boot(); await c.open_project('Granny')
        rows = lambda: c.text('#rows')
        check(await rows() == '18', 'start 18')
        await c.pg.click('#plus'); await c.pg.click('#plus'); await c.pg.wait_for_timeout(200)
        check(await rows() == '20', '+2')
        check('Change colour' in await c.text('#alert'), 'reminder at row 20')
        check('row 24' in await c.text('#next'), 'next reminder 24')
        await c.pg.click('#minus'); check(await rows() == '19', '-1')
        await c.pg.click('#undo'); check(await rows() == '20', 'undo')
        await c.pg.click('#reset'); await c.pg.click('[data-ok]'); await c.pg.wait_for_timeout(200)
        check(await rows() == '0', 'reset')
        await c.pg.click('#undo'); check(await rows() == '20', 'undo reset')
        await c.pg.click('#setRows'); await c.pg.fill('.sheet input', '30'); await c.pg.click('[data-ok]'); await c.pg.wait_for_timeout(200)
        check(await rows() == '30', 'set rows')
        await c.pg.click('#stPlus'); await c.pg.click('#stPlus'); check(await c.text('#st') == '2', 'stitches')
        await c.pg.click('#plus'); check(await c.text('#st') == '0', 'stitches reset on new row')
        await c.pg.click('#timerBtn'); await c.pg.wait_for_timeout(2300); await c.pg.click('#timerBtn')
        # add repeat counter linked
        await c.pg.click('#addCounter'); await c.pg.fill('#cName', 'Rep'); await c.pg.click('#cMode [data-v=repeat]'); await c.pg.fill('#cSize', '3')
        await c.pg.click('label:has(#cLinked)'); await c.pg.click('[data-ok]'); await c.pg.wait_for_timeout(300)
        for _ in range(4): await c.pg.click('#plus')
        txt = await c.text('#counters')
        check('Rep' in txt and '1 of 3 · 1 repeat done' in txt, 'repeat counter wraps: ' + txt)
        await c.pg.wait_for_timeout(400); await c.pg.reload(); await c.pg.wait_for_selector('#plus'); await c.pg.wait_for_timeout(300)
        check(await rows() == '35', 'persisted rows after reload: ' + await rows())
        await c.shot('counter')
        return c.errors

@test
async def focus_and_voice(b):
    fake_sr = '''
    window.__srSay = [];
    class FakeSR { constructor(){ this.continuous=false; } start(){ const say = window.__srSay.shift();
        setTimeout(() => { if (say) this.onresult && this.onresult({resultIndex:0, results:[Object.assign([{transcript:say}], {isFinal:true})]}); this.onend && this.onend(); }, 150); }
      stop(){} }
    window.webkitSpeechRecognition = FakeSR; window.SpeechRecognition = FakeSR;'''
    async with Ctx(b, pro=True) as c:
        await c.ctx.add_init_script(fake_sr)
        await c.boot(); await c.open_project('Granny')
        await c.pg.click('#focusBtn'); await c.pg.wait_for_selector('.focus')
        for _ in range(3): await c.pg.click('#foTap')
        check(await c.text('#foNum') == '21', 'focus taps counted: ' + await c.text('#foNum'))
        await c.pg.click('#foUndo'); check(await c.text('#foNum') == '20', 'focus undo')
        check('Change colour' in await c.text('#foAlert'), 'reminder in focus mode')
        await c.shot('focus')
        await c.pg.evaluate("window.__srSay.push('next row', 'next', 'undo')")
        await c.pg.click('#foMic'); await c.pg.wait_for_timeout(1500)
        check(await c.text('#foNum') == '21', 'voice next/next/undo: ' + await c.text('#foNum'))
        await c.pg.click('#foMic'); await c.pg.click('#foClose'); await c.pg.wait_for_timeout(300)
        check(await c.text('#rows') == '21', 'counter tab updated after focus')
    async with Ctx(b) as c:      # free user -> voice counting is free (no paywall)
        await c.boot(); await c.open_project('Granny'); await c.pg.click('#micBtn'); await c.pg.wait_for_timeout(400)
        check(not (await c.hash()).startswith('#/pro/') and await c.hash() != '#/pro', 'voice should be free: ' + await c.hash())
        return c.errors

# ------------------------------------------------------------------ PHOTOS & NOTES
@test
async def photos_notes(b):
    async with Ctx(b) as c:
        await c.boot(); ok = await c.new_project('Photo test')
        await c.pg.click('[data-t=photos]'); await c.pg.set_input_files('#phIn', JPG); await c.pg.wait_for_timeout(1500)
        check(await c.count('.ph') == 1, 'photo added')
        check(await c.count('#hero > img') == 1, 'became cover')
        # non-image is rejected
        await c.pg.set_input_files('#phIn', {'name': 'x.txt', 'mimeType': 'text/plain', 'buffer': b'hello'}); await c.pg.wait_for_timeout(800)
        check(await c.count('.ph') == 1, 'text file rejected as photo')
        await c.pg.click('.ph'); await c.pg.click('[data-del]'); await c.pg.click('[data-ok]'); await c.pg.wait_for_timeout(600)
        check(await c.count('.ph') == 0, 'photo deleted')
        await c.pg.click('[data-t=notes]'); await c.pg.fill('#notes', 'hello notes'); await c.pg.wait_for_timeout(900)
        await c.pg.reload(); await c.pg.wait_for_selector('#plus'); await c.pg.click('[data-t=notes]')
        check(await c.pg.input_value('#notes') == 'hello notes', 'notes persisted')
        return c.errors

# ------------------------------------------------------------------ PATTERN READER
@test
async def pattern_reader(b):
    async with Ctx(b) as c:
        await c.boot(); await c.open_project('Granny'); await c.pg.click('[data-t=pattern]'); await c.pg.wait_for_timeout(700)
        check(await c.count('.pat') == 1, 'sample pattern listed')
        await c.pg.click('.pat .btn-primary'); await c.pg.wait_for_selector('.rd-page canvas', timeout=8000); await c.pg.wait_for_timeout(2000)
        check(await c.count('.rd-page') == 2, '2 pages')
        w = await c.pg.evaluate("document.querySelector('.rd-page canvas').width")
        check(w > 100, 'canvas rendered')
        y0 = await c.pg.evaluate("document.querySelector('.rd-band').offsetTop")
        await c.pg.click('#plus'); await c.pg.wait_for_timeout(400)
        y1 = await c.pg.evaluate("document.querySelector('.rd-band').offsetTop")
        check(y1 > y0, 'highlighter follows row')
        await c.pg.click('#noteBtn'); box = await c.pg.locator('.rd-page >> nth=0').bounding_box()
        await c.pg.mouse.click(box['x'] + 100, box['y'] + 200); await c.pg.fill('.sheet textarea', 'note!'); await c.pg.click('[data-ok]'); await c.pg.wait_for_timeout(300)
        check(await c.count('.rd-pin') == 2, 'note added')
        await c.pg.click('#zoomIn'); await c.pg.wait_for_timeout(800)
        await c.shot('reader')
        await c.pg.reload(); await c.pg.wait_for_selector('.rd-page'); await c.pg.wait_for_timeout(1200)
        check(await c.count('.rd-pin') == 2, 'notes persist')
        # free limit: own pattern 1 ok, 2nd -> paywall ; wrong file type rejected
        ok = await c.new_project('Own')
        await c.pg.click('[data-t=pattern]'); await c.pg.wait_for_timeout(300)
        await c.pg.set_input_files('#patIn', {'name': 'evil.html', 'mimeType': 'text/html', 'buffer': b'<script>alert(1)</script>'}); await c.pg.wait_for_timeout(800)
        check(await c.count('.pat') == 0, 'html file rejected as pattern')
        await c.pg.set_input_files('#patIn', JPG); await c.pg.wait_for_selector('.rd-page img', timeout=8000)
        await c.pg.click('.rd-bar a'); await c.pg.wait_for_timeout(700)
        await c.pg.click('.pat-add'); await c.pg.wait_for_timeout(700)
        check('#/pro' in await c.hash(), '2nd pattern needs Pro')
        return c.errors

# ------------------------------------------------------------------ STASH
@test
async def stash(b):
    async with Ctx(b) as c:
        await c.boot(); await c.go('#/stash', 900)
        check(await c.count('.ycard') == 6, '6 sample yarns')
        await c.pg.fill('#q', 'cotton'); await c.pg.wait_for_timeout(200); check(await c.count('.ycard') == 2, 'search yarn')
        await c.go('#/stash/new'); await c.pg.click('#save'); await c.pg.wait_for_timeout(200)
        check(await c.pg.is_visible('#nameErr'), 'yarn validation')
        await c.pg.fill('[name=brand]', 'Test'); await c.pg.fill('[name=skeins]', '2'); await c.pg.fill('[name=len]', '100')
        await c.pg.click('#save'); await c.pg.wait_for_selector('.qty')
        check(await c.text('.qty-num b') == '2', 'created with 2 skeins')
        await c.pg.click('#inc'); check(await c.text('.qty-num b') == '3', 'inc')
        await c.pg.click('#dec'); check(await c.text('.qty-num b') == '2.5', 'dec half')
        await c.pg.click('#use'); await c.pg.fill('#sk', '1'); await c.pg.click('[data-ok]'); await c.pg.wait_for_timeout(400)
        check(await c.count('[data-rm]') == 1, 'allocated')
        await c.pg.click('[data-rm]'); await c.pg.wait_for_timeout(300); check(await c.count('[data-rm]') == 0, 'released')
        await c.pg.evaluate("localStorage.setItem('lks-units','\"imperial\"')"); await c.go('#/stash', 700)
        check('yd' in await c.text('.summary'), 'imperial units')
        return c.errors

# ------------------------------------------------------------------ TOOLS & STATS
@test
async def tools_free_and_pro(b):
    async with Ctx(b) as c:
        await c.boot()
        for t in ['sizes', 'convert', 'terms']:
            await c.go('#/tools/' + t, 400); check('#/pro' not in await c.hash(), f'{t} free')
        for t in ['gauge', 'spread', 'substitute']:
            await c.go('#/tools/' + t, 400); check('#/pro' in await c.hash(), f'{t} locked')
        await c.go('#/stats', 600); await c.pg.click('[data-p=year]'); await c.pg.wait_for_timeout(300)
        check('#/pro' in await c.hash(), 'stats year locked')
    async with Ctx(b, pro=True) as c:
        await c.boot()
        await c.go('#/tools/spread'); await c.pg.fill('#cur', '80'); await c.pg.fill('#tgt', '72'); await c.pg.wait_for_timeout(200)
        check('Decrease 8' in await c.text('#r'), 'spread decrease')
        await c.go('#/tools/gauge'); check('110' in await c.text('#r1'), 'gauge 22/10cm x 50cm = 110')
        await c.go('#/tools/substitute'); check('8' in await c.text('#r'), 'substitute 8 skeins')
        for p in ['week', 'month', 'year', 'all']:
            await c.go('#/stats', 500); await c.pg.click(f'[data-p={p}]'); await c.pg.wait_for_timeout(300)
            check(await c.count('#bars .bar') > 0, f'stats {p} bars')
        return c.errors

@test
async def glossary_palette_shop(b):
    async with Ctx(b, pro=True) as c:
        await c.boot(); await c.go('#/tools/glossary', 600)
        n_all = await c.count('.gl-row'); await c.pg.fill('#gq', 'k2tog'); await c.pg.wait_for_timeout(200)
        check(await c.count('.gl-row') == 1 and n_all > 50, f'glossary search ({n_all})')
        check(await c.count('.sym') >= 10, 'chart symbols')
        await c.go('#/tools/palette', 500); await c.pg.set_input_files('#pin', JPG); await c.pg.wait_for_selector('.pal-row', timeout=8000)
        check(await c.count('.pal-row') >= 2, 'palette colours')
        hexv = await c.pg.get_attribute('[data-yarn]', 'data-yarn'); await c.pg.click('[data-yarn]'); await c.pg.wait_for_selector('#f')
        check(await c.pg.input_value('#cc') == hexv, 'palette colour carried to yarn form')
        await c.shot('palette-form')
        await c.go('#/stash/shop', 500); await c.pg.fill('#txt', 'Blue DK x3'); await c.pg.press('#txt', 'Enter'); await c.pg.wait_for_timeout(200)
        check(await c.count('.shop-row') == 1, 'shop add')
        await c.pg.click('.shop-row'); await c.pg.wait_for_timeout(200); check(await c.count('.shop-row.done') == 1, 'shop check')
        await c.pg.click('#clear'); await c.pg.wait_for_timeout(200); check(await c.count('.shop-row') == 0, 'shop clear')
        await c.go('#/stash', 600); await c.pg.click('.ycard'); await c.pg.wait_for_selector('.qty'); await c.pg.click('#more'); await c.pg.click('text=Add to shopping list')
        await c.go('#/stash', 500); check('1' in await c.text('.cart'), 'cart badge')
    async with Ctx(b) as c:
        await c.boot(); await c.go('#/tools/palette', 500); check('#/pro' in await c.hash(), 'palette is Pro')
        await c.go('#/tools/glossary', 500); check('#/pro' not in await c.hash(), 'glossary free')
        return c.errors

@test
async def parts_and_drawing(b):
    async with Ctx(b, pro=True) as c:
        await c.boot(); await c.new_project('Bunny')
        await c.pg.click('#addCounter'); await c.pg.fill('#cName', 'Ear'); await c.pg.click('#cMode [data-v=part]')
        check(not await c.pg.is_hidden('#sizeF'), 'parts size field'); await c.pg.fill('#cSize', '2'); await c.pg.click('.sheet [data-ok]'); await c.pg.wait_for_timeout(300)
        for _ in range(3): await c.pg.click('.ccard [data-act=plus]')
        check('piece 1 of 2' in await c.text('.ccard'), 'part label')
        await c.pg.click('[data-act=piece]'); await c.pg.wait_for_timeout(200)
        check('piece 2 of 2' in await c.text('.ccard') and (await c.text('.ccard-val b')).strip() == '0', 'piece advance resets rows')
        await c.pg.click('[data-act=piece]'); await c.pg.wait_for_timeout(200)
        check('all 2 pieces done' in await c.text('.ccard') and await c.count('[data-act=piece]') == 0, 'all pieces done')
        await c.pg.click('#undo'); await c.pg.wait_for_timeout(200); check('piece 2 of 2' in await c.text('.ccard'), 'undo piece')
        # drawing
        await c.go('#/projects', 500); await c.open_project('Granny'); await c.pg.click('[data-t=pattern]'); await c.pg.wait_for_timeout(600)
        await c.pg.click('.pat .btn-primary'); await c.pg.wait_for_selector('.rd-page canvas', timeout=8000); await c.pg.wait_for_timeout(1500)
        await c.pg.click('[data-tip-close]'); await c.pg.evaluate("document.querySelector('#scroll').scrollTop=0"); await c.pg.wait_for_timeout(300)
        await c.pg.click('#drawBtn'); box = await c.pg.locator('.rd-page >> nth=0').bounding_box()
        await c.pg.mouse.move(box['x'] + 60, box['y'] + 150); await c.pg.mouse.down()
        for i in range(10): await c.pg.mouse.move(box['x'] + 60 + i * 15, box['y'] + 150 + i * 4)
        await c.pg.mouse.up()
        await c.pg.click('[data-tool=hl]'); await c.pg.mouse.move(box['x'] + 40, box['y'] + 260); await c.pg.mouse.down(); await c.pg.mouse.move(box['x'] + 300, box['y'] + 270); await c.pg.mouse.up()
        check(await c.count('.rd-ink path') == 2, 'two strokes drawn')
        await c.shot('drawing')
        await c.pg.click('#inkUndo'); check(await c.count('.rd-ink path') == 1, 'undo stroke')
        await c.pg.click('[data-tool=erase]'); await c.pg.mouse.move(box['x'] + 120, box['y'] + 166); await c.pg.mouse.down(); await c.pg.mouse.move(box['x'] + 122, box['y'] + 168); await c.pg.mouse.up()
        check(await c.count('.rd-ink path') == 0, 'eraser removes stroke')
        await c.pg.click('#inkUndo'); await c.pg.click('#inkDone'); await c.pg.wait_for_timeout(500)
        check(await c.count('.ink-bar') == 0, 'draw mode closed')
        # pin key
        await c.pg.click('#menu'); await c.pg.click('text=Pin chart key'); await c.pg.wait_for_timeout(200)
        await c.pg.mouse.move(box['x'] + 100, box['y'] + 60); await c.pg.mouse.down(); await c.pg.mouse.move(box['x'] + 100, box['y'] + 140, steps=5); await c.pg.mouse.up(); await c.pg.wait_for_timeout(1200)
        check(not await c.pg.is_hidden('#key'), 'key strip visible')
        h = await c.pg.evaluate("document.querySelector('#keyCv').height"); check(h > 20, f'key cropped ({h})')
        await c.shot('key-strip')
        await c.pg.reload(); await c.pg.wait_for_selector('.rd-page'); await c.pg.wait_for_timeout(1500)
        check(await c.count('.rd-ink path') == 1 and not await c.pg.is_hidden('#key'), 'drawing + key persist')
        await c.pg.click('#keyToggle'); await c.pg.wait_for_timeout(200); check(await c.pg.is_hidden('.rd-key-body'), 'key collapses')
        return c.errors

@test
async def languages(b):
    async with Ctx(b) as c:
        await c.boot(); await c.go('#/settings', 700)
        await c.pg.click('#langBtn'); await c.pg.wait_for_timeout(300)
        check(await c.count('.lang-opt') == 34, 'language list has auto + 33')
        await c.pg.click('.lang-opt[data-l=tr]'); await c.pg.wait_for_timeout(3000)
        check(await c.pg.evaluate("document.documentElement.lang") == 'tr', 'html lang tr')
        check('Projeler' in await c.text('nav'), 'nav translated to Turkish')
        await c.go('#/projects', 800); await c.open_project('Granny')
        check('Sıra' in await c.text('#plus'), 'row button translated')
        await c.pg.click('#plus'); await c.pg.wait_for_timeout(300)
        await c.go('#/tools/glossary', 700); await c.pg.fill('#gq', 'zincir'); await c.pg.wait_for_timeout(300)
        check(await c.count('.gl-row') >= 1, 'glossary search works on translated text')
        await c.go('#/settings', 700)
        # every language loads without errors and translates the nav
        expect = dict(es='Proyectos', pt='Projetos', fr='Projets', de='Projekte', it='Progetti', nl='Projecten', pl='Projekty', ru='Проекты',
                      uk='Проєкти', cs='Projekty', sv='Projekt', da='Projekter', nb='Prosjekter', fi='Projektit', ja='プロジェクト', ko='프로젝트', zh='项目', id='Proyek')
        for code, word in expect.items():
            await c.pg.evaluate(f"localStorage.setItem('lks-lang', JSON.stringify('{code}'))"); await c.pg.reload(); await c.pg.wait_for_timeout(1500)
            check(word in await c.text('nav'), f'{code} nav')
        await c.pg.evaluate("localStorage.setItem('lks-lang', JSON.stringify('auto'))"); await c.pg.reload(); await c.pg.wait_for_timeout(1500)
        check('Projects' in await c.text('nav'), 'auto falls back to English in an English browser')
        return c.errors

@test
async def project_planner(b):
    async with Ctx(b) as c:
        await c.boot(); await c.go('#/tools/planner', 800)
        check('#/pro' not in await c.hash(), 'planner is free')
        big = await c.pg.locator('.pl-big b').all_inner_texts()
        check(big[0] == '27' and big[1] == '77', f'scrubber knit plan {big}')
        await c.pg.fill('#plDone', '35'); await c.pg.wait_for_timeout(200)
        check('10' in await c.text('#plLen'), 'rows to cm')
        await c.pg.click('#plCraft [data-c=crochet]'); await c.pg.wait_for_timeout(200)
        check('21' in await c.text('.pl-how'), 'crochet chain = stitches + 1')
        await c.pg.click('#plOwn'); await c.pg.fill('#plS10', '20'); await c.pg.fill('#plR10', '20'); await c.pg.wait_for_timeout(200)
        big = await c.pg.locator('.pl-big b').all_inner_texts()
        check(big[0] == '30' and big[1] == '44', f'own gauge {big}')
        await c.pg.click('[data-item=blanket]'); await c.pg.wait_for_timeout(200)
        check(await c.pg.input_value('#plW') == '130', 'template size')
        await c.pg.click('[data-item=scrubber]'); await c.pg.click('#plStart'); await c.pg.wait_for_timeout(1000)
        check('#/project/' in await c.hash() and 'of 44' in (await c.text('.counter2')), 'project created with row goal')
        return c.errors

# ------------------------------------------------------------------ SETTINGS / BACKUP
@test
async def settings_backup(b):
    async with Ctx(b) as c:
        await c.boot(); await c.go('#/settings')
        await c.pg.click('#theme [data-v=dark]'); check(await c.pg.evaluate('document.documentElement.dataset.theme') == 'dark', 'theme dark')
        await c.pg.click('#theme [data-v=system]')
        await c.pg.click('#export'); await c.pg.wait_for_timeout(400); check('#/pro' not in await c.hash() and await c.count('[data-to=save]') == 1, 'export free for everyone')
    async with Ctx(b, pro=True) as c:
        await c.boot(); await c.go('#/settings')
        await c.pg.click('#export'); await c.pg.wait_for_timeout(300)
        async with c.pg.expect_download() as dl: await c.pg.click('[data-to=save]')
        d = await dl.value; await d.save_as('/tmp/e2e/backup.json')
        data = json.load(open('/tmp/e2e/backup.json'))
        check(len(data['projects']) == 4 and len(data['photos']) >= 9 and len(data['yarns']) == 6 and len(data['files']) == 1, 'backup contents')
        await c.pg.click('#rmSamples'); await c.pg.click('[data-ok]'); await c.pg.wait_for_timeout(1000)
        await c.go('#/projects'); check(await c.count('.pcard') == 0, 'samples removed')
        await c.go('#/settings'); await c.pg.set_input_files('#import', '/tmp/e2e/backup.json'); await c.pg.wait_for_timeout(600)
        await c.pg.click('[data-ok]'); await c.pg.wait_for_timeout(2500)
        await c.go('#/projects', 1000); check(await c.count('.pcard') == 4, 'restored 4 projects')
        check(await c.count('.pcard img') >= 4, 'restored cover photos')
        return c.errors

@test
async def paywall(b):
    async with Ctx(b) as c:
        await c.boot(); await c.go('#/pro/projects', 800)
        check('3 projects' in await c.text('.pw-reason'), 'reason text')
        await c.pg.click('[data-sku=pro_monthly]'); check('monthly' in (await c.text('#buy')).lower(), 'cta follows plan')
        await c.pg.click('#buy'); await c.pg.wait_for_timeout(300); check('Google Play' in await c.text('.toast'), 'web cannot buy')
        await c.shot('paywall')
        return c.errors

# ------------------------------------------------------------------ SECURITY
XSS = '<img src=x onerror="window.__pwned=1">'
def evil_backup():
    jpg = base64.b64encode(open(JPG, 'rb').read()).decode()
    return {
        'app': 'loopkeeper', 'version': 1,
        'projects': [
            {'id': 'evil1', 'name': XSS, 'status': '"><img src=x onerror="window.__pwned=2">', 'craft': '"><svg onload="window.__pwned=3">',
             'tool': XSS, 'yarn': XSS, 'pattern': XSS, 'tags': [XSS], 'notes': XSS, 'sample': True,
             'counter': {'rows': '<svg onload="window.__pwned=4">', 'stitches': 'x', 'goal': '"><img src=x onerror=window.__pwned=5>', 'history': ['bad']},
             'counters': [{'id': 'c"x', 'name': XSS, 'value': '<b>', 'mode': 'evil', 'size': -5, 'linked': 'yes'}],
             'reminders': [{'text': XSS, 'every': 0, 'from': -3, 'times': 'x'}],
             'patterns': [{'id': 'pp1', 'name': XSS, 'type': 'pdf', 'ruler': {'size': '"><img>'}, 'markers': [{'text': XSS, 'x': 'a', 'y': 2}]}],
             'coverId': 'ph"1', 'photoIds': ['ok1', '"><img src=x>'], 'log': {'2026-12-01': {'r': '<x>', 'm': 'y'}, '<x>': 1},
             'dueDate': '"><img src=x onerror=window.__pwned=6>', 'startDate': 'not-a-date'},
        ],
        'yarns': [{'id': 'y1', 'brand': XSS, 'color': 'red;background:url(https://evil.example/x)', 'weight': '"><img>', 'skeins': '<b>',
                   'allocations': [{'projectId': 'evil1', 'skeins': 'NaN'}], 'sample': True}],
        'photos': [
            {'id': 'ok1', 'projectId': 'evil1', 'blob': 'data:image/jpeg;base64,' + jpg, 'thumb': 'data:image/jpeg;base64,' + jpg},
            {'id': 'bad1', 'projectId': 'evil1', 'blob': 'https://evil.example/track.png'},
            {'id': 'bad2', 'projectId': 'evil1', 'blob': 'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg=='},
        ],
        'files': [{'id': 'pp1', 'projectId': 'evil1', 'type': 'pdf', 'blob': 'javascript:alert(1)'}],
    }

@test
async def security_malicious_backup(b):
    json.dump(evil_backup(), open('/tmp/e2e/evil.json', 'w'))
    async with Ctx(b) as c:
        await c.boot(); await c.go('#/settings')
        await c.pg.set_input_files('#import', '/tmp/e2e/evil.json'); await c.pg.wait_for_timeout(500)
        await c.pg.click('[data-ok]'); await c.pg.wait_for_timeout(1500)
        pages = ['#/home', '#/projects', '#/project/evil1', '#/project/evil1/pattern', '#/project/evil1/details', '#/project/evil1/edit',
                 '#/stash', '#/stash/y1', '#/stash/y1/edit', '#/stats', '#/project/evil1/pattern/pp1']
        for h in pages:
            await c.go(h, 700)
        await c.go('#/projects', 400); await c.pg.click('#viewBtn'); await c.pg.wait_for_timeout(400)
        pwned = await c.pg.evaluate('window.__pwned')
        check(pwned is None, f'XSS executed: {pwned}')
        check(await c.pg.locator('img[src="x"]').count() == 0, 'injected <img> present in DOM')
        check(not any('evil.example' in u for u in c.external), 'external request made: ' + str(c.external))
        await c.go('#/project/evil1', 600)
        check(await c.text('#rows') == '0', 'rows sanitized to 0')
        await c.shot('evil-detail')
        # restored projects are never "samples" -> they count toward the free limit
        await c.new_project('A'); await c.new_project('B')
        await c.go('#/new', 600); check('#/pro' in await c.hash(), 'imported sample flag not trusted (limit reached)')
        return [e for e in c.errors if 'Route failed' not in e]

@test
async def security_pro_bypass(b):
    async with Ctx(b, host=EXT) as c:          # non-dev hostname, like the real site
        await c.go('', 3500)
        # 1) hand-written Pro flag in storage must not unlock on the web version
        await c.pg.evaluate("localStorage.setItem('lks-pro', JSON.stringify({sku:'pro_lifetime'}))")
        await c.go('#/tools/gauge', 600); check('#/pro' in await c.hash(), 'fake storage flag unlocked Pro')
        # 2) secret 7-tap switch must do nothing outside localhost
        await c.go('#/settings', 600)
        for _ in range(5): await c.pg.click('#ver')
        await c.pg.wait_for_selector('.sheet pre'); check('hasDGAPI' in await c.text('.sheet pre'), 'diagnostics sheet shown')
        await c.pg.keyboard.press('Escape'); await c.pg.wait_for_timeout(300)
        for _ in range(3): await c.pg.click('#ver')
        await c.go('#/tools/spread', 600); check('#/pro' in await c.hash(), '7-tap switch unlocked Pro on production host')
        # 3) "sample" tag trick
        for n in ['P1', 'P2', 'P3']: await c.new_project(n)
        await c.go('#/projects', 600); await c.pg.fill('#q', 'P1'); await c.pg.wait_for_timeout(200); await c.pg.click('.pcard')
        await c.pg.wait_for_selector('#plus'); await c.pg.click('a[aria-label="Edit project"]'); await c.pg.wait_for_selector('#f')
        await c.pg.fill('[name=tags]', 'sample'); await c.pg.click('#save'); await c.pg.wait_for_selector('#plus')
        await c.go('#/new', 600); check('#/pro' in await c.hash(), 'sample tag bypassed project limit')
        # 4) duplicating a sample project at the limit
        await c.open_project('Ribbed'); await c.pg.click('#more'); await c.pg.click('text=Duplicate'); await c.pg.wait_for_timeout(600)
        check('#/pro' in await c.hash(), 'duplicating a sample bypassed the limit')
        # 5) adding patterns to a sample project
        await c.open_project('Ribbed'); await c.pg.click('[data-t=pattern]'); await c.pg.wait_for_timeout(300)
        await c.pg.set_input_files('#patIn', JPG); await c.pg.wait_for_timeout(2500)
        await c.go('#/project', 300); await c.open_project('Amigurumi'); await c.pg.click('[data-t=pattern]'); await c.pg.wait_for_timeout(300)
        await c.pg.click('.pat-add'); await c.pg.wait_for_timeout(600)
        check('#/pro' in await c.hash(), 'patterns on sample projects bypassed the pattern limit')
        return c.errors

@test
async def security_hash_fuzz(b):
    async with Ctx(b) as c:
        await c.boot()
        for h in ['#/project/%E0%A4%A', '#/project/../../etc', '#/stash/%3Cscript%3E', '#/tools/nope', '#/pro/%3Cimg%20src=x%20onerror=window.__pwned=1%3E',
                  '#/project/x/pattern/y', '#/stash/zzz/edit', '#/%00', '#/project/' + 'a' * 5000, '#/stats/../home', '#/']:
            await c.go(h, 500)
            body = await c.text('#app')
            check(len(body) > 0, f'blank screen on {h}')
        check(await c.pg.evaluate('window.__pwned') is None, 'XSS via hash')
        return c.errors

@test
async def security_csp_and_network(b):
    async with Ctx(b, pro=True) as c:
        await c.boot()
        for h in ['#/home', '#/projects', '#/stash', '#/tools', '#/tools/gauge', '#/stats', '#/settings', '#/pro']:
            await c.go(h, 600)
        await c.open_project('Granny'); await c.pg.click('[data-t=pattern]'); await c.pg.wait_for_timeout(400)
        await c.pg.click('.pat .btn-primary'); await c.pg.wait_for_selector('.rd-page canvas'); await c.pg.wait_for_timeout(1500)
        v = await c.csp()
        check(not v, 'CSP violations: ' + str(v))
        check(not c.external, 'external requests: ' + str(c.external))
        return c.errors

# ------------------------------------------------------------------ LAYOUT / THEMES / OFFLINE
@test
async def layout_sizes(b):
    for size in [(320, 568), (412, 915), (820, 1180)]:
        for scheme in ['light', 'dark']:
            async with Ctx(b, size=size, scheme=scheme) as c:
                await c.boot()
                for h in ['#/home', '#/projects', '#/stash', '#/tools', '#/stats', '#/settings', '#/pro']:
                    await c.go(h, 500)
                    over = await c.pg.evaluate('document.documentElement.scrollWidth - innerWidth')
                    check(over <= 1, f'horizontal overflow {over}px on {h} at {size}')
                await c.open_project('Granny')
                over = await c.pg.evaluate('document.documentElement.scrollWidth - innerWidth')
                check(over <= 1, f'overflow on project at {size}')
                if size == (320, 568): await c.shot(f'small-{scheme}')
                if c.errors: return c.errors
    return []

@test
async def offline(b):
    async with Ctx(b) as c:
        await c.boot(); await c.pg.reload(); await c.pg.wait_for_timeout(2500)   # let the service worker cache
        await c.ctx.set_offline(True)
        await c.pg.reload(); await c.pg.wait_for_timeout(2500)
        check(await c.count('.home, .pcard, .kpi') > 0, 'app did not load offline')
        await c.open_project('Granny'); await c.pg.click('#plus')
        await c.ctx.set_offline(False)
        return c.errors

# ------------------------------------------------------------------ GOOGLE PLAY BILLING (mocked Digital Goods + PaymentRequest)
BILL_MOCK = r'''
window.__owned = JSON.parse(sessionStorage.getItem('__owned') || '[]');
window.__pay = 'ok'; window.__shown = []; window.__completed = [];
window.getDigitalGoodsService = async (m) => {
  if (m !== 'https://play.google.com/billing') throw new Error('bad method');
  return {
    getDetails: async ids => ids.map(id => ({ itemId: id, title: id,
      price: { currency: 'TRY', value: { pro_yearly: '699.99', pro_monthly: '139.99', pro_lifetime: '1399.99' }[id] } })),
    listPurchases: async () => window.__owned,
  };
};
window.PaymentRequest = class {
  constructor(methods, details) { this.m = methods; this.d = details; }
  async show() {
    const sku = this.m[0].data.sku; window.__shown.push(sku);
    if (this.m[0].supportedMethods !== 'https://play.google.com/billing') throw new Error('method');
    if (window.__pay === 'cancel') throw new DOMException('User closed', 'AbortError');
    if (window.__pay === 'error') throw new DOMException('Billing unavailable', 'NotSupportedError');
    const tok = 'tok_' + sku + '_' + Date.now();
    window.__owned = [{ itemId: sku, purchaseToken: tok }];
    sessionStorage.setItem('__owned', JSON.stringify(window.__owned));
    return { details: { purchaseToken: tok }, complete: async s => window.__completed.push(s) };
  }
};'''
ACK = 'https://script.google.com/macros/s/TESTDEPLOYMENT123/exec'
def patched_pro():
    src = open('/home/claude/lk-repo/js/pro.js').read()
    import re as _re
    out, n = _re.subn(r"export const ACK_URL = '[^']*';", f"export const ACK_URL = '{ACK}';", src)
    assert n == 1
    return out

@test
async def billing(b):
    acks = []
    async with Ctx(b, host=EXT) as c:          # non-dev hostname: no preview shortcuts
        await c.ctx.add_init_script(BILL_MOCK)
        async def pro_js(route):
            await route.fulfill(status=200, content_type='text/javascript', body=patched_pro())
        await c.ctx.route('**/js/pro.js*', pro_js)
        async def ack(route):
            req = route.request; data = json.loads(req.post_data or '{}'); acks.append(data)
            check(req.headers.get('content-type','').startswith('text/plain'), 'ack sent as simple request (no CORS preflight)')
            await route.fulfill(status=200, content_type='application/json', body='{"ok":true,"active":true}',
                                headers={'Access-Control-Allow-Origin': '*'})
        await c.ctx.route('https://script.google.com/**', ack)
        await c.boot()
        # real Chrome rejects PaymentRequest if CSP connect-src lacks the Play billing method URL
        csp = await c.pg.evaluate("document.querySelector('meta[http-equiv=Content-Security-Policy]').content")
        check('https://play.google.com' in csp.split('connect-src')[1].split(';')[0], 'CSP connect-src must allow https://play.google.com (PaymentRequest)')
        # 1) free user, Play prices in local currency
        await c.go('#/pro', 1200)
        prices = await c.pg.locator('.plan-price b').all_text_contents()
        check(len(prices) == 3 and all('699' in p or '139' in p or '1.399' in p or '1,399' in p for p in prices), 'Play prices shown: %s' % prices)
        check('699' in await c.text('#fine'), 'trial fine print uses Play price')
        # 2) cancel -> no Pro, no error toast
        await c.pg.evaluate("window.__pay='cancel'"); await c.pg.click('#buy'); await c.pg.wait_for_timeout(500)
        check(await c.pg.evaluate("localStorage.getItem('lks-pro')") in (None, 'null'), 'cancel does not grant Pro')
        check('didn’t go through' not in (await c.pg.text_content('body')), 'no error toast on cancel')
        # 3) billing error -> error toast, no Pro
        await c.pg.evaluate("window.__pay='error'"); await c.pg.click('#buy'); await c.pg.wait_for_timeout(500)
        check('didn’t go through' in (await c.pg.text_content('body')), 'error toast on failure')
        check(await c.pg.evaluate("localStorage.getItem('lks-pro')") in (None, 'null'), 'error does not grant Pro')
        # 4) pick monthly and buy -> Pro, acknowledged, PaymentRequest completed
        await c.pg.wait_for_timeout(3500)
        await c.pg.click('[data-sku=pro_monthly]'); check('Subscribe monthly' in await c.text('#buy'), 'monthly CTA')
        await c.pg.evaluate("window.__pay='ok'"); await c.pg.click('#buy'); await c.pg.wait_for_timeout(1500)
        check(await c.pg.evaluate("window.__shown.at(-1)") == 'pro_monthly', 'monthly sku sent to Play')
        check(await c.pg.evaluate("window.__completed") == ['success'], 'payment sheet completed')
        check(len(acks) == 1 and acks[0]['sku'] == 'pro_monthly' and acks[0]['token'].startswith('tok_pro_monthly'), 'acknowledged: %s' % acks)
        check('#/home' in await c.hash(), 'back home after purchase')
        check('pro_monthly' in (await c.pg.evaluate("localStorage.getItem('lks-pro')") or ''), 'Pro stored')
        # Pro unlocks limits: 4th own project allowed
        for i in range(4):
            check(await c.new_project('Pro test %d' % i), 'pro can add project %d' % i)
        # 5) relaunch: entitlement still valid, NOT acknowledged twice
        await c.boot(); await c.go('#/pro', 800)
        check('You’re on Loopkeeper Pro' in await c.pg.text_content('body'), 'still Pro after relaunch')
        check(len(acks) == 1, 'no duplicate acknowledgement: %d' % len(acks))
        # 6) subscription ends (cancelled/refunded) -> Pro removed on next launch
        await c.pg.evaluate("sessionStorage.setItem('__owned','[]')")
        await c.boot(); await c.go('#/pro', 1000)
        check(await c.count('#buy') == 1, 'Pro removed when Play no longer lists the purchase')
        await c.go('#/new', 600); check('#/pro' in await c.hash(), 'free limit back in force')
        # 7) restore on a new phone: purchase exists but unacknowledged locally -> restore + ack retry
        await c.pg.evaluate("sessionStorage.setItem('__owned', JSON.stringify([{itemId:'pro_lifetime', purchaseToken:'tok_restore_1'}])); localStorage.removeItem('lks-acked')")
        await c.boot(); await c.go('#/pro', 1000)
        check('You’re on Loopkeeper Pro' in await c.pg.text_content('body'), 'restored on launch')
        check(any(a['token'] == 'tok_restore_1' for a in acks), 'pending purchase acknowledged on launch')
        # 8) unknown product from Play is ignored
        await c.pg.evaluate("sessionStorage.setItem('__owned', JSON.stringify([{itemId:'coins_100', purchaseToken:'x'}]))")
        await c.boot(); await c.go('#/pro', 1000)
        check(await c.count('#buy') == 1, 'unknown sku does not grant Pro')
        # 9) Restore button
        await c.pg.evaluate("window.__owned=[{itemId:'pro_yearly', purchaseToken:'tok_r2'}]")
        await c.pg.click('#restore'); await c.pg.wait_for_timeout(1200)
        check('Pro restored' in await c.pg.text_content('body'), 'restore button works')
        await c.shot('billing')
        c.external = [u for u in c.external if not u.startswith('https://script.google.com')]
        return c.errors
    
@test
async def billing_offline_ack(b):
    """Ack server unreachable: user keeps Pro, ack retried on next launch."""
    async with Ctx(b, host=EXT) as c:
        await c.ctx.add_init_script(BILL_MOCK)
        async def pro_js(route):
            await route.fulfill(status=200, content_type='text/javascript', body=patched_pro())
        await c.ctx.route('**/js/pro.js*', pro_js)
        state = {'up': False, 'n': 0}
        async def ack(route):
            state['n'] += 1
            if not state['up']: await route.abort(); return
            await route.fulfill(status=200, content_type='application/json', body='{"ok":true}', headers={'Access-Control-Allow-Origin': '*'})
        await c.ctx.route('https://script.google.com/**', ack)
        await c.boot(); await c.go('#/pro', 1000)
        await c.pg.click('[data-sku=pro_lifetime]'); await c.pg.click('#buy'); await c.pg.wait_for_timeout(1500)
        check('pro_lifetime' in (await c.pg.evaluate("localStorage.getItem('lks-pro')") or ''), 'Pro granted even if ack server down')
        check(await c.pg.evaluate("localStorage.getItem('lks-acked')") in (None, 'null', '[]'), 'not marked acked')
        state['up'] = True
        await c.boot(); await c.pg.wait_for_timeout(800)
        check('tok_pro_lifetime' in (await c.pg.evaluate("localStorage.getItem('lks-acked')") or ''), 'ack retried and recorded on next launch')
        c.external = []
        return [e for e in c.errors if 'script.google.com' not in e and 'Failed to fetch' not in e]

@test
async def billing_flaky_bridge(b):
    """Chrome's billing bridge fails at first (clientAppUnavailable): app retries, then caches prices."""
    flaky = BILL_MOCK.replace("getDetails: async ids =>", "getDetails: async ids => { if ((window.__fails = (window.__fails ?? +sessionStorage.getItem('__failN') ?? 0)) > 0) { window.__fails--; sessionStorage.setItem('__failN', window.__fails); throw new DOMException('clientAppUnavailable', 'OperationError'); } return (") .replace("price: { currency: 'TRY', value: { pro_yearly: '699.99', pro_monthly: '139.99', pro_lifetime: '1399.99' }[id] } })),", "price: { currency: 'TRY', value: { pro_yearly: '699.99', pro_monthly: '139.99', pro_lifetime: '1399.99' }[id] } }))); },")
    async with Ctx(b, host=EXT) as c:
        await c.ctx.add_init_script("if (!sessionStorage.getItem('__failN')) sessionStorage.setItem('__failN','2');")
        await c.ctx.add_init_script(flaky)
        await c.boot(); await c.go('#/pro', 6000)
        prices = await c.pg.locator('.plan-price b').all_text_contents()
        check(any('699' in p for p in prices), 'retried and got Play prices: %s' % prices)
        # bridge completely down later: cached Play prices still shown, purchase explains what to do
        await c.pg.evaluate("sessionStorage.setItem('__failN','99')")
        await c.pg.reload(); await c.pg.wait_for_timeout(7500)
        prices = await c.pg.locator('.plan-price b').all_text_contents()
        check(any('699' in p for p in prices), 'cached Play prices when bridge down: %s' % prices)
        await c.pg.evaluate("window.__pay='error'"); await c.pg.click('#buy'); await c.pg.wait_for_timeout(600)
        check('reach Google Play' in await c.pg.text_content('body'), 'helpful message when Play unreachable')
        return c.errors


@test
async def billing_csp_allows_play(b):
    """Regression: the real PaymentRequest for Play Billing must not be blocked by our CSP."""
    async with Ctx(b) as c:
        await c.boot()
        r = await c.pg.evaluate("""()=>{try{new PaymentRequest([{supportedMethods:'https://play.google.com/billing',data:{sku:'pro_lifetime'}}],{total:{label:'T',amount:{currency:'USD',value:'0'}}});return 'ok'}catch(e){return e.name+': '+e.message}}""")
        check(r == 'ok', 'PaymentRequest blocked: ' + r)
        return c.errors
async def main():
    flt = sys.argv[1] if len(sys.argv) > 1 else ''
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--host-resolver-rules=MAP lk.test 127.0.0.1'])
        for t in TESTS:
            if flt and flt not in t.__name__: continue
            try:
                errs = await asyncio.wait_for(t(b), 180)
                errs = [e for e in (errs or []) if 'accounts.google' not in e]
                RESULTS.append((t.__name__, 'PASS' if not errs else 'WARN', errs[:4]))
            except Exception as e:
                RESULTS.append((t.__name__, 'FAIL', [str(e)[:300]]))
        await b.close()
    w = max(len(n) for n, _, _ in RESULTS)
    for n, s, d in RESULTS:
        print(f'{s:4} {n.ljust(w)}  {"; ".join(d) if d else ""}')
    if os.environ.get('COLLECT'): open('/tmp/i18n_miss.json', 'w').write(json.dumps(sorted(MISS), ensure_ascii=False, indent=0))
    print(f"\n{sum(s == 'PASS' for _, s, _ in RESULTS)}/{len(RESULTS)} passed")

asyncio.run(main())
