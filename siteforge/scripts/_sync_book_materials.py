# -*- coding: utf-8 -*-
"""Append MATERIALS blocks from sites.json into content/book/sites when missing."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITES = ROOT / "content" / "courses" / "sites.json"
BOOK = ROOT / "content" / "book" / "sites"


def main() -> None:
    sites = json.loads(SITES.read_text(encoding="utf-8"))
    n = 0
    for s in sites["stages"]:
        body = s.get("body_md") or ""
        m = re.search(
            r"<!-- MATERIALS:start -->([\s\S]*?)<!-- MATERIALS:end -->",
            body,
        )
        if not m:
            continue
        path = BOOK / f"{s['id']}.md"
        if not path.exists():
            continue
        md = path.read_text(encoding="utf-8")
        if "/academy/materials/" in md or "📎 חומרי השלב" in md:
            continue
        block = m.group(0).strip()
        # Drop HTML comments for the student-facing book page
        block = re.sub(r"<!--.*?-->", "", block).strip()
        md = md.rstrip() + "\n\n## חומרי השלב\n\n" + block + "\n"
        path.write_text(md, encoding="utf-8")
        n += 1
        print("patched", s["id"])
    print("done", n)


if __name__ == "__main__":
    main()
