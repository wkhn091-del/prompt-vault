# -*- coding: utf-8 -*-
"""Align every stage: book page + glossary + quiz-prep teaching that covers quiz concepts."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BOOK_SRC = ROOT / "content" / "imported" / "course1-v2.2-designed-book.txt"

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
        r"\bVercel\b",
        "Vercel",
        "המקום שמעלים אליו את האתר לאוויר (Production) — כולל משתני סביבה בשרת.",
    ),
    (
        r"\bGitHub\b",
        "GitHub",
        "מקום לשמור את הקוד בענן, עם היסטוריה וגיבוי — לא שמים שם סודות.",
    ),
    (
        r"\bTailwind\b",
        "Tailwind",
        "שיטת עיצוב עם מחלקות קצרות בקוד (צבע, ריווח, RTL) במקום קובץ CSS ארוך.",
    ),
    (
        r"WhatsApp|wa\.me|וואטסאפ",
        "וואטסאפ / wa.me",
        "קישור שפותח שיחה עם מספר בינלאומי והודעה מוכנה — כפתור CTA נפוץ באתרים.",
    ),
    (
        r"content\.ts",
        "content.ts",
        "קובץ תוכן אחד לכל הטקסטים של האתר — מחליפים לקוח בלי לגעת בעיצוב.",
    ),
    (
        r"PROMPT-BOX|תיבת פרומפט",
        "PROMPT-BOX.md",
        "קובץ בשורש הפרויקט ששומר את פרומפט הבנייה המלא — לא נעלם בהיסטוריית צ׳אט.",
    ),
    (
        r"file://",
        "file://",
        "פתיחת קובץ בלחיצה כפולה בדפדפן — לא מומלץ. משתמשים בתצוגה מקדימה מקומית.",
    ),
    (
        r"SEO|מטא|meta description",
        "SEO / מטא",
        "כותרת ותיאור שהדפדפן וגוגל רואים — עוזרים להופיע בחיפוש.",
    ),
    (
        r"CMS|Sanity|Contentful",
        "CMS",
        "מערכת לניהול תוכן בלי לגעת בקוד בכל שינוי טקסט/תמונה.",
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


def glossary_for(text: str, force_all_from_quiz: str = "") -> str:
    blob = text + "\n" + force_all_from_quiz
    lines = ["## מילון למתחילים (חובה לקרוא לפני המשימה)", ""]
    found = 0
    for pat, title, he in GLOSSARY:
        if re.search(pat, blob, flags=re.I):
            lines.append(f"**{title}** — {he}")
            lines.append("")
            found += 1
    if not found:
        # Minimal default so every quiz stage still has a beginner block
        lines.append(
            "**טיפ למתחילים** — קראו את ההסבר למעלה עד הסוף. "
            "אם מופיע מונח באנגלית — חפשו אותו כאן או בעמוד הספר של השלב."
        )
        lines.append("")
    return "\n".join(lines)


def teach_from_correct(prompt: str, correct: str) -> str:
    """Turn the correct idea into a short teaching line (not 'התשובה היא…')."""
    p = re.sub(r"\?$", "", prompt.strip())
    c = correct.strip()
    if not c:
        return f"**{p}** — ההסבר מופיע בהסבר המלא למעלה; קראו עד הסוף."
    # Soften spoiler: present as course rule / fact
    return f"**{p}** — כלל הקורס: {c}"


def quiz_prep_block(qs: list, answers: list[int]) -> str:
    """Teaching that covers quiz topics so questions match what was taught."""
    if not qs:
        return ""
    lines = [
        "#### לפני החידון — מה חייבים לדעת מהספר",
        "",
        "החידון בודק רק את מה שנכתב כאן למעלה. לפני שעונים — ודאו שהבנתם:",
        "",
    ]
    for i, q in enumerate(qs):
        prompt = (q.get("prompt") or "").strip()
        idx = answers[i] if i < len(answers) else None
        choices = q.get("choices") or []
        correct = ""
        if isinstance(idx, int) and 0 <= idx < len(choices):
            correct = (choices[idx].get("text") or "").strip()
        lines.append(f"- {teach_from_correct(prompt, correct)}")
        lines.append("")
    return "\n".join(lines)


def strip_old_prep(body: str) -> str:
    body = re.sub(
        r"\n*#### לפני החידון — מה חייבים לדעת מהספר[\s\S]*?(?=\n#{1,4} |\n### |\Z)",
        "\n",
        body,
        count=1,
    )
    body = re.sub(
        r"\n*#### מה זה ENV / \.env\.local\? \(חובה לפני החידון\)[\s\S]*?(?=\n#{1,4} |\n### |\Z)",
        "\n",
        body,
        count=1,
    )
    # Remove previously injected #### מילון blocks (will re-add cleanly)
    body = re.sub(
        r"\n*#### מילון למתחילים[\s\S]*?(?=\n#{1,4} |\n\*\*למה|\n---|\Z)",
        "\n",
        body,
        count=1,
    )
    return re.sub(r"\n{3,}", "\n\n", body)


def inject_into_body(body: str, gloss_md: str, prep_md: str) -> str:
    body = strip_old_prep(body)
    gloss_h4 = gloss_md.replace("## מילון", "#### מילון")
    block = "\n" + gloss_h4 + "\n"
    if prep_md:
        block += "\n" + prep_md + "\n"

    if "### ◆ ספר ההסבר" in body:
        return body.replace("### ◆ ספר ההסבר", "### ◆ ספר ההסבר\n" + block, 1)
    if "### ◆ מה לומדים" in body:
        return re.sub(
            r"(### ◆ מה לומדים\n)",
            r"\1" + block,
            body,
            count=1,
        )
    return block + "\n" + body


def chapter_to_book_md(
    sid: str, title: str, chunk: str, course_label: str, quiz_blob: str, prep: str
) -> str:
    body = clean(chunk)
    body = re.split(
        r"\n(?:◎\s*חידון|RESOURCES|▲\s*משימה|MEDAL)",
        body,
        maxsplit=1,
    )[0]
    gloss = glossary_for(body + " " + title, quiz_blob)
    parts = [
        f"# ספר ההסבר — {title}",
        "",
        f"_שלב `{sid}` בקורס {course_label}_",
        "",
        gloss,
    ]
    if prep:
        parts.append(prep.replace("#### ", "## "))
        parts.append("")
    parts.append("## ההסבר המלא של השלב")
    parts.append("")
    parts.append(body)
    parts.append("")
    return "\n".join(parts)


def agents_chunk(stage: dict) -> str:
    body = stage.get("body_md") or ""
    m = re.search(
        r"(### ◆ מה לומדים[\s\S]*?)(?=\n### ▲ משימה|\n### ◎|\n---\s*$)",
        body,
    )
    chunk = m.group(1) if m else body[:5000]
    return clean(chunk)


def quiz_blob(qs: list) -> str:
    parts = []
    for q in qs:
        parts.append(q.get("prompt") or "")
        for c in q.get("choices") or []:
            parts.append(c.get("text") or "")
    return "\n".join(parts)


def process_course(course_id: str, course_label: str, chapters: dict[str, str]) -> None:
    course_path = ROOT / "content" / "courses" / f"{course_id}.json"
    quiz_path = ROOT / "content" / "courses" / f"{course_id}-quizzes.json"
    ans_path = ROOT / "content" / "courses" / f"{course_id}-quiz-answers.json"
    out_dir = ROOT / "content" / "book" / course_id
    out_dir.mkdir(parents=True, exist_ok=True)

    course = json.loads(course_path.read_text(encoding="utf-8"))
    quizzes = json.loads(quiz_path.read_text(encoding="utf-8")) if quiz_path.exists() else {}
    answers = json.loads(ans_path.read_text(encoding="utf-8")) if ans_path.exists() else {}

    n_body = 0
    n_book = 0
    for s in course["stages"]:
        sid = s["id"]
        title = s.get("title") or sid
        qs = quizzes.get(sid) or []
        ans = answers.get(sid) or []
        qblob = quiz_blob(qs)
        prep = quiz_prep_block(qs, ans) if qs else ""

        if course_id == "sites":
            chunk = chapters.get(sid) or ""
            if not chunk:
                # fallback from body learn section
                chunk = agents_chunk(s) or (s.get("body_md") or "")[:4000]
        else:
            chunk = agents_chunk(s)

        md = chapter_to_book_md(sid, title, chunk, course_label, qblob, prep)
        (out_dir / f"{sid}.md").write_text(md, encoding="utf-8")
        n_book += 1

        gloss = glossary_for(md + " " + title, qblob)
        old = s.get("body_md") or ""
        new = inject_into_body(old, gloss, prep)
        if new != old:
            s["body_md"] = new
            n_body += 1
        print(f"{course_id} {sid}: book={len(md)} quiz_q={len(qs)} body_updated={new != old}")

    course_path.write_text(
        json.dumps(course, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"DONE {course_id}: books={n_book} bodies_updated={n_body}")


def main() -> None:
    chapters = {}
    if BOOK_SRC.exists():
        chapters = parse_chapters(BOOK_SRC.read_text(encoding="utf-8"))
        print("chapters from designed book:", len(chapters))
    process_course("sites", "אתרים", chapters)
    process_course("agents", "סוכנים", {})


if __name__ == "__main__":
    main()
