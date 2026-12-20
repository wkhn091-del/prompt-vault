# -*- coding: utf-8 -*-
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "content" / "courses"


def main() -> None:
    for name in ("sites.json", "agents.json"):
        data = json.loads((ROOT / name).read_text(encoding="utf-8"))
        print(f"\n===== {name} =====")
        for s in data["stages"]:
            body = s["body_md"]
            for m in re.finditer(
                r"([^\n]{0,80})(https?://(?:drive|docs)\.google\.com[^\s)\]>\"']+)",
                body,
            ):
                ctx = (m.group(1) + m.group(2)[:60]).replace("\n", " ")
                print(f"{s['id']:6} | {ctx[:140]}")


if __name__ == "__main__":
    main()
