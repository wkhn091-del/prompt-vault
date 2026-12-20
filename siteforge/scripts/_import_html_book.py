# -*- coding: utf-8 -*-
"""
Import Claude designed HTML book (Downloads) → per-stage HTML under
public/academy/book/sites/st-*.html  + shared styles.css

Replaces the old markdown book pages as the student-facing ספר.
"""
from __future__ import annotations

import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = Path(r"C:\Users\user\Downloads\ספר סייטפורג׳ · קורס 1.html")
OUT = ROOT / "public" / "academy" / "book" / "sites"
FULL_COPY = ROOT / "public" / "academy" / "book" / "course1-full.html"
SITES = ROOT / "content" / "courses" / "sites.json"
META = ROOT / "content" / "book" / "sites-html-index.json"

LETTER = {"a": "א", "b": "ב", "c": "ג"}
LETTER_REV = {v: k for k, v in LETTER.items()}


def html_id_to_stage_id(hid: str) -> str:
    # st1 -> st-1 ; st34a -> st-34א
    m = re.fullmatch(r"st(\d+)([a-z]?)", hid)
    if not m:
        return hid
    num, let = m.group(1), m.group(2)
    if let:
        return f"st-{num}{LETTER.get(let, let)}"
    return f"st-{num}"


def stage_id_to_file_stem(sid: str) -> str:
    """ASCII filename: st-34א -> st-34a (safe on all hosts)."""
    m = re.fullmatch(r"st-(\d+)([אבג]?)", sid)
    if not m:
        return sid
    num, let = m.group(1), m.group(2)
    if let:
        return f"st-{num}{LETTER_REV.get(let, let)}"
    return f"st-{num}"


def extract_styles(html: str) -> str:
    """Collect all <style>…</style> blocks (book chrome)."""
    parts = re.findall(r"<style[^>]*>([\s\S]*?)</style>", html, re.I)
    # skip tiny first body-reset if present; keep all — safer
    return "\n\n".join(parts)


def extract_font_links(html: str) -> str:
    links = re.findall(
        r'<link[^>]+fonts\.googleapis[^>]+>',
        html,
        re.I,
    )
    return "\n".join(links)


def split_articles(html: str) -> dict[str, str]:
    """Map html-id -> article outerHTML."""
    matches = list(
        re.finditer(
            r'<article\s+class="stage"\s+id="(st\d+[a-z]?)"\s*>',
            html,
        )
    )
    out: dict[str, str] = {}
    for i, m in enumerate(matches):
        hid = m.group(1)
        start = m.start()
        end = matches[i + 1].start() if i + 1 < len(matches) else None
        chunk = html[start:end] if end else html[start:]
        # trim after closing </article>
        close = chunk.find("</article>")
        if close >= 0:
            chunk = chunk[: close + len("</article>")]
        out[hid] = chunk
    return out


def wrap_page(article: str, styles: str, fonts: str, title: str, stage_id: str) -> str:
    return f"""<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title} · ספר SiteForge</title>
{fonts}
<style>
{styles}
/* Keep designed book column (~760px) — do not stretch layout */
body{{margin:0;padding:24px 16px 80px;background:var(--bg,#110F0E);color:var(--ink,#F6F1EA)}}
.shell,.rail{{display:none!important}}
main.stage-solo{{max-width:760px;margin:0 auto}}
.stage{{margin:0}}
.sf-back{{display:inline-flex;margin-bottom:20px;padding:10px 18px;border-radius:999px;border:1px solid #3A2F28;background:#1E1916;color:#F8C98C;text-decoration:none;font-weight:700;font-size:14px}}
.sf-back:hover{{border-color:#E58456;color:#FFE1B3}}
</style>
</head>
<body>
<a class="sf-back" href="/academy/sites/{stage_id}">← חזרה לשיעור</a>
<main class="stage-solo">
{article}
</main>
</body>
</html>
"""


def title_from_article(article: str, fallback: str) -> str:
    m = re.search(r"<h2>([\s\S]*?)</h2>", article)
    if m:
        return re.sub(r"<[^>]+>", "", m.group(1)).strip()
    return fallback


def main() -> None:
    if not SRC.exists():
        raise SystemExit(f"missing HTML book: {SRC}")

    raw = SRC.read_text(encoding="utf-8")
    OUT.mkdir(parents=True, exist_ok=True)
    FULL_COPY.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(SRC, FULL_COPY)

    styles = extract_styles(raw)
    fonts = extract_font_links(raw)
    articles = split_articles(raw)
    print("articles", len(articles))

    sites = json.loads(SITES.read_text(encoding="utf-8"))
    by_id = {s["id"]: s for s in sites["stages"]}

    index: dict[str, str] = {}
    n = 0
    for hid, article in articles.items():
        sid = html_id_to_stage_id(hid)
        stage = by_id.get(sid)
        title = title_from_article(
            article, stage["title"] if stage else sid
        )
        page = wrap_page(article, styles, fonts, title, sid if stage else sid)
        stem = stage_id_to_file_stem(sid)
        out_name = f"{stem}.html"
        (OUT / out_name).write_text(page, encoding="utf-8")
        index[sid] = f"/academy/book/sites/{out_name}"
        n += 1
        print("wrote", out_name, "←", sid, len(page))

    META.parent.mkdir(parents=True, exist_ok=True)
    META.write_text(
        json.dumps(index, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print("done", n, "→", OUT)
    missing = [
        s["id"]
        for s in sites["stages"]
        if not s.get("bonus") and s["id"] not in index
    ]
    if missing:
        print("course stages without HTML:", missing)


if __name__ == "__main__":
    main()
