# -*- coding: utf-8 -*-
"""
Import Claude bots-book.html → per-stage HTML under
public/academy/book/agents/st-*.html
"""
from __future__ import annotations

import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC_CANDIDATES = [
    Path(r"C:\Users\user\OneDrive\Desktop\ספר-קורס-בוטים.html"),
    Path(r"C:\Users\user\Downloads\bots-book.html"),
    Path(
        r"C:\Users\user\AppData\Local\Temp\claude\0eddb546dc39699d\7df06bf8-e6d5-46bb-80eb-aab5c5051fca\scratchpad\bots-book.html"
    ),
    ROOT / "public" / "academy" / "book" / "agents-full.html",
]
OUT = ROOT / "public" / "academy" / "book" / "agents"
FULL_COPY = ROOT / "public" / "academy" / "book" / "agents-full.html"
AGENTS = ROOT / "content" / "courses" / "agents.json"
META = ROOT / "content" / "book" / "agents-html-index.json"


def html_id_to_stage_id(hid: str) -> str:
    # st1 -> st-1 ; stB1 -> st-B1 ; stB2 -> st-B2
    m = re.fullmatch(r"stB(\d+)", hid, re.I)
    if m:
        return f"st-B{m.group(1)}"
    m = re.fullmatch(r"st(\d+)", hid, re.I)
    if m:
        return f"st-{m.group(1)}"
    return hid


def stage_id_to_file_stem(sid: str) -> str:
    # st-B1 -> st-b1 (ascii)
    return sid.lower()


def extract_styles(html: str) -> str:
    return "\n\n".join(re.findall(r"<style[^>]*>([\s\S]*?)</style>", html, re.I))


def extract_font_links(html: str) -> str:
    return "\n".join(
        re.findall(r"<link[^>]+fonts\.googleapis[^>]+>", html, re.I)
    )


def extract_scripts(html: str) -> str:
    """Inline book scripts (quiz / accordion) — keep for standalone pages."""
    parts = []
    for m in re.finditer(r"<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)</script>", html, re.I):
        body = m.group(1).strip()
        if body:
            parts.append(body)
    return "\n\n".join(parts)


def split_articles(html: str) -> dict[str, str]:
    matches = list(
        re.finditer(
            r'<article\s+class="stage"\s+id="(st[^"]+)"\s*>',
            html,
            re.I,
        )
    )
    out: dict[str, str] = {}
    for i, m in enumerate(matches):
        hid = m.group(1)
        start = m.start()
        end = matches[i + 1].start() if i + 1 < len(matches) else None
        chunk = html[start:end] if end else html[start:]
        close = chunk.find("</article>")
        if close >= 0:
            chunk = chunk[: close + len("</article>")]
        out[hid] = chunk
    return out


def wrap_page(
    article: str,
    styles: str,
    fonts: str,
    title: str,
    stage_id: str,
    scripts: str,
) -> str:
    script_tag = f"<script>\n{scripts}\n</script>" if scripts else ""
    return f"""<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title} · ספר סוכנים</title>
{fonts}
<style>
{styles}
/* Desktop solo page — same main width as ספר-קורס-בוטים.html */
body{{margin:0;padding:0 0 80px;background:var(--bg,#0E0A08);color:var(--ink,#F3ECE4)}}
.rail{{display:none!important}}
main.stage-solo{{max-width:900px;width:100%;margin:0 auto;padding:24px 32px 80px}}
.stage{{margin:0}}
.sf-back{{display:inline-flex;margin:24px 32px 0;padding:10px 18px;border-radius:999px;border:1px solid #3A2F28;background:#1E1916;color:#F8C98C;text-decoration:none;font-weight:700;font-size:14px}}
.sf-back:hover{{border-color:#E58456;color:#FFE1B3}}
@media (max-width:900px){{
 main.stage-solo{{padding:16px 16px 90px}}
 .sf-back{{margin:16px 16px 0}}
}}
</style>
</head>
<body>
<a class="sf-back" href="/academy/agents/{stage_id.lower()}">← חזרה לשיעור</a>
<main class="stage-solo">
{article}
</main>
{script_tag}
</body>
</html>
"""


def title_from_article(article: str, fallback: str) -> str:
    m = re.search(r"<h2>([\s\S]*?)</h2>", article)
    if m:
        return re.sub(r"<[^>]+>", "", m.group(1)).strip()
    return fallback


def main() -> None:
    src = next((p for p in SRC_CANDIDATES if p.exists()), None)
    if not src:
        raise SystemExit(f"missing bots-book.html; tried: {SRC_CANDIDATES}")

    raw = src.read_text(encoding="utf-8")
    OUT.mkdir(parents=True, exist_ok=True)
    FULL_COPY.parent.mkdir(parents=True, exist_ok=True)
    if src.resolve() != FULL_COPY.resolve():
        shutil.copy2(src, FULL_COPY)

    styles = extract_styles(raw)
    fonts = extract_font_links(raw)
    scripts = extract_scripts(raw)
    articles = split_articles(raw)
    print("source", src)
    print("articles", len(articles), sorted(articles))

    agents = json.loads(AGENTS.read_text(encoding="utf-8"))
    by_id = {s["id"]: s for s in agents["stages"]}

    index: dict[str, str] = {}
    for hid, article in articles.items():
        sid = html_id_to_stage_id(hid)
        stage = by_id.get(sid)
        title = title_from_article(article, stage["title"] if stage else sid)
        slug = stage["slug"] if stage else sid.lower()
        page = wrap_page(article, styles, fonts, title, slug, scripts)
        stem = stage_id_to_file_stem(sid)
        out_name = f"{stem}.html"
        (OUT / out_name).write_text(page, encoding="utf-8")
        index[sid] = f"/academy/book/agents/{out_name}"
        print("wrote", out_name, "←", sid)

    META.parent.mkdir(parents=True, exist_ok=True)
    META.write_text(
        json.dumps(index, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    missing = [s["id"] for s in agents["stages"] if s["id"] not in index]
    print("done", len(index), "→", OUT)
    if missing:
        print("course stages without HTML:", missing)


if __name__ == "__main__":
    main()
