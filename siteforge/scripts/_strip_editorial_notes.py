# -*- coding: utf-8 -*-
"""Remove editorial 'פער אמיתי' / draft notes from student-facing course bodies."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "content" / "courses"


def clean(body: str) -> str:
    t = body
    # Inline gap flags on script titles
    t = re.sub(
        r"\s*[—\-–]\s*\*\*חדש\*\*\s*⚑?\s*\(פער אמיתי:[^)]*\)",
        "",
        t,
    )
    t = re.sub(
        r"\s*\*\*חדש\*\*\s*⚑?\s*\(פער אמיתי:[^)]*\)",
        "",
        t,
    )
    t = re.sub(r"\s*\(פער אמיתי:[^)]*\)", "", t)
    t = re.sub(r"פער אמיתי:\s*[^\n]*", "", t)
    # Draft markers not for students
    t = re.sub(r"«טיוטה\s*[—\-–]\s*לאישור»\s*", "", t)
    t = re.sub(r"\(טיוטה\s*[—\-–]\s*לאישור[^)]*\)", "", t)
    t = re.sub(r"\n{3,}", "\n\n", t)
    return t


def main() -> None:
    for name in ("sites.json", "agents.json"):
        path = ROOT / name
        data = json.loads(path.read_text(encoding="utf-8"))
        n = 0
        for s in data["stages"]:
            # Also clean script notes
            for sc in s.get("scripts") or []:
                if sc.get("note"):
                    nn = clean(sc["note"])
                    if nn != sc["note"]:
                        sc["note"] = nn
                        n += 1
                if sc.get("text") and "פער אמיתי" in sc["text"]:
                    sc["text"] = clean(sc["text"])
                    n += 1
            old = s["body_md"]
            new = clean(old)
            if new != old:
                s["body_md"] = new
                n += 1
        path.write_text(
            json.dumps(data, ensure_ascii=False, indent=1) + "\n",
            encoding="utf-8",
        )
        print(name, "cleaned touches", n)


if __name__ == "__main__":
    main()
