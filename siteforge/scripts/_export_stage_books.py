# -*- coding: utf-8 -*-
"""Export per-stage book markdown into siteforge/content/book/{course}/ for deploy."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# Our canonical book (v2.3 full) — not Claude drafts / not slim v2.2
BOOK_SRC = ROOT / "content" / "imported" / "course1-book-doc.txt"
OUT_SITES = ROOT / "content" / "book" / "sites"
OUT_AGENTS = ROOT / "content" / "book" / "agents"
SITES = ROOT / "content" / "courses" / "sites.json"
AGENTS = ROOT / "content" / "courses" / "agents.json"

GLOSSARY = [
    (
        r"\.?env\.local|ENV\b|environment",
        ".env.local (ENV)",
        "קובץ טקסט סודי על המחשב שלכם. שמים בו מפתחות API וסיסמאות של הפרויקט. "
        "רק אצלכם — לא שולחים לצ׳אט, לא מעתיקים ל-GitHub, לא שולחים למנטור.",
    ),
    (
        r"\bAPI\b|מפתח API",
        "מפתח API",
        "כמו סיסמה שמאפשרת לתוכנה שלכם לדבר עם שירות חיצוני (Claude, Telegram, Google וכו'). "
        "שומרים רק ב-.env.local / Bitwarden.",
    ),
    (
        r"\b2FA\b|דו-שלבי|אימות דו",
        "2FA (אימות דו-שלבי)",
        "בנוסף לסיסמה מבקשים קוד מהטלפון. בלי זה מי שגונב סיסמה נכנס לחשבון.",
    ),
    (
        r"\bRTL\b|מימין לשמאל",
        "RTL",
        "כיוון כתיבה מימין לשמאל — חובה לעברית באתר (`dir=\"rtl\"`).",
    ),
    (
        r"\bCursor\b",
        "Cursor",
        "תוכנת העבודה שבה בונים את האתר ומדביקים סקריפטים לבינה המלאכותית.",
    ),
    (
        r"\blocalhost\b",
        "localhost",
        "האתר רץ אצלכם במחשב בלבד (למשל localhost:3000) — עדיין לא באוויר לכולם.",
    ),
    (
        r"\bBitwarden\b|מנהל סיסמאות",
        "Bitwarden",
        "כספת סיסמאות — שומרים שם סיסמאות ומפתחות, לא בפתק ולא בצ׳אט.",
    ),
    (
        r"\bWebhook\b",
        "Webhook",
        "כתובת שמקבלת הודעות אוטומטיות משירות אחר (למשל טלגרם → השרת שלכם).",
    ),
    (
        r"\bNext\.js\b",
        "Next.js",
        "מסגרת לבניית אתרים מודרניים שרצה עם Node על המחשב ואחר כך באוויר.",
    ),
    (
        r"file://",
        "file://",
        "פתיחת קובץ בלחיצה כפולה בדפדפן — לא מומלץ. משתמשים בתצוגה מקדימה מקומית / Live Server.",
    ),
]


def clean(s: str) -> str:
    s = s.replace("\u200e", "").replace("\u200f", "").replace("\xa0", " ")
    s = re.sub(r"«טיוטה\s*[—\-–]\s*לאישור»\s*", "", s)
    s = re.sub(r"טיוטה\s*[—\-–]\s*לאישור[^\n]*", "", s)
    s = re.sub(r"^`?[A-Z][A-Z0-9 ·./\-]{2,}`?\s*$", "", s, flags=re.M)
    s = re.sub(r"^LEARN[^\n]*$", "", s, flags=re.M)
    s = re.sub(r"^MANUAL STEPS[^\n]*$", "", s, flags=re.M)
    s = re.sub(r"^SCRIPT[^\n]*$", "", s, flags=re.M)
    s = re.sub(r"^UNLOCKS[^\n]*$", "", s, flags=re.M)
    s = re.sub(r"^DO ·[^\n]*$", "", s, flags=re.M)
    s = re.sub(r"^QUIZ[^\n]*$", "", s, flags=re.M)
    s = re.sub(r"^M\d+ · STAGE[^\n]*$", "", s, flags=re.M)
    s = re.sub(r"מקור:\s*[^\n]+", "", s)
    s = re.sub(r"\n{3,}", "\n\n", s)
    return s.strip()


def parse_chapters(text: str) -> dict[str, str]:
    matches = list(
        re.finditer(r"^שלב\s+(\d+[א-ת]?)\s*[—\-–]\s*(.+)$", text, re.M)
    )
    out: dict[str, str] = {}
    for i, m in enumerate(matches):
        start = m.start()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        out[f"st-{m.group(1)}"] = text[start:end]
    return out


def glossary_for(text: str) -> str:
    lines = ["## מילון למתחילים (חובה לקרוא לפני המשימה)", ""]
    found = 0
    for pat, title, he in GLOSSARY:
        if re.search(pat, text, flags=re.I):
            lines.append(f"**{title}** — {he}")
            lines.append("")
            found += 1
    if not found:
        return ""
    return "\n".join(lines)


def chapter_to_book_md(sid: str, title: str, chunk: str) -> str:
    body = clean(chunk)
    # Drop quiz / resources tails from book page (keep teaching)
    body = re.split(
        r"\n(?:◎\s*חידון|RESOURCES|▲\s*משימה|MEDAL)",
        body,
        maxsplit=1,
    )[0]
    gloss = glossary_for(body + " " + title)
    parts = [
        f"# ספר ההסבר — {title}",
        "",
        f"_שלב `{sid}` בקורס אתרים_",
        "",
    ]
    if gloss:
        parts.append(gloss)
    parts.append("## ההסבר המלא של השלב")
    parts.append("")
    parts.append(body)
    parts.append("")
    return "\n".join(parts)


def agents_book_from_stage(stage: dict) -> str:
    body = stage.get("body_md") or ""
    # Take learn + בקצרה until mission
    m = re.search(
        r"(### ◆ מה לומדים[\s\S]*?)(?=\n### ▲ משימה|\n### ◎|\n---\s*$)",
        body,
    )
    chunk = m.group(1) if m else body[:4000]
    chunk = clean(chunk)
    title = stage.get("title") or stage["id"]
    gloss = glossary_for(chunk + " " + title)
    parts = [
        f"# ספר ההסבר — {title}",
        "",
        f"_שלב `{stage['id']}` בקורס סוכנים_",
        "",
    ]
    if gloss:
        parts.append(gloss)
    parts.append("## ההסבר המלא של השלב")
    parts.append("")
    parts.append(chunk)
    parts.append("")
    return "\n".join(parts)


def inject_glossary_into_course_body(body: str, gloss_md: str) -> str:
    """Put glossary right after מה לומדים / ספר banner so students see ENV etc."""
    if not gloss_md or "**`.env.local" in body or "**ENV" in body and "מילון למתחילים" in body:
        if "מילון למתחילים" in body:
            return body
    block = "\n" + gloss_md.replace("## מילון", "#### מילון") + "\n"
    if "### ◆ ספר ההסבר" in body:
        return body.replace("### ◆ ספר ההסבר", "### ◆ ספר ההסבר\n" + block, 1)
    if "### ◆ מה לומדים" in body:
        # after heading
        return re.sub(
            r"(### ◆ מה לומדים\n)",
            r"\1" + block,
            body,
            count=1,
        )
    return body


def main() -> None:
    OUT_SITES.mkdir(parents=True, exist_ok=True)
    OUT_AGENTS.mkdir(parents=True, exist_ok=True)

    chapters = parse_chapters(BOOK_SRC.read_text(encoding="utf-8"))
    sites = json.loads(SITES.read_text(encoding="utf-8"))
    n = 0
    for s in sites["stages"]:
        sid = s["id"]
        chunk = chapters.get(sid)
        if not chunk:
            continue
        md = chapter_to_book_md(sid, s.get("title") or sid, chunk)
        (OUT_SITES / f"{sid}.md").write_text(md, encoding="utf-8")
        gloss = glossary_for(md)
        old = s.get("body_md") or ""
        new = inject_glossary_into_course_body(old, gloss)
        if new != old:
            s["body_md"] = new
            n += 1
        print("sites book", sid, len(md))
    SITES.write_text(
        json.dumps(sites, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    agents = json.loads(AGENTS.read_text(encoding="utf-8"))
    na = 0
    for s in agents["stages"]:
        md = agents_book_from_stage(s)
        (OUT_AGENTS / f"{s['id']}.md").write_text(md, encoding="utf-8")
        gloss = glossary_for(md)
        old = s.get("body_md") or ""
        new = inject_glossary_into_course_body(old, gloss)
        if new != old:
            s["body_md"] = new
            na += 1
        print("agents book", s["id"], len(md))
    AGENTS.write_text(
        json.dumps(agents, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print("sites bodies with glossary", n, "agents", na)


if __name__ == "__main__":
    main()
