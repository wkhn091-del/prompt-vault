# -*- coding: utf-8 -*-
"""
1) Re-inject Drive PDF guides as PDF cards only (no full-text duplicate in body).
2) Strip duplicate glossary / quiz-prep from lesson bodies (shown in UI panels).
3) Wire PDFs to every matching stage.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
COURSES = ROOT / "content" / "courses"
IMPORTED = ROOT / "content" / "imported"
BOOK_ROOT = ROOT / "content" / "book"

GUIDES = {
    "afyun": {
        "md": "תסריט-שיחת-אפיון.md",
        "pdf": "/academy/materials/תסריט-שיחת-אפיון.pdf",
        "script_id": "guide:תסריט-שיחת-אפיון",
        "title": "תסריט שיחת אפיון · סטודיו עומק",
        "blurb": "תסריט זום/טלפון של ~30 דקות: אפיון, כיוון עיצובי וסגירה.",
        "stages": ["st-14", "st-48"],
    },
    "cold": {
        "md": "מדריך-שיחות-קרות.md",
        "pdf": "/academy/materials/מדריך-שיחות-קרות.pdf",
        "script_id": "guide:מדריך-שיחות-קרות",
        "title": "מדריך שיחות קרות (מלא)",
        "blurb": "מבנה שיחה, בנק התנגדויות, לוגיסטיקה ודף שליפים ליד הטלפון.",
        "stages": ["st-44", "st-45", "st-46"],
    },
    "after": {
        "md": "אחרי-הכן-מדריך.md",
        "pdf": "/academy/materials/אחרי-הכן-מדריך.pdf",
        "script_id": "guide:אחרי-הכן-מדריך",
        "title": "אחרי ה״כן״ · מדריך מלא",
        "blurb": "מקדמה, חומרים, בנייה, תיקונים, השקה ותחזוקה — מה״כן״ עד האוויר.",
        "stages": ["st-49", "st-34א"],
    },
    "toolbox": {
        "md": "ארגז-הכלים-גיוס-לקוחות.md",
        "pdf": "/academy/materials/ארגז-הכלים-גיוס-לקוחות.pdf",
        "script_id": "guide:ארגז-הכלים-גיוס-לקוחות",
        "title": "ארגז הכלים · גיוס לקוחות",
        "blurb": "9 שיטות לאיסוף לידים (מפות, Easy, Apify, Ads Library ועוד).",
        "stages": ["st-39", "st-38"],
    },
}

MARKER_START = "<!-- IMPORTED_GUIDE:"
MARKER_END = "<!-- /IMPORTED_GUIDE -->"


def load_md(name: str) -> str:
    return (IMPORTED / name).read_text(encoding="utf-8").strip()


def guide_block(guide_key: str, meta: dict) -> str:
    """Compact on-page PDF card — full text only in ScriptCard, not duplicated here."""
    return (
        f"\n\n{MARKER_START}{guide_key} -->\n"
        f"### ◆ חומר מהארסנל — {meta['title']}\n\n"
        f"{meta['blurb']}\n\n"
        f"**הורידו את ה-PDF מהאתר (לא מדרייב):** "
        f"[{meta['title']}]({meta['pdf']})\n\n"
        f"הטקסט המלא להעתקה נמצא בכרטיס למטה.\n\n"
        f"{{{{script:{meta['script_id']}}}}}\n"
        f"{MARKER_END}\n"
    )


def strip_guide(body: str, guide_key: str) -> str:
    pat = re.compile(
        rf"{re.escape(MARKER_START)}{re.escape(guide_key)} -->.*?{re.escape(MARKER_END)}\n?",
        re.DOTALL,
    )
    return pat.sub("", body)


def strip_all_guides(body: str) -> str:
    return re.sub(
        rf"{re.escape(MARKER_START)}.*?{re.escape(MARKER_END)}\n?",
        "",
        body,
        flags=re.DOTALL,
    )


def strip_dup_panels(body: str) -> str:
    """Remove glossary/prep blocks that UI panels already show."""
    body = re.sub(
        r"\n*#### מילון למתחילים[\s\S]*?(?=\n#{1,4} |\n\*\*למה|\n---|\Z)",
        "\n",
        body,
    )
    body = re.sub(
        r"\n*#### לפני החידון[\s\S]*?(?=\n#{1,4} |\n\*\*למה|\n---|\Z)",
        "\n",
        body,
    )
    # Old ON SITE full dumps left without markers
    body = re.sub(
        r"\n*### ◆ חומר מלא מהארסנל[\s\S]*?(?=\n### |\n---\s*$|\Z)",
        "\n",
        body,
    )
    body = re.sub(r"`ON SITE · PDF \+ FULL TEXT`\s*\n*", "", body)
    body = re.sub(r"\n{3,}", "\n\n", body)
    return body.strip()


def upsert_script(stage: dict, script_id: str, title: str, text: str, pdf: str) -> None:
    scripts = stage.setdefault("scripts", [])
    note = f"PDF באתר: {pdf} · {title} · מקור: באתר (לא דרייב)"
    for sc in scripts:
        if sc.get("id") == script_id:
            sc["text"] = text
            sc["note"] = note
            return
    scripts.append({"id": script_id, "text": text, "note": note})


def inject(stage: dict, guide_key: str, meta: dict, md: str) -> None:
    body = stage.get("body_md") or ""
    body = strip_guide(body, guide_key)
    body = strip_dup_panels(body)
    block = guide_block(guide_key, meta)

    insert_at = None
    for needle in ("### ◎ חידון", "### ▲ משימה", "`RESOURCES`"):
        idx = body.find(needle)
        if idx != -1:
            insert_at = idx
            break
    if insert_at is None:
        insert_at = len(body)

    body = body[:insert_at].rstrip() + block + "\n" + body[insert_at:].lstrip()
    stage["body_md"] = strip_dup_panels(body)
    upsert_script(stage, meta["script_id"], meta["title"], md, meta["pdf"])


def dedupe_all_stages(stages: list) -> int:
    n = 0
    for s in stages:
        before = s.get("body_md") or ""
        # Keep guide markers but remove accidental full dumps + panel dupes
        after = strip_dup_panels(before)
        # If old full guide dump remains without clean marker, strip and leave scripts
        if "יובא מהדרייב לאתר. הורדת PDF:" in after and MARKER_START not in after:
            after = re.sub(
                r"\n*### ◆ חומר מלא מהארסנל[\s\S]*?(?=\n### |\n---\s*$|\Z)",
                "\n",
                after,
            )
        if after != before:
            s["body_md"] = after
            n += 1
    return n


def slim_book_prep(course_id: str) -> int:
    """Keep glossary in books; drop quiz-spoiler prep that duplicates lesson UI."""
    d = BOOK_ROOT / course_id
    if not d.exists():
        return 0
    n = 0
    for p in d.glob("*.md"):
        t = p.read_text(encoding="utf-8")
        new = re.sub(
            r"\n## לפני החידון[\s\S]*?(?=\n## ההסבר המלא|\n## (?!לפני)|\Z)",
            "\n",
            t,
        )
        if new != t:
            p.write_text(new, encoding="utf-8")
            n += 1
    return n


def process_course(name: str) -> None:
    path = COURSES / name
    data = json.loads(path.read_text(encoding="utf-8"))
    stages = data["stages"]
    by_id = {s["id"]: s for s in stages}

    n = dedupe_all_stages(stages)
    print(f"{name}: stripped panel dupes on {n} stages")

    # Remove ALL old guide injections first, then re-add clean
    for s in stages:
        s["body_md"] = strip_all_guides(s.get("body_md") or "")

    for key, meta in GUIDES.items():
        md = load_md(meta["md"])
        pdf_path = ROOT / "public" / meta["pdf"].lstrip("/")
        if not pdf_path.exists():
            print(f"WARN missing PDF {pdf_path}")
        for sid in meta["stages"]:
            if sid not in by_id:
                print(f"MISSING {sid}")
                continue
            inject(by_id[sid], key, meta, md)
            print(f"OK {sid} <- {key} pdf={meta['pdf']}")

    path.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def main() -> None:
    process_course("sites.json")
    # agents may share afyun guide on relevant stages only if present — skip unless needed
    print("books slim", slim_book_prep("sites"), slim_book_prep("agents"))
    # sizes
    sites = json.loads((COURSES / "sites.json").read_text(encoding="utf-8"))
    for sid in ["st-39", "st-44", "st-45", "st-48", "st-49"]:
        s = next(x for x in sites["stages"] if x["id"] == sid)
        print(sid, "body_len", len(s.get("body_md") or ""), "scripts", [sc["id"] for sc in s.get("scripts") or []])


if __name__ == "__main__":
    main()
