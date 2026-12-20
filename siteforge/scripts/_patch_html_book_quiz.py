# -*- coding: utf-8 -*-
"""
Re-import HTML book stages WITH interactive MCQ quiz script from Claude's book.
The designed HTML uses <div class="mcq" data-quiz="stN"> filled by JS — without
the script the American quiz is empty.
"""
from __future__ import annotations

import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = Path(r"C:\Users\user\Downloads\ספר סייטפורג׳ · קורס 1.html")
OUT = ROOT / "public" / "academy" / "book" / "sites"
JS_OUT = ROOT / "public" / "academy" / "book" / "book-quiz.js"
CSS_EXTRA = ROOT / "public" / "academy" / "book" / "book-quiz.css"

# Reuse import helpers
import sys

sys.path.insert(0, str(ROOT / "scripts"))
from _import_html_book import (  # noqa: E402
    LETTER,
    LETTER_REV,
    extract_font_links,
    extract_styles,
    html_id_to_stage_id,
    split_articles,
    stage_id_to_file_stem,
    title_from_article,
)


def extract_quiz_script(html: str) -> str:
    scripts = re.findall(r"<script[^>]*>([\s\S]*?)</script>", html, re.I)
    for s in scripts:
        if "var QUIZ=" in s or "QUIZ={" in s:
            return s.strip()
    raise SystemExit("QUIZ script not found in HTML book")


def extract_mcq_css(styles: str) -> str:
    """Pull .mcq / quiz button rules if present; else provide minimal set."""
    chunks = []
    for pat in [
        r"\.mcq\{[^}]+\}",
        r"\.mcq[^{]*\{[^}]+\}",
        r"\.mcq [^,{]+,?",
    ]:
        pass
    # Grab a wider slice around .mcq definitions from full styles
    m = re.search(
        r"(\.mcq[\s\S]{0,2500}?\.reset\{[^}]+\})",
        styles,
    )
    if m:
        return m.group(1)
    # Fallback styles matching the book look
    return """
.mcq{margin:22px 0}
.mcq .q{background:var(--panel,#1E1916);border:1px solid var(--line,#3A2F28);border-radius:14px;padding:16px 18px;margin:0 0 14px}
.mcq .q p{margin:0 0 12px;color:var(--ink,#F6F1EA);font-weight:700}
.mcq .opts{display:flex;flex-direction:column;gap:8px}
.mcq .opts button{text-align:right;padding:12px 14px;border-radius:12px;border:1px solid var(--line,#3A2F28);background:#181412;color:var(--soft,#BDB3A8);cursor:pointer;font:inherit}
.mcq .opts button:hover{border-color:var(--copper,#E58456);color:var(--ink,#F6F1EA)}
.mcq .opts button.ok{border-color:var(--ok,#F3C987);background:var(--okbg,#231B13);color:var(--ok,#F3C987)}
.mcq .opts button.bad{border-color:var(--no,#E9A38A);background:var(--nobg,#241411);color:var(--no,#E9A38A)}
.mcq .opts button:disabled{opacity:.95;cursor:default}
.mcq .fb{margin-top:10px;font-size:15px;color:var(--soft,#BDB3A8)}
.mcq .head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px}
.mcq .score{font-family:var(--mono,monospace);color:var(--copper,#E58456);font-size:13px}
.mcq .reset{border:1px solid var(--line,#3A2F28);background:#1E1916;color:var(--peach,#F8C98C);border-radius:999px;padding:8px 14px;cursor:pointer;font:inherit;font-weight:700}
#toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%) translateY(120%);background:#1E1916;border:1px solid #E58456;color:#FFE1B3;padding:10px 18px;border-radius:999px;font-weight:700;transition:transform .25s;z-index:99}
#toast.show{transform:translateX(-50%) translateY(0)}
"""


def wrap_page(
    article: str,
    styles: str,
    fonts: str,
    title: str,
    stage_id: str,
    mcq_css: str,
) -> str:
    return f"""<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title} · ספר SiteForge</title>
{fonts}
<style>
{styles}
/* Keep designed book column (~760px) */
body{{margin:0;padding:24px 16px 80px;background:var(--bg,#110F0E);color:var(--ink,#F6F1EA)}}
.shell,.rail{{display:none!important}}
main.stage-solo{{max-width:760px;margin:0 auto}}
.stage{{margin:0}}
.sf-back{{display:inline-flex;margin-bottom:20px;padding:10px 18px;border-radius:999px;border:1px solid #3A2F28;background:#1E1916;color:#F8C98C;text-decoration:none;font-weight:700;font-size:14px}}
.sf-back:hover{{border-color:#E58456;color:#FFE1B3}}
{mcq_css}
</style>
</head>
<body>
<a class="sf-back" href="/academy/sites/{stage_id}">← חזרה לשיעור</a>
<main class="stage-solo">
{article}
</main>
<div id="toast" class="toast" aria-live="polite"></div>
<script src="/academy/book/book-quiz.js" defer></script>
</body>
</html>
"""


def main() -> None:
    if not SRC.exists():
        raise SystemExit(f"missing {SRC}")
    raw = SRC.read_text(encoding="utf-8")
    quiz_js = extract_quiz_script(raw)
    # Strip toast dependency issues — script expects #toast; we provide it
    JS_OUT.parent.mkdir(parents=True, exist_ok=True)
    JS_OUT.write_text(quiz_js + "\n", encoding="utf-8")
    print("wrote", JS_OUT, len(quiz_js))

    styles = extract_styles(raw)
    mcq_css = extract_mcq_css(styles)
    CSS_EXTRA.write_text(mcq_css, encoding="utf-8")
    fonts = extract_font_links(raw)
    articles = split_articles(raw)
    print("articles", len(articles))

    OUT.mkdir(parents=True, exist_ok=True)
    # clear old
    for f in OUT.glob("*.html"):
        f.unlink()

    for hid, article in articles.items():
        sid = html_id_to_stage_id(hid)
        title = title_from_article(article, sid)
        # Ensure mcq placeholder exists
        if 'class="mcq"' not in article:
            article = (
                article.replace(
                    "</article>",
                    f'<div class="mcq" data-quiz="{hid}"></div>\n</article>',
                )
            )
        page = wrap_page(article, styles, fonts, title, sid, mcq_css)
        stem = stage_id_to_file_stem(sid)
        (OUT / f"{stem}.html").write_text(page, encoding="utf-8")
        print("wrote", stem, "quiz=", f'data-quiz="{hid}"' in article)

    # also copy full book for reference
    shutil.copy2(SRC, ROOT / "public" / "academy" / "book" / "course1-full.html")
    print("done")


if __name__ == "__main__":
    main()
