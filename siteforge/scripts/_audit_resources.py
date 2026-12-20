# -*- coding: utf-8 -*-
from __future__ import annotations

import json
import re
from collections import Counter
from pathlib import Path
from urllib.parse import urlparse

PATH = Path(__file__).resolve().parents[1] / "content" / "courses" / "sites.json"


def main() -> None:
    data = json.loads(PATH.read_text(encoding="utf-8"))
    hosts: Counter[str] = Counter()
    bare = 0
    for s in data["stages"]:
        m = re.search(
            r"`RESOURCES`\s*\n([\s\S]*?)(?=\n### |\n---|$)",
            s["body_md"],
        )
        if not m:
            continue
        urls = re.findall(r"https?://[^\s)\]>\"']+", m.group(1))
        if urls:
            bare += 1
            for u in urls:
                hosts[urlparse(u).netloc] += 1
    print("stages with resource urls", bare)
    for h, c in hosts.most_common(30):
        print(c, h)
    st = next(x for x in data["stages"] if x["id"] == "st-49")
    m = re.search(r"`RESOURCES`[\s\S]*?(?=\n### |\n---|$)", st["body_md"])
    print("--- st-49 ---")
    print(m.group(0) if m else "none")


if __name__ == "__main__":
    main()
