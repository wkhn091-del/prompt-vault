# -*- coding: utf-8 -*-
"""
Expand thin LEARN sections + replace Drive/Docs refs with on-site guidance
across sites.json and agents.json.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "content" / "courses"
DRIVE_RE = re.compile(
    r"https?://(?:drive|docs)\.google\.com/[^\s)\]>\"']+",
    re.I,
)
FORMS_RE = re.compile(r"https?://docs\.google\.com/forms/[^\s)\]>\"']+", re.I)


def extract_goal(body: str) -> str:
    m = re.search(r"\*\*מטרה:\*\*\s*(.+)", body)
    return m.group(1).strip() if m else ""


def extract_done_when(body: str) -> str:
    m = re.search(r"DONE_WHEN[^*]*\*\*(.+?)\*\*", body)
    if m:
        return m.group(1).strip()
    m = re.search(r">\s*\*\*✓\s*DONE_WHEN:\*\*\s*(.+)", body)
    return m.group(1).strip() if m else ""


def extract_do_steps(body: str) -> list[str]:
    m = re.search(
        r"###\s*▲\s*משימה[\s\S]*?(?:`DO[^\n]*`\s*\n)?([\s\S]*?)(?=\n>\s*\*\*|`RESOURCES`|\n### |\n---|$)",
        body,
    )
    if not m:
        return []
    steps = []
    for line in m.group(1).splitlines():
        line = line.strip()
        mm = re.match(r"[-*]\s*\[[ xX]?\]\s*(.+)", line)
        if mm:
            steps.append(mm.group(1).strip())
            continue
        mm = re.match(r"\d+\.\s+(.+)", line)
        if mm:
            steps.append(mm.group(1).strip())
    return steps


def replace_drive_lines(body: str) -> str:
    """Turn Drive/Docs URL lines into on-site guidance (keep Google Forms as labeled)."""
    lines = body.split("\n")
    out: list[str] = []
    for line in lines:
        if FORMS_RE.search(line) and not DRIVE_RE.search(
            FORMS_RE.sub("", line)
        ):
            # Forms are interactive tools students may need — keep with label
            url = FORMS_RE.search(line).group(0)
            title_m = re.search(r"\*\*([^*]+)\*\*", line)
            title = title_m.group(1).strip() if title_m else "טופס Google"
            out.append(
                f"- **{title}** — טופס למילוי באתר Google Forms: {url}"
            )
            continue

        if not DRIVE_RE.search(line):
            out.append(line)
            continue

        title_m = re.search(r"📁\s*\*\*([^*]+)\*\*", line)
        if not title_m:
            title_m = re.search(r"\*\*([^*]+)\*\*", line)
        if not title_m:
            # bare URL or "עם 📁 title"
            title_m = re.search(r"📁\s*([^:：https]+)", line)
        title = (title_m.group(1).strip() if title_m else "").strip(" :·-")
        if not title or title.startswith("http"):
            title = "המדריך / הקובץ מהארסנל"

        # Drop the Drive URL; explain on-site
        out.append(
            f"- **{title}** — ההסבר והצעדים מופיעים **בדף הזה** "
            f"(סעיף «מה לומדים», המשימה, וכרטיסי הסקריפט למטה). אין צורך בדרייב."
        )
    text = "\n".join(out)
    # Clean leftover empty SCRIPT · COPY AS IS blocks that only had Drive
    text = re.sub(
        r"### ⧉ סקריפט ראשי\s*\n\s*`SCRIPT · COPY AS IS`\s*\n(?:\s*-\s*\*\*[^*]+\*\*[^\n]*אין צורך בדרייב\.\s*\n)+",
        "### ⧉ סקריפט ראשי\n\n"
        "`ON SITE`\n\n"
        "הסקריפטים המלאים מופיעים בכרטיסים למטה בדף — מעתיקים משם, בלי דרייב.\n\n",
        text,
    )
    return text


def learn_already_expanded(learn_body: str) -> bool:
    return "מה רוצים מכם" in learn_body or "איך עושים עכשיו" in learn_body


def expand_learn(body: str, stage: dict) -> str:
    m = re.search(
        r"(### ◆ מה לומדים\s*\n\s*`LEARN[^\n]*`\s*\n)([\s\S]*?)(?=\n### |\n## |\n---|$)",
        body,
    )
    if not m:
        return body

    head, learn = m.group(1), m.group(2)
    if learn_already_expanded(learn):
        return body

    goal = extract_goal(body) or stage.get("goal") or stage.get("title") or ""
    done = extract_done_when(body)
    steps = extract_do_steps(body)

    # Keep existing learn content (minus pure Drive lines already replaced)
    existing = learn.strip()
    # If existing is only a short bullet list, keep it under בקצרה
    words = len(re.findall(r"\w+", existing, re.U))

    parts = [head]
    parts.append("**מה רוצים מכם כאן (במילים פשוטות):**\n")
    want = done or goal
    parts.append(f"{want}\n")
    if goal and done and goal != done:
        parts.append(f"\n**מטרת השלב:** {goal}\n")

    if steps:
        parts.append("\n### איך עושים עכשיו\n\n")
        for i, step in enumerate(steps, 1):
            parts.append(f"{i}. {step}\n")
        parts.append("\n")

    if existing:
        # Avoid duplicating if existing already starts with same text
        parts.append("### בקצרה — מה לומדים\n\n")
        parts.append(existing)
        if not existing.endswith("\n"):
            parts.append("\n")
        parts.append("\n")

    if words < 40 and not steps:
        parts.append(
            "**טיפ למתחילים:** גוללים למטה לכרטיסי הסקריפט ולמשימה — "
            "שם כתוב בדיוק מה להדביק ומה לסמן כבוצע.\n\n"
        )

    new_learn = "".join(parts)
    return body[: m.start()] + new_learn + body[m.end() :]


def process_course(path: Path) -> dict:
    data = json.loads(path.read_text(encoding="utf-8"))
    changed = 0
    for s in data["stages"]:
        old = s["body_md"]
        new = replace_drive_lines(old)
        new = expand_learn(new, s)
        # Final sweep: any remaining drive/docs file URLs (not forms)
        new = DRIVE_RE.sub("", new)
        new = re.sub(r"[ \t]+\n", "\n", new)
        new = re.sub(r"\n{3,}", "\n\n", new)
        if new != old:
            s["body_md"] = new
            changed += 1
    path.write_text(
        json.dumps(data, ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    return {"file": path.name, "stages": len(data["stages"]), "changed": changed}


def main() -> None:
    for name in ("sites.json", "agents.json"):
        stats = process_course(ROOT / name)
        print(stats)


if __name__ == "__main__":
    main()
