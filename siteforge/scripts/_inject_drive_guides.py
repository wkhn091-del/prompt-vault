# -*- coding: utf-8 -*-
"""Inject reconstructed Drive PDF guides into SiteForge stage bodies + ScriptCards."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
COURSES = ROOT / "content" / "courses"
IMPORTED = ROOT / "content" / "imported"

GUIDES = {
    "afyun": {
        "md": "תסריט-שיחת-אפיון.md",
        "pdf": "/academy/materials/תסריט-שיחת-אפיון.pdf",
        "script_id": "guide:תסריט-שיחת-אפיון",
        "title": "תסריט שיחת אפיון · סטודיו עומק (מלא)",
        "stages": ["st-14", "st-48"],
    },
    "cold": {
        "md": "מדריך-שיחות-קרות.md",
        "pdf": "/academy/materials/מדריך-שיחות-קרות.pdf",
        "script_id": "guide:מדריך-שיחות-קרות",
        "title": "מדריך שיחות קרות · מלא (16 עמ׳)",
        "stages": ["st-44"],
    },
    "after": {
        "md": "אחרי-הכן-מדריך.md",
        "pdf": "/academy/materials/אחרי-הכן-מדריך.pdf",
        "script_id": "guide:אחרי-הכן-מדריך",
        "title": "אחרי ה״כן״ · מדריך מלא",
        "stages": ["st-49"],
    },
    "toolbox": {
        "md": "ארגז-הכלים-גיוס-לקוחות.md",
        "pdf": "/academy/materials/ארגז-הכלים-גיוס-לקוחות.pdf",
        "script_id": "guide:ארגז-הכלים-גיוס-לקוחות",
        "title": "ארגז הכלים · גיוס לקוחות (9 שיטות)",
        "stages": ["st-39"],
    },
}

GAP_SECTION_RE = re.compile(
    r"\n*###\s*⧉\s*השלמה חדשה\s*[—\-–]\s*פער אמיתי\s*\n+"
    r"(?:`SCRIPT · COPY AS IS`\s*\n+)?"
    r"(?:`[^`]+`\s*—\s*\*\*חדש\*\*\s*⚑?\s*\n+)?"
    r"(?:📍\s*\*\*איפה מדביקים:\*\*[^\n]*\n+)?"
    r"(?:⧉\s*SCRIPT · `[^`]+`\s*—\s*\*\*העתק הכל[^\n]*\n+)?"
    r"(?:\{\{script:[^}]+\}\}\s*\n+)?"
    r"(?:מעתיקים הכל[^\n]*\n+)?",
    re.MULTILINE,
)

GAP_HEADING_RE = re.compile(
    r"^[ \t]*###\s*⧉\s*השלמה חדשה\s*[—\-–]\s*פער אמיתי[ \t]*$",
    re.MULTILINE,
)

MARKER_START = "<!-- IMPORTED_GUIDE:"
MARKER_END = "<!-- /IMPORTED_GUIDE -->"


def load_md(name: str) -> str:
    return (IMPORTED / name).read_text(encoding="utf-8").strip()


def strip_gap_sections(body: str) -> str:
    body = GAP_SECTION_RE.sub("\n\n", body)
    body = GAP_HEADING_RE.sub("", body)
    body = re.sub(r"\n{3,}", "\n\n", body)
    return body.strip()


def guide_block(guide_key: str, meta: dict, md: str) -> str:
    # Intro + PDF on the page; full text lives in the ScriptCard (copyable).
    # Also embed a compact on-page copy so beginners see it without opening a card.
    # Cap inline body to keep the lesson scrollable — full MD always in the card.
    inline = md
    if len(inline) > 12000:
        inline = inline[:12000].rstrip() + "\n\n… (המשך מלא בכרטיס הסקריפט וב-PDF)"
    return (
        f"\n\n{MARKER_START}{guide_key} -->\n"
        f"### ◆ חומר מלא מהארסנל — {meta['title']}\n\n"
        f"`ON SITE · PDF + FULL TEXT`\n\n"
        f"יובא מהדרייב לאתר. הורדת PDF: [{meta['title']}]({meta['pdf']})\n\n"
        f"{inline}\n\n"
        f"{{{{script:{meta['script_id']}}}}}\n"
        f"{MARKER_END}\n"
    )


def upsert_script(stage: dict, script_id: str, title: str, text: str) -> None:
    scripts = stage.setdefault("scripts", [])
    note = f"⧉ הטקסט המלא · {title} · מקור: באתר · מעתיקים / קוראים מכאן"
    for sc in scripts:
        if sc.get("id") == script_id:
            sc["text"] = text
            sc["note"] = note
            return
    scripts.append({"id": script_id, "text": text, "note": note})


def inject_into_stage(stage: dict, guide_key: str, meta: dict, md: str) -> bool:
    body = stage.get("body_md") or ""
    body = strip_gap_sections(body)

    # Remove previous injection for this guide
    pat = re.compile(
        rf"{re.escape(MARKER_START)}{re.escape(guide_key)} -->.*?{re.escape(MARKER_END)}\n?",
        re.DOTALL,
    )
    body = pat.sub("", body)

    block = guide_block(guide_key, meta, md)

    # Insert before quiz / mission / resources if present, else append before end
    insert_at = None
    for needle in ("### ◎ חידון", "### ▲ משימה", "`RESOURCES`", "### ⧉ סקריפט ראשי"):
        idx = body.find(needle)
        if idx != -1:
            # For script section, put guide BEFORE it so learning comes first
            if needle == "### ⧉ סקריפט ראשי":
                insert_at = idx
            elif insert_at is None:
                insert_at = idx
    if insert_at is None:
        # Prefer after LEARN brief
        m = re.search(r"### בקצרה — מה לומדים[\s\S]*?(?=\n### |\Z)", body)
        if m:
            insert_at = m.end()
        else:
            insert_at = len(body)

    body = body[:insert_at].rstrip() + block + "\n" + body[insert_at:].lstrip()
    stage["body_md"] = strip_gap_sections(body)
    upsert_script(stage, meta["script_id"], meta["title"], md)
    return True


def process_file(path: Path) -> int:
    data = json.loads(path.read_text(encoding="utf-8"))
    stages = data["stages"] if isinstance(data, dict) and "stages" in data else data
    by_id = {s["id"]: s for s in stages}
    n = 0

    # Always strip gap headings from ALL stages
    for s in stages:
        before = s.get("body_md") or ""
        after = strip_gap_sections(before)
        if after != before:
            s["body_md"] = after
            n += 1

    for key, meta in GUIDES.items():
        md = load_md(meta["md"])
        for sid in meta["stages"]:
            if sid not in by_id:
                print(f"MISSING stage {sid} in {path.name}")
                continue
            inject_into_stage(by_id[sid], key, meta, md)
            n += 1
            print(f"OK {path.name} {sid} <- {key} ({len(md)} chars)")

    path.write_text(
        json.dumps(data, ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    return n


def main() -> None:
    total = 0
    for name in ("sites.json", "agents.json"):
        p = COURSES / name
        if p.exists():
            total += process_file(p)
    print(f"done injections/touches={total}")


if __name__ == "__main__":
    main()
