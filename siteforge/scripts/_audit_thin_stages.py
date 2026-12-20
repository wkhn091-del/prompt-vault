# -*- coding: utf-8 -*-
"""Find stages that still lean on Drive or have thin LEARN sections."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "content" / "courses"


def analyze(path: Path) -> None:
    data = json.loads(path.read_text(encoding="utf-8"))
    print(f"\n=== {path.name} ({data.get('id')}) stages={len(data['stages'])} ===")
    drive_n = 0
    thin = []
    for s in data["stages"]:
        body = s.get("body_md") or ""
        drive = re.findall(r"https?://(?:drive|docs)\.google\.com[^\s)\]>\"']+", body)
        learn = re.search(
            r"### ◆ מה לומדים([\s\S]*?)(?=\n### |\n## |\n---|$)",
            body,
        )
        learn_txt = learn.group(1) if learn else ""
        bullets = re.findall(r"^\s*[-*]\s+.+$", learn_txt, re.M)
        # thin = mostly short name-drop bullets, or Drive in body
        words = len(re.findall(r"\w+", learn_txt, re.U))
        is_thin = bool(drive) or (len(bullets) >= 3 and words < 120)
        if drive:
            drive_n += 1
        if is_thin or drive:
            thin.append(
                {
                    "id": s["id"],
                    "n": s.get("n"),
                    "title": s.get("title"),
                    "drive": len(drive),
                    "bullets": len(bullets),
                    "learn_words": words,
                    "sample_drive": drive[:2],
                }
            )
    print(f"stages with drive urls: {drive_n}")
    print(f"thin/drive candidates: {len(thin)}")
    for t in thin:
        print(
            f"  {t['id']:6} n={t['n']!s:>4} drive={t['drive']} "
            f"bullets={t['bullets']} words={t['learn_words']}  {t['title']}"
        )


def main() -> None:
    for name in ("sites.json", "agents.json"):
        analyze(ROOT / name)


if __name__ == "__main__":
    main()
