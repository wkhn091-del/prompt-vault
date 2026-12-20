# -*- coding: utf-8 -*-
"""Rewrite ALL mission blocks into plain beginner Hebrew — both courses."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
COURSES = [
    ROOT / "content" / "courses" / "sites.json",
    ROOT / "content" / "courses" / "agents.json",
]

# Hand-tuned early sites missions (richest explanations)
REWRITES: dict[str, str] = {
    "st-1": """### ▲ משימה — מה לעשות עכשיו

יש כאן **5 צעדים**. סמנו וי אחרי כל צעד שסיימתם.

**צעד 1 — תיקיית עבודה במחשב**
בסייר הקבצים של Windows צרו תיקייה בשם `C:\\Projects\\siteforge`.
זו התיקייה שבה יישב כל הקורס (כמו תיקיית פרויקטים).

**צעד 2 — חשבון Google לעבודה**
פתחו (או בדקו שיש) חשבון Google לעבודה.
הפעילו בו **אימות דו-שלבי (2FA)** — קוד נוסף מעבר לסיסמה, כדי שאף אחד לא ייכנס בלי המכשיר שלכם.

**צעד 3 — מנהל סיסמאות**
התקינו/פתחו **Bitwarden** ושמרו שם את כל הסיסמאות (לא בפתק ולא בצ׳אט).

**צעד 4 — חשבון Claude**
פתחו חשבון ב-Claude עם מייל העבודה (שם נשתמש בבינה המלאכותית).

**צעד 5 — טבלת סיכום למנטור**
מלאו טבלה קצרה: שירות · שם משתמש · האם 2FA פעיל · איפה שמורה הסיסמה.
שלחו למנטור **צילום מסך בלי סיסמאות**.

#### מתי זה נחשב גמור?
תיקיית `C:\\Projects\\siteforge` קיימת, החשבונות פתוחים, 2FA פעיל, וטבלת הסיכום נשלחה למנטור.

`RESOURCES`

  - https://bitwarden.com
  - https://myaccount.google.com/security
  - https://claude.ai · https://chatgpt.com
  - https://cursor.com

""",
    "st-2": """### ▲ משימה — מה לעשות עכשיו

יש כאן **4 צעדים**. סמנו וי אחרי כל צעד שסיימתם.

**צעד 1 — כותבים על דף**
רשמו לכל יום בשבוע: אילו שעות פנויות יש לכם, ואילו ימים חסומים לגמרי.

**צעד 2 — בלוקים קבועים ביומן**
ב-Google Calendar צרו **3 אירועים חוזרים** (בלוקי עבודה קבועים) עם תזכורות.

**צעד 3 — יום מינימום**
הוסיפו אירוע בשם "יום רע — 15 דקות". בתיאור כתבו סיבה אחת למה זה חשוב (יום שבו עושים רק 15 דקות במקום לוותר).

**צעד 4 — שולחים למנטור**
צלמו מסך של השבוע ביומן ושלחו למנטור.

#### מתי זה נחשב גמור?
הלוח מופיע ביומן Google, ויש מוגדר "יום מינימום" (15 דקות).

`RESOURCES`

  - https://calendar.google.com

""",
    "st-3": """### ▲ משימה — מה לעשות עכשיו

יש כאן **6 צעדים**. סמנו וי אחרי כל צעד שסיימתם.
זה **שער**: אחריו נפתחים הסקריפטים להעתקה בשיעורים הבאים.

**צעד 1 — מתקינים Cursor**
התקינו את Cursor (או Claude desktop) והתחברו לחשבון.

**צעד 2 — פותחים תיקייה**
ב-Cursor: File → Open Folder → בחרו `C:\\Projects\\siteforge\\hello-cursor`
(אם התיקייה לא קיימת — צרו אותה קודם בסייר הקבצים).

**צעד 3 — קובץ ראשון ושמירה**
צרו קובץ בשם `notes.txt`. שימו לב לנקודה לבנה בטאב (אומר שיש שינוי שלא נשמר). שמרו ב-`Ctrl+S`.

**צעד 4 — ההדבקה הראשונה**
הדביקו בפאנל הסוכן את הסקריפט הראשון (`sf-first-paste`), החליפו סוגריים אם יש, שלחו, ואשרו את השינוי (Keep).

**צעד 5 — ביטול והחזרה**
בטלו שינוי פעם אחת (Undo / Restore Checkpoint) — ואז החזירו אותו. חשוב לדעת שמותר לטעות.

**צעד 6 — צילום מסך למנטור**
סמנו את כל רשימת השער למטה, ושלחו למנטור צילום מסך של חלון Cursor.

#### מתי זה נחשב גמור?
קובץ `notes.txt` שמור בתיקייה, ואתם מזהים את חלקי המסך של Cursor (קבצים, עורך, צ׳אט/סוכן).

#### מעכשיו אתם מוכנים לסקריפטים
מסמנים את כל הרשימה. חסר משהו? חוזרים לסעיף המתאים למעלה.

- [ ] Cursor (או Claude desktop) מותקן, ואני מחובר
- [ ] אני יודע לפתוח תיקייה (File → Open Folder)
- [ ] אני יודע לפתוח את פאנל הסוכן (`Ctrl+I`) ולבחור Agent
- [ ] הדבקתי סקריפט, החלפתי את הסוגריים ושלחתי
- [ ] אישרתי שינוי (Keep) וראיתי קובץ חדש ברשימה
- [ ] ביטלתי שינוי פעם אחת והחזרתי אותו

`RESOURCES`

  - https://cursor.com

""",
    "st-4": """### ▲ משימה — מה לעשות עכשיו

יש כאן **3 צעדים**. סמנו וי אחרי כל צעד שסיימתם.

**צעד 1 — בונים עמוד כרטיס ביקור**
ב-Cursor (התוכנה שבה בונים) פתחו/צרו תיקייה בשם `first-simple-site`.
בתוכה בנו **עמוד אחד** — כרטיס ביקור לעסק דמיוני (למשל מספרה, קפה, או חנות).

בעמוד חייבים להיות כל אלה:
- טקסט בעברית (שם העסק + משפט קצר)
- רשימה עם כמה נקודות (למשל שירותים)
- תמונה אחת עם `alt` — טקסט קצר שמתאר את התמונה (לנגישות ולמקרה שהתמונה לא נטענת)
- כיוון מימין לשמאל (RTL) — כדי שהעברית תוצג נכון מהימין

**צעד 2 — תצוגה מקדימה מקומית + צילום מסך**
אל תפתחו את הקובץ בלחיצה כפולה בסייר (זה נפתח כ-`file://` ונראה אחרת מאתר אמיתי).
במקום זה: תצוגה מקדימה מקומית מתוך Cursor (Live Preview / Open with Live Server).
צלמו מסך של העמוד כפי שהוא נראה בתצוגה הזו.

**צעד 3 — שולחים לקבוצה**
שלחו לקבוצת הוואטסאפ של הקורס את המשפט **«צעד ראשון הושלם!»** יחד עם צילום המסך.

#### מתי זה נחשב גמור?
יש עמוד עברי מימין-לשמאל, עם תמונה מקומית שעובדת, אתם רואים אותו בתצוגה מקדימה מקומית (לא בלחיצה כפולה על הקובץ), ושלחתם צילום מסך לקבוצה.

#### מדליה — צעד ראשון
אחרי שסיימתם את שלושת הצעדים מקבלים את מדליית **«צעד ראשון»**.
התגמול: גישה מלאה לחומרי הפרומפטים של מודול 1, לקבוצת הוואטסאפ, ול-Vault Academy.

- [ ] קיבלתי את המדליה

`RESOURCES`

  - https://fonts.google.com/specimen/Heebo
  - https://www.pexels.com (למציאת תמונה חינמית אחת לתרגול, סימון "להמחשה")

""",
    "st-5": """### ▲ משימה — מה לעשות עכשיו

יש כאן **3 צעדים**. סמנו וי אחרי כל צעד שסיימתם.

**צעד 1 — מפעילים את מחולל הפרומפטים**
פתחו שיחה חדשה ב-Claude או ב-ChatGPT.
הדביקו את הסקריפט «פרומפט-העל שכותב פרומפטים» והוסיפו רעיון קצר
(למשל: «דף לעסק דמיוני של תיקון מזגנים»).

**צעד 2 — עונים ומקבלים פרומפט מלא**
ענו על השאלה הממוקדת שהוא שואל.
בסוף תקבלו פרומפט מלא בתוך בלוק קוד — זה מה שמעתיקים הלאה.

**צעד 3 — מכירים את השיטות ב-Vault**
היכנסו ל-Vault Academy (קישור בכלים למטה) והכירו את `shita-01` ו-`shita-02`
(שתי שיטות מוכנות לבניית דפים).

#### מתי זה נחשב גמור?
יש אצלכם קובץ `prompt-practice.txt` עם פרומפט חלש מול הפרומפט המלא שבנה מחולל הפרומפטים (כדי לראות את ההבדל).

`RESOURCES`

  - https://claude.ai · https://chatgpt.com
  - https://prompt-vault-tan.vercel.app/websites

""",
    "st-6": """### ▲ משימה — מה לעשות עכשיו

יש כאן **3 צעדים**. סמנו וי אחרי כל צעד שסיימתם.

**צעד 1 — תיבת פרומפט לפרויקט**
צרו קובץ בשם `PROMPT-BOX.md` בפרויקט אימון של דף נחיתה לעסק דמיוני.
זה «תיבת החוקים» של הפרויקט — מה מותר ומה אסור לבינה לעשות.

**צעד 2 — חוקי «לא לעשות»**
ודאו שיש לפחות 3 חוקים ברורים, למשל:
- אל תמציא המלצות מלקוחות
- אל תשנה עברית לכיוון משמאל לימין
- אל תוסיף עמודים נוספים בלי בקשה

**צעד 3 — שולחים למנטור**
צלמו מסך של הקובץ ושלחו למנטור.

#### מתי זה נחשב גמור?
קובץ `PROMPT-BOX.md` קיים בתיקיית הפרויקט, עם כל הסעיפים הנדרשים ועם פרומפט בנייה מאושר.

`RESOURCES`

  - https://prompt-vault-tan.vercel.app/websites

""",
    "st-7": """### ▲ משימה — מה לעשות עכשיו

יש כאן **3 צעדים**. סמנו וי אחרי כל צעד שסיימתם.

**צעד 1 — גיבוי לפני שינויים**
העתיקו את תיקיית `first-simple-site` משלב 4 לעותק בשם `first-simple-site-backup`.
כך אם משהו יישבר — יש לכם עותק בטוח לחזור אליו.

**צעד 2 — שלוש בקשות קטנות ונפרדות**
ב-Cursor בקשו **שינוי אחד בכל פעם** על האתר הפשוט:
1. שינוי גוון או רקע
2. אפקט ריחוף נעים (hover) לכפתור או לכרטיס
3. חידוד ריווחים (יותר אוויר בין חלקים)

אל תערבבו שלושה שינויים בבקשה אחת — קל יותר לתקן כשעובדים צעד-צעד.

**צעד 3 — מתעדים מה אושר**
ב-`PROMPT-BOX.md` הוסיפו סעיף קצר: «שינויים ואפקטים שאושרו».

#### מתי זה נחשב גמור?
שלושה שינויים ממוקדים בוצעו אחד-אחד בלי לשבור את שאר העמוד, וקיימת תיקיית גיבוי.

`RESOURCES`

  - https://www.nngroup.com/articles/f-shaped-pattern-reading-web-content/

""",
    "st-8": """### ▲ משימה — מה לעשות עכשיו

יש כאן **2 צעדים**. סמנו וי אחרי כל צעד שסיימתם.

**צעד 1 — מרימים אתר Next.js מקומי**
ב-Cursor הריצו את הסקריפט `sf-setup-node-next`.
בסוף אמורים לראות כותרת עברית מימין-לשמאל בכתובת `http://localhost:3000`
(זה השרת המקומי במחשב שלכם — לא אתר באוויר עדיין).

**צעד 2 — תרגיל תקלה מבוקרת**
שברו משהו בכוונה פעם אחת (למשל שגיאת כתיב בשם תגית או קובץ).
העתיקו את הודעת השגיאה המלאה, תיקנו בעזרת הסקריפט `sf-fix-error`,
ורשמו שורה אחת ביומן תקלות (`fix-log.md`) — מה היה ומה עזר.

#### מתי זה נחשב גמור?
ב-`localhost:3000` מופיעה כותרת עברית תקינה מימין-לשמאל, ותקלה אחת תוקנה ותועדה ביומן.

#### מדליה — סביבה מוכנה
אחרי השלב מקבלים את מדליית **«סביבה מוכנה»**.
התגמול: תיבת `PROMPT-BOX.md` מוכנה + מעבר ל-Next.js ולשיטות מיקוד.

- [ ] קיבלתי את המדליה

בונוס (לא חובה): אחרי השלב נפתח בונוס על חיסכון בטוקנים וסקילים — לא חוסם התקדמות.

`RESOURCES`

  - https://nodejs.org/en/download
  - https://git-scm.com/downloads/win
  - https://learn.microsoft.com/windows/package-manager/winget/
  - https://nextjs.org/docs/app/getting-started/installation

""",
}

# Plain-language glosses injected once when term appears (Hebrew courses)
GLOSS: list[tuple[str, str]] = [
    (r"\bCursor\b", "Cursor = סביבת העבודה שבה מדביקים סקריפטים ובונים"),
    (r"\bClaude\b", "Claude = צ׳אט בינה מלאכותית"),
    (r"\bChatGPT\b", "ChatGPT = צ׳אט בינה מלאכותית"),
    (r"\bNext\.js\b", "Next.js = מסגרת לבניית אתרים מודרניים"),
    (r"\blocalhost:3000\b", "localhost:3000 = האתר רץ אצלכם במחשב, עדיין לא באוויר"),
    (r"\bfile://\b", "file:// = פתיחה בלחיצה כפולה על הקובץ (לא מומלץ)"),
    (r"\bRTL\b", "RTL = כיוון מימין לשמאל לעברית"),
    (r"`alt`", "alt = תיאור קצר לתמונה (לנגישות)"),
    (r"\bhover\b", "hover = אפקט כשעוברים עם העכבר מעל הכפתור"),
    (r"\bWebhook\b", "Webhook = כתובת שמקבלת הודעות אוטומטיות מהשירות"),
    (r"\bBitwarden\b", "Bitwarden = מנהל סיסמאות מאובטח"),
    (r"\bMake\b", "Make = פלטפורמה לחיבור אוטומציות בין כלים"),
    (r"\bVercel\b", "Vercel = מקום שמפרסמים בו את האתר לאוויר"),
    (r"\bGitHub\b", "GitHub = מקום לשמור את הקוד בענן"),
    (r"PROMPT-BOX\.md", "PROMPT-BOX.md = קובץ חוקי הפרויקט (מה מותר ומה אסור)"),
    (r"\breduced-motion\b", "reduced-motion = הגדרה שמבטלת אנימציות למי שרגיש לתנועה"),
    (r"\bCTA\b", "CTA = כפתור/קריאה לפעולה (למשל «דברו איתי»)"),
    (r"\b2FA\b", "2FA = אימות דו-שלבי (קוד נוסף מעבר לסיסמה)"),
    (r"\bSecret Header\b", "Secret Header = סוד לבדיקת אבטחה בין השרת לבוט"),
    (r"chat_id", "chat_id = מזהה הצ׳אט בטלגרם של המשתמש"),
    (r"\bBotFather\b", "BotFather = הבוט הרשמי של טלגרם ליצירת בוטים"),
    (r"\.env\.local", ".env.local = קובץ סודי מקומי (לא מעתיקים לצ׳אט / GitHub)"),
]

# Infinitive → plural imperative (start of sentence or after ו)
IMP_MAP = [
    (r"לבחור", "בחרו"),
    (r"לעדכן", "עדכנו"),
    (r"להריץ", "הריצו"),
    (r"לוודא", "ודאו"),
    (r"לפתוח", "פתחו"),
    (r"לשמור", "שמרו"),
    (r"לבנות", "בנו"),
    (r"להוסיף", "הוסיפו"),
    (r"לכתוב", "כתבו"),
    (r"לשלוח", "שלחו"),
    (r"ליצור", "צרו"),
    (r"להתקין", "התקינו"),
    (r"להיכנס", "היכנסו"),
    (r"להוציא", "הוציאו"),
    (r"לחבר", "חברו"),
    (r"לגבות", "גבו"),
    (r"לבצע", "בצעו"),
    (r"לרשום", "רשמו"),
    (r"למלא", "מלאו"),
    (r"להקים", "הקימו"),
    (r"לענות", "ענו"),
    (r"להדביק", "הדביקו"),
    (r"לבטל", "בטלו"),
    (r"לסמן", "סמנו"),
    (r"לבדוק", "בדקו"),
    (r"להגדיר", "הגדירו"),
]


def clarify_labels(text: str) -> str:
    t = text
    t = re.sub(
        r"^`DO · (\d+) STEPS`\s*$",
        r"**מה לעשות עכשיו — \1 צעדים.** סמנו וי אחרי כל צעד.",
        t,
        flags=re.M,
    )
    t = re.sub(
        r"^`DO · (\d+) STEP`\s*$",
        r"**מה לעשות עכשיו — \1 צעד.** סמנו וי כשסיימתם.",
        t,
        flags=re.M,
    )
    t = re.sub(
        r">\s*\*\*✓\s*DONE_WHEN:\*\*\s*\*\*([^*]+)\*\*",
        r"#### מתי זה נחשב גמור?\n\1",
        t,
    )
    t = re.sub(
        r">\s*\*\*✓\s*DONE_WHEN:\*\*\s*([^\n]+)",
        r"#### מתי זה נחשב גמור?\n\1",
        t,
    )
    t = re.sub(r"^`MEDAL ·[^`]+`\s*$", "", t, flags=re.M)
    t = re.sub(r"^`GATE ·[^`]+`\s*$", "", t, flags=re.M)
    t = re.sub(r"^`QUIZ ·[^`]+`\s*$", "", t, flags=re.M)
    t = re.sub(
        r"^## (?!#)[🌱🚦🧰🎖️🏅⭐]*\s*(.+?)\s*$",
        lambda m: "#### " + re.sub(r"\*+", "", m.group(1)).strip(),
        t,
        flags=re.M,
    )
    t = re.sub(r"^#### ## ", "#### ", t, flags=re.M)
    t = re.sub(r"^#### # ", "### ", t, flags=re.M)
    t = t.replace("**מדליית המודול:**", "**שם המדליה:**")
    t = t.replace("**התגמול (מפת הפתיחות):**", "**מה זה פותח לכם:**")
    t = re.sub(
        r"^### ▲ משימה — מסמנים כל צעד\s*$",
        "### ▲ משימה — מה לעשות עכשיו",
        t,
        flags=re.M,
    )
    t = re.sub(r"\n{3,}", "\n\n", t)
    return t


def step_title(text: str) -> str:
    """Short Hebrew title from a checkbox line."""
    t = text
    # Keep short code tokens readable in titles; shorten long ones
    def _code(m: re.Match[str]) -> str:
        inner = m.group(1)
        if len(inner) <= 28:
            return inner
        return "הקובץ"

    t = re.sub(r"`([^`]+)`", _code, t)
    t = re.sub(r"https?://\S+", "", t)
    t = re.sub(r"\s+", " ", t).strip(" .,-–—")
    for sep in (" — ", " - ", ", ", ". "):
        if sep in t and len(t.split(sep)[0]) >= 6:
            t = t.split(sep)[0]
            break
    words = t.split()
    if len(words) > 8:
        t = " ".join(words[:8])
    t = t.strip(" .,-–—")
    # Don't leave a title cut inside parentheses
    if t.count("(") > t.count(")"):
        t = t.split("(", 1)[0].strip()
    # Drop dangling prepositions after code-stripping
    t = re.sub(r"\s+(ב|את|של|על|עם|ל|מ|אל|בין|או)\s*$", "", t)
    t = re.sub(r"\(\s*\)", "", t).strip()
    return t or "צעד בעבודה"


def to_imperative(text: str) -> str:
    out = text
    for inf, imp in IMP_MAP:
        # start / after space or ו
        out = re.sub(rf"(^|[\sו]){re.escape(inf)}\b", rf"\1{imp}", out)
    return out


def gloss_line(text: str) -> str:
    """Body in imperative + one short gloss for the first matching jargon term."""
    body = to_imperative(text.strip())
    for pat, gloss in GLOSS:
        if re.search(pat, body, flags=re.I):
            if "במילים פשוטות:" in body:
                return body
            return f"{body}\n\nבמילים פשוטות: {gloss}."
    return body


def extract_tail(mission: str) -> tuple[str, str, str]:
    """Return (done_when, after_done_until_resources_or_end, resources_block)."""
    done = ""
    m = re.search(
        r"#### מתי זה נחשב גמור\?\s*\n(.+?)(?=\n\n#### |\n\n`RESOURCES`|\n\n⭐|\n\n### |\Z)",
        mission,
        flags=re.S,
    )
    if m:
        done = m.group(1).strip()
    # resources
    res = ""
    rm = re.search(r"`RESOURCES`\s*\n([\s\S]*)$", mission)
    if rm:
        res = "`RESOURCES`\n\n" + rm.group(1).strip() + "\n"
    # middle: medal / bonus between done and resources
    middle = ""
    if m:
        after = mission[m.end() :]
        if rm:
            after = mission[m.end() : rm.start()]
        middle = after.strip()
        # drop duplicate done / old DO lines
        middle = re.sub(r"^\*\*מה לעשות עכשיו[^\n]*\n?", "", middle).strip()
    elif rm:
        middle = mission[: rm.start()]
        # strip mission header and steps from middle approx — handled outside
        middle = ""
    return done, middle, res


def extract_steps(mission: str) -> list[str]:
    """Checkbox steps, or first body line under each **צעד N** block."""
    checks = re.findall(r"^- \[ \] (.+)$", mission, flags=re.M)
    checks = [s for s in checks if "קיבלתי את המדליה" not in s]
    if checks:
        return checks
    blocks = re.findall(
        r"\*\*צעד \d+\s*[—\-–][^*]*\*\*\s*\n([\s\S]*?)(?=\n\*\*צעד |\n#### |\n⭐|\n`RESOURCES`|\Z)",
        mission,
    )
    steps: list[str] = []
    for block in blocks:
        lines = [
            ln.strip()
            for ln in block.splitlines()
            if ln.strip() and not ln.strip().startswith("במילים פשוטות")
        ]
        if lines:
            # Prefer the action line (often first); join short wrap lines
            steps.append(lines[0])
    return steps


def expand_mission(mission: str) -> str | None:
    """Rebuild mission as numbered plain-Hebrew steps (all lessons)."""
    steps = extract_steps(mission)
    if not steps:
        return None

    done, middle, res = extract_tail(mission)
    if not done:
        dm = re.search(r"#### מתי זה נחשב גמור\?\s*\n(.+)", mission)
        if dm:
            done = dm.group(1).strip()

    # Keep medal/bonus: everything after done-when until resources
    if not middle:
        mid_m = re.search(
            r"#### מתי זה נחשב גמור\?\s*\n.+?(?=\n\n)([\s\S]*?)(?=\n`RESOURCES`|\Z)",
            mission,
        )
        if mid_m:
            middle = mid_m.group(1).strip()

    n = len(steps)
    unit = "צעד" if n == 1 else "צעדים"
    parts = [
        "### ▲ משימה — מה לעשות עכשיו",
        "",
        f"יש כאן **{n} {unit}**. סמנו וי אחרי כל צעד שסיימתם.",
        "",
    ]
    for i, step in enumerate(steps, 1):
        title = step_title(to_imperative(step))
        body = gloss_line(step.strip())
        parts.append(f"**צעד {i} — {title}**")
        parts.append(body)
        parts.append("")

    if done:
        parts.append("#### מתי זה נחשב גמור?")
        parts.append(done)
        parts.append("")

    if middle:
        mid = middle.strip()
        # drop accidental re-copied steps
        mid = re.sub(r"\*\*צעד \d+\s*[—\-–][\s\S]*?(?=\n#### |\n⭐|\n- \[ \]|\n`RESOURCES`|\Z)", "", mid)
        mid = re.sub(r"^\*\*מה לעשות עכשיו[^\n]*\n?", "", mid, flags=re.M).strip()
        if mid:
            parts.append(mid)
            parts.append("")

    if res:
        parts.append(res.rstrip())
        parts.append("")
    elif "`RESOURCES`" in mission:
        rm = re.search(r"`RESOURCES`[\s\S]*$", mission)
        if rm:
            parts.append(rm.group(0).rstrip())
            parts.append("")

    return "\n".join(parts).rstrip() + "\n\n"


def replace_mission(body: str, new_mission: str) -> str:
    m = re.search(r"### ▲ משימה[^\n]*\n", body)
    if not m:
        return body
    start = m.start()
    rest = body[m.end() :]
    end_rel = None
    for pat in (r"\n### ◎ חידון", r"\n---\s*$"):
        mm = re.search(pat, rest, flags=re.M)
        if mm and (end_rel is None or mm.start() < end_rel):
            end_rel = mm.start()
    if end_rel is None:
        end_rel = len(rest)
    return body[:start] + new_mission.rstrip() + "\n\n" + rest[end_rel:].lstrip("\n")


def polish_expanded(mission: str) -> str:
    """Light polish for already-expanded missions."""
    t = mission
    t = re.sub(
        r"\*\*מה לעשות עכשיו — 1 צעדים\.\*\*",
        "**מה לעשות עכשיו — 1 צעד.**",
        t,
    )
    t = re.sub(
        r"יש כאן \*\*1 צעדים\*\*",
        "יש כאן **1 צעד**",
        t,
    )
    # Drop redundant one-liner if we already have יש כאן N צעדים
    if "יש כאן **" in t:
        t = re.sub(
            r"^\*\*מה לעשות עכשיו — \d+ צעדים?\.\*\* סמנו וי אחרי כל צעד\.?\s*\n+",
            "",
            t,
            flags=re.M,
        )
    return t


def process_course(course_path: Path, apply_site_rewrites: bool) -> None:
    data = json.loads(course_path.read_text(encoding="utf-8"))
    changed = 0
    expanded = 0
    for stage in data["stages"]:
        sid = stage["id"]
        body = stage.get("body_md") or ""
        before = body

        if apply_site_rewrites and sid in REWRITES:
            body = replace_mission(body, REWRITES[sid])
        else:
            m = re.search(r"### ▲ משימה[\s\S]*?(?=\n### ◎ חידון|\n---\s*$)", body)
            if m:
                mission = clarify_labels(m.group(0))
                new_m = expand_mission(mission)
                if new_m:
                    body = replace_mission(body, new_m)
                    expanded += 1
                else:
                    body = replace_mission(body, polish_expanded(mission))

        body = clarify_labels(body)
        if body != before:
            stage["body_md"] = body
            changed += 1

    course_path.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"{course_path.name}: changed={changed} expanded={expanded}")


def main() -> None:
    for path in COURSES:
        process_course(path, apply_site_rewrites=path.name == "sites.json")


if __name__ == "__main__":
    main()
