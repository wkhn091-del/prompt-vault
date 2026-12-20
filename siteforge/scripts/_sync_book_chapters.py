# -*- coding: utf-8 -*-
"""Inject a clean per-stage book chapter (no machine tags, no cross-stage bleed)."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BOOK = ROOT / "content" / "imported" / "course1-book-doc.txt"
COURSES = ROOT / "content" / "courses"
MARKER_S = "<<<BOOK_CHAPTER>>>"
MARKER_E = "<<<END_BOOK_CHAPTER>>>"


def stage_id_from_num(num: str) -> str:
    return f"st-{num}"


def parse_book_chapters(text: str) -> dict[str, str]:
    matches = list(
        re.finditer(r"^שלב\s+(\d+[א-ת]?)\s*[—\-–]\s*(.+)$", text, re.M)
    )
    out: dict[str, str] = {}
    for i, m in enumerate(matches):
        num = m.group(1)
        start = m.start()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        out[stage_id_from_num(num)] = text[start:end]
    return out


def clean_ltr_marks(s: str) -> str:
    return s.replace("\u200e", "").replace("\u200f", "").replace("\xa0", " ")


def header_only(chunk: str) -> str:
    """Cut before inlined scripts so we don't pick up script 'מטרה' lines."""
    cut = re.search(
        r"(?:⧉\s*סקריפט|SCRIPT ·|📍\s*איפה מדביקים|# תפקיד)",
        chunk,
    )
    return chunk[: cut.start()] if cut else chunk[:2500]


def extract_goal(chunk: str, stage: dict) -> str:
    head = header_only(chunk)
    m = re.search(r"^מטרה:\s*(.+)$", head, re.M)
    if m:
        return clean_ltr_marks(m.group(1)).strip()
    # Fall back to body goal already in stage
    bm = re.search(r"\*\*מטרה:\*\*\s*(.+)", stage.get("body_md") or "")
    if bm:
        return bm.group(1).strip()
    return stage.get("title") or ""


def extract_learn_bullets(chunk: str) -> list[str]:
    head = header_only(chunk)
    m = re.search(
        r"◆\s*מה לומדים([\s\S]*?)(?=\n\s*(?:טיוטה|✓ עושים|⧉|▲|◎)|\Z)",
        head,
    )
    if not m:
        return []
    bullets = []
    for line in m.group(1).splitlines():
        line = clean_ltr_marks(line).strip().lstrip("*·•").strip()
        if not line or "LEARN" in line or "FROM SOURCE" in line:
            continue
        if len(line) < 8:
            continue
        bullets.append(line)
    return bullets[:10]


def extract_do_dont(chunk: str) -> tuple[list[str], list[str]]:
    head = header_only(chunk)
    do: list[str] = []
    dont: list[str] = []
    for line in head.splitlines():
        line = clean_ltr_marks(line).strip()
        if "\t" in line:
            parts = [p.strip() for p in line.split("\t") if p.strip()]
            if len(parts) >= 2 and "עושים" not in parts[0]:
                do.append(parts[0])
                dont.append(parts[1])
    return [x for x in do if len(x) > 4][:6], [x for x in dont if len(x) > 4][:6]


def extract_mission(chunk: str) -> list[str]:
    m = re.search(
        r"▲\s*משימה[\s\S]*?(?:DO[^\n]*\n)?([\s\S]*?)(?=✓\s*DONE_WHEN|RESOURCES|◎|⭐|\Z)",
        chunk,
    )
    if not m:
        return []
    steps = []
    for line in m.group(1).splitlines():
        line = clean_ltr_marks(line).strip()
        line = re.sub(r"^[☐□\[\]\s\*·•\-]+", "", line).strip()
        if len(line) > 8 and not line.startswith(("DO", "STEPS", "#")):
            steps.append(line)
    return steps[:8]


def extract_done_when(chunk: str) -> str:
    m = re.search(r"DONE_WHEN\s*\n+\s*(.+)", chunk)
    return clean_ltr_marks(m.group(1)).strip() if m else ""


def extract_script_goals_from_stage(stage: dict) -> list[tuple[str, str]]:
    """Only scripts that belong to THIS stage object."""
    out = []
    for sc in stage.get("scripts") or []:
        sid = sc.get("id") or ""
        if not sid or sid in ("html", "script"):
            continue
        text = sc.get("text") or ""
        m = re.search(r"#\s*מטרה\s*\n+([^\n#]+)", text)
        goal = (m.group(1).strip() if m else "")[:180]
        if not goal:
            note = sc.get("note") or ""
            tm = re.search(r"·\s*([^*·]+?)\s*·", note)
            goal = (tm.group(1).strip() if tm else sid)[:180]
        out.append((sid, goal))
    return out


def build_book_block(stage: dict, chunk: str) -> str:
    chunk = clean_ltr_marks(chunk)
    goal = extract_goal(chunk, stage)
    learn = extract_learn_bullets(chunk)
    do, dont = extract_do_dont(chunk)
    mission = extract_mission(chunk)
    done = extract_done_when(chunk)
    scripts = extract_script_goals_from_stage(stage)

    lines: list[str] = [
        MARKER_S,
        "### ◆ ספר ההסבר",
        "",
        f"**למה השלב הזה קיים:** {goal}",
        "",
    ]
    if learn:
        lines.append("**מה לומדים כאן:**")
        lines.append("")
        for b in learn:
            lines.append(f"- {b}")
        lines.append("")
    if scripts:
        lines.append("**הסקריפטים של השלב הזה בלבד:**")
        lines.append("")
        for sid, g in scripts:
            lines.append(f"- `{sid}` — {g}")
        lines.append("")
    if do or dont:
        lines.append("| ✓ עושים | ✕ לא עושים |")
        lines.append("|---|---|")
        for i in range(max(len(do), len(dont), 1)):
            a = do[i] if i < len(do) else ""
            b = dont[i] if i < len(dont) else ""
            if a or b:
                lines.append(f"| {a} | {b} |")
        lines.append("")
    if mission:
        lines.append("**איך עושים עכשיו:**")
        lines.append("")
        for i, step in enumerate(mission, 1):
            lines.append(f"{i}. {step}")
        lines.append("")
    if done:
        lines.append(f"> **✓ DONE_WHEN:** {done}")
        lines.append("")
    lines.append(MARKER_E)
    return "\n".join(lines)


def strip_old_book(body: str) -> str:
    body = re.sub(
        rf"{re.escape(MARKER_S)}[\s\S]*?{re.escape(MARKER_E)}\n?",
        "",
        body,
    )
    body = re.sub(
        r"<!--\s*/?BOOK_CHAPTER\s*-->[\s\S]*?<!--\s*/BOOK_CHAPTER\s*-->\n?",
        "",
        body,
    )
    # Remove duplicate thin LEARN wrappers / machine tags
    body = re.sub(r"^`LEARN · FROM SOURCE v2\.1`\s*$", "", body, flags=re.M)
    body = re.sub(r"^`BOOK · FROM DESIGNED v2\.3`\s*$", "", body, flags=re.M)
    body = re.sub(
        r"\*\*מה רוצים מכם כאן \(במילים פשוטות\):\*\*[^\n]*\n*",
        "",
        body,
    )
    body = re.sub(
        r"בקורס של SiteForge הספר והסקריפטים הם אותו דבר:[^\n]*\n*",
        "",
        body,
    )
    body = re.sub(r"\n{3,}", "\n\n", body)
    return body


def inject_into_body(body: str, block: str) -> str:
    body = strip_old_book(body)
    m = re.search(
        r"(### ◆ מה לומדים\s*\n)",
        body,
    )
    if m:
        # Replace from מה לומדים until next major section with clean book
        m2 = re.search(
            r"### ◆ מה לומדים[\s\S]*?(?=\n### ⧉|\n### ▲|\n### ◎|\n---|\Z)",
            body,
        )
        if m2:
            return (
                body[: m2.start()]
                + "### ◆ מה לומדים\n\n"
                + block
                + "\n"
                + body[m2.end() :]
            )
    m3 = re.search(r"\n### ⧉", body)
    if m3:
        return body[: m3.start()] + "\n\n" + block + "\n" + body[m3.start() :]
    return body.rstrip() + "\n\n" + block + "\n"


def process(path: Path, chapters: dict[str, str]) -> int:
    data = json.loads(path.read_text(encoding="utf-8"))
    n = 0
    for s in data["stages"]:
        sid = s["id"]
        chunk = chapters.get(sid)
        if not chunk:
            # Still strip machine tags
            old = s.get("body_md") or ""
            new = strip_old_book(old)
            if new != old:
                s["body_md"] = new
                n += 1
            continue
        old = s.get("body_md") or ""
        new = inject_into_body(old, build_book_block(s, chunk))
        # Never persist sync markers in student-facing content
        new = new.replace(MARKER_S, "").replace(MARKER_E, "")
        new = re.sub(r"\n{3,}", "\n\n", new)
        if new != old:
            s["body_md"] = new
            n += 1
            print(f"OK {sid}")
    path.write_text(
        json.dumps(data, ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    return n


def main() -> None:
    chapters = parse_book_chapters(BOOK.read_text(encoding="utf-8"))
    print("chapters", len(chapters))
    print("updated", process(COURSES / "sites.json", chapters))


if __name__ == "__main__":
    main()
