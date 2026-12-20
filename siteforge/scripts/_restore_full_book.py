# -*- coding: utf-8 -*-
"""
Restore FULL beginner book text into every sites stage (and enrich agents).
Does NOT replace missions — only the explanation book section.
Adds content; never thins educational prose.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# Our canonical book (v2.3 full). Parse with first-occurrence-only (see _replace_with_our_book_v23).
BOOK = ROOT / "content" / "imported" / "course1-book-doc.txt"
SITES = ROOT / "content" / "courses" / "sites.json"
AGENTS = ROOT / "content" / "courses" / "agents.json"


def clean(s: str) -> str:
    s = s.replace("\u200e", "").replace("\u200f", "").replace("\xa0", " ")
    s = re.sub(r"«טיוטה\s*[—\-–]\s*לאישור»\s*", "", s)
    s = re.sub(r"טיוטה\s*[—\-–]\s*לאישור[^\n]*", "", s)
    s = re.sub(r"^`?[A-Z][A-Z0-9 ·./\-]{2,}`?\s*$", "", s, flags=re.M)
    s = re.sub(r"^LEARN[^\n]*$", "", s, flags=re.M)
    s = re.sub(r"^MANUAL STEPS[^\n]*$", "", s, flags=re.M)
    s = re.sub(r"^FROM SOURCE[^\n]*$", "", s, flags=re.M)
    s = re.sub(r"^M\d+ · STAGE[^\n]*$", "", s, flags=re.M)
    s = re.sub(r"מקור:\s*[^\n]+", "", s)
    s = re.sub(r"\n{3,}", "\n\n", s)
    return s.strip()


def parse_book_chapters(text: str) -> dict[str, str]:
    matches = list(
        re.finditer(r"^שלב\s+(\d+[א-ת]?)\s*[—\-–]\s*(.+)$", text, re.M)
    )
    out: dict[str, str] = {}
    for i, m in enumerate(matches):
        num = m.group(1)
        start = m.start()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        out[f"st-{num}"] = text[start:end]
    return out


def extract_teaching(chunk: str) -> str:
    """Full teaching body: goal + learn + do/don't + manual steps (not mission/quiz)."""
    chunk = clean(chunk)
    # Cut before mission / resources / quiz / medal
    cut = re.search(
        r"\n(?:▲\s*משימה|RESOURCES|◎\s*חידון|MEDAL|⭐\s*בונוס)",
        chunk,
    )
    head = chunk[: cut.start()] if cut else chunk

    # Drop title line "שלב N — ..."
    head = re.sub(r"^שלב\s+\d+[א-ת]?\s*[—\-–][^\n]*\n+", "", head)

    # Goal
    goal_m = re.search(r"^מטרה:\s*(.+)$", head, re.M)
    goal = goal_m.group(1).strip() if goal_m else ""

    # Learn section — keep ALL teaching lines (bullets + sub-bullets)
    learn_block = ""
    lm = re.search(
        r"◆\s*מה לומדים([\s\S]*?)(?=\n\s*(?:✓\s*עושים|✕\s*לא עושים|✋|⧉|▲|↪|RESOURCES)|"
        r"\n\s*טיוטה\s*[—\-–]\s*לאישור\s*·\s*עושים|\Z)",
        head,
    )
    if lm:
        bullets: list[str] = []
        for line in lm.group(1).splitlines():
            raw = line.strip()
            if not raw:
                continue
            line = raw.lstrip("*·•").strip()
            # numbered sub-points under a bullet
            line = re.sub(r"^\d+\.\s+", "", line)
            if len(line) < 12:
                continue
            if line.startswith(("LEARN", "FROM", "M0", "M1", "SCRIPT", "UNLOCKS")):
                continue
            if line.startswith(("מקור:", "טיוטה")):
                continue
            bullets.append(line)
        if bullets:
            learn_block = "\n".join(f"- {b}" for b in bullets)
    # Fallback: if still empty, take every substantial line before mission
    if not learn_block:
        fallback: list[str] = []
        for line in head.splitlines():
            line = line.strip().lstrip("*·•").strip()
            if len(line) < 40:
                continue
            if line.startswith(
                ("שלב ", "מטרה:", "מקור:", "###", "◆", "✓", "✕", "✋", "☑", "☐")
            ):
                continue
            fallback.append(line)
        if fallback:
            learn_block = "\n".join(f"- {b}" for b in fallback[:20])

    # Do / don't table
    do: list[str] = []
    dont: list[str] = []
    for line in head.splitlines():
        if "\t" in line:
            parts = [p.strip() for p in line.split("\t") if p.strip()]
            if len(parts) >= 2 and "עושים" not in parts[0] and "לא עושים" not in parts[0]:
                if len(parts[0]) > 4 and len(parts[1]) > 4:
                    do.append(parts[0])
                    dont.append(parts[1])

    # Manual steps section
    manual = ""
    mm = re.search(
        r"✋[^\n]*\n([\s\S]*?)(?=\n↪|\n▲|\nRESOURCES|\n◎|\Z)",
        head,
    )
    if mm:
        steps = []
        for line in mm.group(1).splitlines():
            line = line.strip()
            line = re.sub(r"^\d+\.\s*", "", line)
            line = re.sub(r"^☐\s*", "", line)
            if len(line) < 15:
                continue
            if line.startswith(("MANUAL", "טיוטה", "✋")):
                continue
            steps.append(line)
        if steps:
            manual = "\n".join(f"{i}. {s}" for i, s in enumerate(steps, 1))

    parts: list[str] = ["### ◆ ספר ההסבר", ""]
    if goal:
        parts.append(f"**למה השלב הזה קיים:** {goal}")
        parts.append("")
        parts.append(
            "**במילים פשוטות:** קוראים את ההסבר למטה עד הסוף — אחר כך עושים את המשימה. "
            "אם מופיע מונח באנגלית, יש לידו הסבר קצר."
        )
        parts.append("")

    if learn_block:
        parts.append("#### מה לומדים כאן (ההסבר המלא)")
        parts.append("")
        parts.append(learn_block)
        parts.append("")

    if do or dont:
        parts.append("#### ✓ עושים / ✕ לא עושים")
        parts.append("")
        parts.append("| ✓ עושים | ✕ לא עושים |")
        parts.append("|---|---|")
        for i in range(max(len(do), len(dont))):
            a = do[i] if i < len(do) else ""
            b = dont[i] if i < len(dont) else ""
            parts.append(f"| {a} | {b} |")
        parts.append("")

    if manual:
        parts.append("#### איך עושים ביד (פירוט מלא)")
        parts.append("")
        parts.append(manual)
        parts.append("")

    return "\n".join(parts).strip() + "\n"


def replace_learn_section(body: str, book: str) -> str:
    """Replace מה לומדים / ספר ההסבר block; keep mission + resources + quiz."""
    # Use lambda so Windows paths like C:\Projects are not treated as regex escapes
    injection = "### ◆ מה לומדים\n\n" + book + "\n"
    pattern = re.compile(
        r"### ◆ מה לומדים[\s\S]*?(?=\n### ⧉|\n### ▲|\n### ◎|\n---\s*$)",
    )
    if pattern.search(body):
        return pattern.sub(lambda _m: injection, body, count=1)

    pattern2 = re.compile(
        r"### ◆ ספר ההסבר[\s\S]*?(?=\n### ⧉|\n### ▲|\n### ◎|\n---\s*$)",
    )
    if pattern2.search(body):
        return pattern2.sub(lambda _m: book + "\n", body, count=1)

    # Insert before mission
    m = re.search(r"\n### ▲ משימה", body)
    if m:
        return body[: m.start()] + "\n\n" + injection + body[m.start() :]
    return body.rstrip() + "\n\n" + book + "\n"


def enrich_agents_stage(body: str) -> str:
    """Agents: keep full LEARN; ADD beginner framing — never thin existing prose."""
    t = body
    t = re.sub(r"^`LEARN`\s*$", "", t, flags=re.M)
    t = re.sub(r"^`LEARN[^\n]*`\s*$", "", t, flags=re.M)
    gm = re.search(r"\*\*מטרה:\*\*\s*(.+)", t)
    goal = gm.group(1).strip() if gm else ""

    if goal and "למה השלב הזה קיים" not in t and "### ◆ מה לומדים" in t:
        t = t.replace(
            "### ◆ מה לומדים",
            "### ◆ מה לומדים\n\n"
            f"**למה השלב הזה קיים:** {goal}\n\n"
            "**במילים פשוטות:** קוראים את «מה לומדים» ו«בקצרה» עד הסוף לפני המשימה. "
            "החידון בודק את מה שכתוב כאן.\n",
            1,
        )
    elif goal and "במילים פשוטות" not in t:
        t = re.sub(
            r"(\*\*מטרה:\*\*[^\n]+\n)",
            r"\1\n**במילים פשוטות:** קוראים את כל ההסבר למטה לפני המשימה והחידון.\n\n",
            t,
            count=1,
        )
    t = re.sub(r"\n{3,}", "\n\n", t)
    return t


def main() -> None:
    chapters = parse_book_chapters(BOOK.read_text(encoding="utf-8"))
    print("book chapters", len(chapters))

    sites = json.loads(SITES.read_text(encoding="utf-8"))
    n = 0
    for s in sites["stages"]:
        sid = s["id"]
        chunk = chapters.get(sid)
        if not chunk:
            continue
        book = extract_teaching(chunk)
        if len(book) < 200:
            print("skip thin extract", sid, len(book))
            continue
        old = s.get("body_md") or ""
        new = replace_learn_section(old, book)
        if new != old:
            s["body_md"] = new
            n += 1
            print(f"sites {sid}: book {len(book)} chars")
    SITES.write_text(
        json.dumps(sites, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print("sites updated", n)

    agents = json.loads(AGENTS.read_text(encoding="utf-8"))
    na = 0
    for s in agents["stages"]:
        old = s.get("body_md") or ""
        new = enrich_agents_stage(old)
        if new != old:
            s["body_md"] = new
            na += 1
    AGENTS.write_text(
        json.dumps(agents, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print("agents enriched", na)


if __name__ == "__main__":
    main()
