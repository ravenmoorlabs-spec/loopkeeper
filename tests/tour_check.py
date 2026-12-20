"""Run both guided tours in every language and verify each card shows that language's translation,
nothing is left in English, the card fits on screen and the highlighted element is visible."""
import asyncio, re, sys, html
from playwright.async_api import async_playwright
ROOT = '/home/claude/lk-repo/tools/i18n/'
LANGS = sys.argv[1:] or ['cs','da','de','es','fi','fr','id','it','ja','ko','nb','nl','pl','pt','ru','sv','tr','uk','zh']
master = open(ROOT + 'master.txt', encoding='utf8').read().split('\n')
src = open('/home/claude/lk-repo/js/tour.js', encoding='utf8').read()
JOIN = []
KEYS = re.findall(r"title: '([^']*)', text: '([^']*)'", src)
for t, a, b2 in re.findall(r"title: '([^']*)', text: \['([^']*)', '([^']*)'\]", src): KEYS.append((t, a)); KEYS.append((b2, b2)); JOIN.append((a, b2))
UI = ['Skip', 'Back', 'Next', 'Done']
def strip(s): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s))).strip()

async def run(b, lg):
    tr = dict(zip(master, open(ROOT + lg + '.txt', encoding='utf8').read().split('\n')))
    want = {strip(tr[k]) for pair in KEYS for k in pair} | {tr[k] for k in UI} | {strip(tr[a]) + ('' if lg in ('ja','zh') else ' ') + strip(tr[b2]) for a, b2 in JOIN}
    english = {strip(k) for pair in KEYS for k in pair} | set(UI)
    english -= want   # words identical in this language are fine
    probs, seen = [], 0
    c = await b.new_context(viewport={'width': 360, 'height': 740}, device_scale_factor=2, is_mobile=True, has_touch=True)
    await c.add_init_script(f"window.__tourTest=true;localStorage.setItem('lks-onboarded','true');localStorage.setItem('lks-lang','\"{lg}\"')")
    pg = await c.new_page()
    await pg.goto('http://localhost:8765/index.html#/home')
    for tour in ('home', 'counter'):
        if tour == 'counter':
            await pg.click('#trySample')
        await pg.wait_for_selector('.tour-card', timeout=9000); await pg.wait_for_timeout(600)
        n = await pg.locator('.tour-dots i').count()
        for i in range(n):
            info = await pg.evaluate("""() => { const c = document.querySelector('.tour-card'), r = c.getBoundingClientRect(), s = document.querySelector('.tour-spot').getBoundingClientRect();
              const btns = [...c.querySelectorAll('button')].map(x => x.textContent.trim());
              const over = [...c.querySelectorAll('*')].some(e => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible');
              return { title: c.querySelector('b').textContent.trim(), text: c.querySelector('p').textContent.trim(), btns,
                top: r.top, bottom: r.bottom, H: innerHeight, over, spot: [s.top, s.bottom, s.width],
                overlap: s.width > 0 && !(r.bottom <= s.top || r.top >= s.bottom) }; }""")
            seen += 1
            for t in [info['title'], info['text']] + info['btns']:
                if t in english or (t not in want and re.sub(r'\s+', ' ', t) not in want): probs.append(f'{tour}#{i+1} not translated: {t[:60]!r}')
            if info['top'] < 0 or info['bottom'] > info['H']: probs.append(f'{tour}#{i+1} card off screen {info["top"]:.0f}-{info["bottom"]:.0f}')
            if info['over']: probs.append(f'{tour}#{i+1} text clipped')
            if info['overlap']: probs.append(f'{tour}#{i+1} card covers highlighted button')
            if info['spot'][2] and (info['spot'][0] < -2 or info['spot'][1] > info['H'] + 2): probs.append(f'{tour}#{i+1} highlight off screen')
            await pg.click('.tour-card [data-t=next]'); await pg.wait_for_timeout(650)
        if await pg.locator('.tour').count(): probs.append(f'{tour}: tour did not close')
    await pg.screenshot(path=f'/tmp/tc-{lg}.png')
    await c.close()
    return seen, probs

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        total = 0
        for lg in LANGS:
            seen, probs = await run(b, lg)
            total += len(probs)
            print(f'{lg}: {seen} steps, {len(probs)} problems', probs[:8], flush=True)
        await b.close()
        print('TOTAL PROBLEMS', total)
asyncio.run(main())
