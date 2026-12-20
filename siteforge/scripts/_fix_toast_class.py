# -*- coding: utf-8 -*-
from pathlib import Path

out = Path(__file__).resolve().parents[1] / "public" / "academy" / "book" / "sites"
n = 0
old = '<div id="toast" aria-live="polite"></div>'
new = '<div id="toast" class="toast" aria-live="polite"></div>'
for f in out.glob("*.html"):
    c = f.read_text(encoding="utf-8")
    if old in c:
        f.write_text(c.replace(old, new), encoding="utf-8")
        n += 1
# also fix generator for next time
gen = Path(__file__).resolve().parent / "_patch_html_book_quiz.py"
g = gen.read_text(encoding="utf-8")
g2 = g.replace(
    '<div id="toast" aria-live="polite"></div>',
    '<div id="toast" class="toast" aria-live="polite"></div>',
)
if g2 != g:
    gen.write_text(g2, encoding="utf-8")
    print("updated generator")
print("patched html", n)
