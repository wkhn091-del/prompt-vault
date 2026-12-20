# -*- coding: utf-8 -*-
"""Remove 'already in the book' cryptic script cross-refs from course JSON."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "content" / "courses"
PAT = re.compile(
    r"^[ \t]*⧉?\s*\*?\*?כבר מופיעים בספר במלואם:?\*?\*?[^\n]*\n?",
    re.M | re.I,
)
PAT2 = re.compile(r"⧉?\s*\*\*כבר מופיעים בספר במלואם:\*\*\s*[^\n]*", re.I)


def main() -> None:
    for name in ("sites.json", "agents.json"):
        path = ROOT / name
        data = json.loads(path.read_text(encoding="utf-8"))
        n = 0
        for s in data["stages"]:
            old = s["body_md"]
            new = PAT.sub("", old)
            new = PAT2.sub("", new)
            new = re.sub(r"\n{3,}", "\n\n", new)
            if new != old:
                s["body_md"] = new
                n += 1
        path.write_text(
            json.dumps(data, ensure_ascii=False, indent=1) + "\n",
            encoding="utf-8",
        )
        print(name, "stages cleaned", n)


if __name__ == "__main__":
    main()
