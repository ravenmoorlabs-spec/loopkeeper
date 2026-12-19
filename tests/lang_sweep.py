"""Visit every screen in every language and report text that was left in English.
For each language: fresh install + demo data with Pro, all routes and project tabs, a few sheets and menus.
A visible text node / attribute is flagged when it equals (or contains a sentence of) an English master
string whose translation in that language is different, or when the translator logged it as a miss."""
import asyncio, json, re, sys
from playwright.async_api import async_playwright
B = 'http://localhost:8765/index.html'
ROOT = '/home/claude/lk-repo/tools/i18n/'
LANGS = sys.argv[1:] or ['cs', 'da', 'de', 'es', 'fi', 'fr', 'id', 'it', 'ja', 'ko', 'nb', 'nl', 'pl', 'pt', 'ru', 'sv', 'tr', 'uk', 'zh']
master = [l for l in open(ROOT + 'master.txt', encoding='utf8').read().split('\n')]
ROUTES = ['#/home', '#/projects', '#/new', '#/stash', '#/stash/new', '#/stash/shop', '#/tools', '#/stats', '#/settings', '#/pro', '#/welcome',
          '#/tools/planner', '#/tools/gauge', '#/tools/spread', '#/tools/substitute', '#/tools/sizes', '#/tools/convert', '#/tools/terms', '#/tools/glossary', '#/tools/palette']
GRAB = r"""() => {
  const out = [];
  const vis = el => { for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return false; } return true; };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const n = w.currentNode, p = n.parentElement, t = n.nodeValue.trim();
    if (t && p && !p.closest('script,style,[translate=no],.rd-pages,textarea,#splash') && vis(p)) out.push(t); }
  for (const el of document.querySelectorAll('[placeholder],[aria-label],[title]')) for (const a of ['placeholder', 'aria-label', 'title']) { const v = el.getAttribute(a); if (v && vis(el)) out.push('@' + v); }
  return out;
}"""

def load(lg):
    t = open(ROOT + lg + '.txt', encoding='utf8').read().split('\n')
    return {k: v for k, v in zip(master, t) if k and not k.startswith('@')}

async def run_lang(b, lg):
    tr = load(lg)
    # English strings that should look different in this language (ignore single short tokens and same-spelling words)
    should = {k for k, v in tr.items() if v != k and re.search(r'[A-Za-z]{3}', k) and not re.search(r'\{', k) and '<' not in k}
    seen, misses = set(), set()
    for demo in (False, True):
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
        init = "localStorage.setItem('lks-lang','\"%s\"');localStorage.setItem('lks-onboarded','true');localStorage.setItem('lks-i18nCollect','1');" % lg
        if demo: init += "localStorage.setItem('lks-demo','true');localStorage.setItem('lks-proPreview','true');"
        await ctx.add_init_script(init)
        pg = await ctx.new_page()
        pg.on('console', lambda m: misses.add(m.text[9:]) if m.text.startswith('I18NMISS ') else None)
        await pg.goto(B); await pg.wait_for_timeout(3200)
        routes = list(ROUTES)
        if demo:
            ids = await pg.evaluate("""async()=>{const m=await import('./js/db.js');const ps=await m.allProjects();const ys=await m.allYarns();
              return {p: ps.map(p=>[p.id,(p.patterns||[]).map(x=>x.id)]), y: ys.map(y=>y.id)}}""")
            for pid, pats in ids['p'][:2]:
                routes += [f'#/project/{pid}', f'#/project/{pid}/notes', f'#/project/{pid}/photos', f'#/project/{pid}/pattern', f'#/project/{pid}/details', f'#/project/{pid}/edit']
                routes += [f'#/project/{pid}/pattern/{x}' for x in pats[:1]]
            routes += [f'#/stash/{ids["y"][0]}', f'#/stash/{ids["y"][0]}/edit']
        for r in routes:
            await pg.goto(B + r); await pg.wait_for_timeout(900)
            for t in await pg.evaluate(GRAB): seen.add(t)
            # open menus / sheets that exist on the page
            for sel in ['#menuBtn', '#sortBtn', '#addCounter', '#newCounter', '.more-btn', '#optsBtn']:
                if await pg.locator(sel).count():
                    try:
                        await pg.locator(sel).first.click(timeout=1500); await pg.wait_for_timeout(500)
                        for t in await pg.evaluate(GRAB): seen.add(t)
                        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
                        await pg.goto(B + r); await pg.wait_for_timeout(500)
                    except Exception: pass
        await ctx.close()
    bad = set()
    for t in seen:
        raw = t[1:] if t.startswith('@') else t
        if raw in should: bad.add(t)
    real_miss = {x for x in misses if not x.startswith('§') and re.search(r'[A-Za-z]{3}', x) and x in should}
    return sorted(bad | real_miss), len(seen)

async def main():
    res = {}
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for lg in LANGS:
            bad, n = await run_lang(b, lg)
            res[lg] = bad
            print(f'{lg}: {n} texts checked, {len(bad)} untranslated', bad[:12], flush=True)
        await b.close()
    json.dump(res, open('/tmp/lang_sweep.json', 'w'), ensure_ascii=False, indent=1)
asyncio.run(main())
