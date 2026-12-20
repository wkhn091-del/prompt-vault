# -*- coding: utf-8 -*-
"""Rewrite leftover 📁 lines (Drive titles without URLs) to on-site guidance."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "content" / "courses"


def rewrite_line(line: str) -> str:
    if "📁" not in line:
        return line
    if "http" in line or "אין צורך בדרייב" in line:
        return line
    # Extract a readable title
    title_m = re.search(r"📁\s*\*\*([^*]+)\*\*", line)
    if not title_m:
        title_m = re.search(r"📁\s*(.+)$", line)
    title = (title_m.group(1).strip() if title_m else "חומר מהארסנל").rstrip(" :·-")
    title = re.sub(r"\s+", " ", title)
    bullet = line.lstrip().startswith(("-", "*"))
    prefix = "- " if bullet or line.lstrip().startswith("📁") else ""
    return (
        f"{prefix}**{title}** — מפורט בדף הזה (מה לומדים / משימה / כרטיסי סקריפט). "
        f"אין צורך בדרייב."
    )


def main() -> None:
    for name in ("sites.json", "agents.json"):
        path = ROOT / name
        data = json.loads(path.read_text(encoding="utf-8"))
        n = 0
        for s in data["stages"]:
            lines = s["body_md"].split("\n")
            new_lines = []
            for line in lines:
                nl = rewrite_line(line)
                if nl != line:
                    n += 1
                new_lines.append(nl)
            s["body_md"] = "\n".join(new_lines)
        path.write_text(
            json.dumps(data, ensure_ascii=False, indent=1) + "\n",
            encoding="utf-8",
        )
        print(name, "rewrote", n, "lines")


if __name__ == "__main__":
    main()
