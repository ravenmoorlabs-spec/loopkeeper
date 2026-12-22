# Builds js/locales/<lang>.js from master.txt + <lang>.txt (line-aligned translations)
import json, re, sys, os
D = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(D, '..', '..', 'js', 'locales')
master = open(f'{D}/master.txt', encoding='utf-8').read().rstrip('\n').split('\n')
NAMES = dict(tr='Türkçe', es='Español', pt='Português', fr='Français', de='Deutsch', it='Italiano', nl='Nederlands', pl='Polski', ru='Русский',
             uk='Українська', cs='Čeština', sv='Svenska', da='Dansk', nb='Norsk', fi='Suomi', ja='日本語', ko='한국어', zh='简体中文', id='Bahasa Indonesia', vi='Tiếng Việt', th='ไทย', ro='Română', hu='Magyar', el='Ελληνικά', ar='العربية', sk='Slovenčina', hr='Hrvatski', bg='Български', sl='Slovenščina', lt='Lietuvių', lv='Latviešu', et='Eesti')
EN = dict(re.findall(r"'([\w.]+)': '((?:[^'\\]|\\.)*)'", open(OUT + '/en.js', encoding='utf-8').read()))
ph = lambda s: sorted(re.findall(r'\{\w+\}', s))
ok = True
for code in (sys.argv[1:] or [c for c in NAMES if os.path.exists(f'{D}/{c}.txt')]):
    lines = open(f'{D}/{code}.txt', encoding='utf-8').read().rstrip('\n').split('\n')
    errs = []
    if len(lines) != len(master): errs.append(f'line count {len(lines)} != {len(master)}')
    out = {}; samples = []
    for i, (k, v) in enumerate(zip(master, lines), 1):
        v = v.strip()
        if not v: errs.append(f'{i}: empty'); continue
        if k.startswith('~'): k = k[1:].replace('\\n', '\n'); v = v.replace('\\n', '\n'); samples.append(k)
        key = k[1:] if k.startswith('@') else k
        src = EN.get(k[1:], '') if k.startswith('@') else k
        if k.startswith('@') and k[1:] not in EN: errs.append(f'{i}: unknown key {k}')
        if not k.startswith('@voice.') and ph(src) != ph(v): errs.append(f'{i}: placeholders {k!r} -> {v!r}')
        if k.count('<b>') != v.count('<b>') or k.count('</b>') != v.count('</b>'): errs.append(f'{i}: <b> tags {v!r}')
        out[key] = v
    if errs:
        ok = False; print(code, 'ERRORS'); print('\n'.join(errs[:15])); continue
    out['__sample'] = samples
    with open(f'{OUT}/{code}.js', 'w', encoding='utf-8') as f:
        f.write(f'// {NAMES[code]} — machine-assisted translation, reviewed for UI context. Keys are the English UI text.\nexport default ')
        f.write(json.dumps(out, ensure_ascii=False, indent=1)); f.write(';\n')
    print(code, 'ok', len(out))
sys.exit(0 if ok else 1)
