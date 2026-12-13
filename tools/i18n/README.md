# Translations

`master.txt` holds every English UI string, one per line. Each `<lang>.txt` has the translation on the same line number.
Placeholders: `{a}` `{b}` `{c}` are numbers, `{x}` `{y}` are text, `{price}` is a price. Lines starting with `@` are `t()` keys from `js/locales/en.js`.

    python3 tools/i18n/build.py        # rebuilds js/locales/<lang>.js and checks line counts, placeholders and <b> tags

Add a new string: append it to `master.txt` and append its translation to every `<lang>.txt`.
The translations were machine-assisted; a native speaker review is recommended before a big launch.
