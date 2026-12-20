# -*- coding: utf-8 -*-
"""
Replace Claude/edited stage teaching with OUR book:
  content/imported/course1-book-doc.txt  (v2.3 FULL DESIGNED BOOK)

Updates:
  - content/courses/sites.json  (ספר ההסבר section only; keeps mission/quiz/materials)
  - content/book/sites/*.md     (full stage book pages)

Does NOT touch agents course.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BOOK_SRC = ROOT / "content" / "imported" / "course1-book-doc.txt"
SITES = ROOT / "content" / "courses" / "sites.json"
OUT_BOOK = ROOT / "content" / "book" / "sites"

# Import helpers from existing scripts
sys.path.insert(0, str(ROOT / "scripts"))
from _restore_full_book import extract_teaching, replace_learn_section  # noqa: E402
from _export_stage_books import chapter_to_book_md, glossary_for, inject_glossary_into_course_body  # noqa: E402


def parse_chapters_first_only(text: str, stage_ids: list[str]) -> dict[str, str]:
    """
    For each stage id, take the FIRST real header 'שלב N — …' (em-dash only).
    Chapter body runs until the next stage's first header.
    Ignores later 'שלב N —' lines that appear inside scripts.
    """
    starts: dict[str, int] = {}
    for sid in stage_ids:
        num = sid.replace("st-", "", 1)
        m = re.search(rf"^שלב\s+{re.escape(num)}\s*—\s*.+$", text, re.M)
        if m:
            starts[sid] = m.start()

    ordered = sorted(starts.items(), key=lambda kv: kv[1])
    out: dict[str, str] = {}
    for i, (sid, start) in enumerate(ordered):
        end = ordered[i + 1][1] if i + 1 < len(ordered) else len(text)
        out[sid] = text[start:end]
    return out


def main() -> None:
    if not BOOK_SRC.exists():
        raise SystemExit(f"missing book: {BOOK_SRC}")

    text = BOOK_SRC.read_text(encoding="utf-8")
    # strip BOM
    if text.startswith("\ufeff"):
        text = text[1:]

    sites = json.loads(SITES.read_text(encoding="utf-8"))
    # Core + letter stages from course (not bonus B*)
    stage_ids = [
        s["id"]
        for s in sites["stages"]
        if not s.get("bonus") and re.match(r"^st-\d+", s["id"])
    ]

    chapters = parse_chapters_first_only(text, stage_ids)
    print("our book v2.3 chapters", len(chapters), "of", len(stage_ids))
    missing = [sid for sid in stage_ids if sid not in chapters]
    if missing:
        print("MISSING in book:", missing)

    OUT_BOOK.mkdir(parents=True, exist_ok=True)
    n_body = 0
    n_md = 0

    for s in sites["stages"]:
        sid = s["id"]
        chunk = chapters.get(sid)
        if not chunk:
            continue

        # 1) Full book page for /academy/sites/book/...
        md = chapter_to_book_md(sid, s.get("title") or sid, chunk)
        # Keep materials links if already in course body
        body = s.get("body_md") or ""
        mat = re.search(
            r"<!-- MATERIALS:start -->([\s\S]*?)<!-- MATERIALS:end -->",
            body,
        )
        if mat and "/academy/materials/" not in md:
            block = re.sub(r"<!--.*?-->", "", mat.group(0)).strip()
            md = md.rstrip() + "\n\n## חומרי השלב\n\n" + block + "\n"
        (OUT_BOOK / f"{sid}.md").write_text(md, encoding="utf-8")
        n_md += 1

        # 2) Inject teaching into lesson body (keep mission / scripts / quiz / materials)
        teaching = extract_teaching(chunk)
        if len(teaching) < 200:
            print("thin teaching", sid, len(teaching))
            continue
        old = body
        new = replace_learn_section(old, teaching)
        gloss = glossary_for(md)
        new = inject_glossary_into_course_body(new, gloss)
        if new != old:
            s["body_md"] = new
            n_body += 1
            print(f"sites {sid}: teaching {len(teaching)} · book.md {len(md)}")

    SITES.write_text(
        json.dumps(sites, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print("done · book pages", n_md, "· bodies updated", n_body)


if __name__ == "__main__":
    main()
