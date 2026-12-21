/**
 * The "10 standard": what a format or skill must hold to be a 10 out of 10
 * for its kind, how the AI is told to meet it, and a quick grader the UI and
 * the factory use to show what is still missing. Client-safe (no server deps).
 */

export type StandardKind = "site" | "app" | "game" | "video" | "image" | "brand" | "agent" | "course" | "other";

export type Pillar = {
  code: string;
  /** Short Hebrew label shown in the UI. */
  label: string;
  /** What the AI must write for this pillar (Hebrew brief, concrete). */
  must: string;
  /** The pillar counts as present when any of these match. */
  detect: RegExp[];
};

export type Standard = { kind: StandardKind; label: string; pillars: Pillar[] };

const ANY_NUMBERS = /\b\d+(\.\d+)?\s?(ms|px|rem|fps|s|%|hz)\b/i;

const GAME: Pillar[] = [
  {
    code: "hook",
    label: "פנטזיה ומכניקה ייחודית אחת",
    must:
      "לפני הכול: משפט הפנטזיה (מה השחקן מרגיש), ומכניקה ייחודית אחת שמבדילה את המשחק (למשל drift שטוען נוס, near-miss שמכפיל ניקוד, זמן שמאט כשמתקרבים למכשול). הלולאה של 30 השניות, הדקה ו-10 הדקות.",
    detect: [/core (loop|mechanic|fantasy)|unique mechanic|signature mechanic|מכניקה (ייחודית|מרכזית)|לולאת (המשחק|ליבה)|פנטזיה/i],
  },
  {
    code: "identity",
    label: "זהות חזותית ואווירה",
    must:
      "כיוון אמנותי מוגדר: סגנון (low-poly, neon synthwave, toon, realistic), פלטה בקודי HEX עם תפקיד לכל צבע, תאורה ושעת יום, גופן ל-HUD, 3 רפרנסים במילים. החלטה מנומקת: 2D, 2.5D או 3D (Three.js / R3F). אף פעם לא \"צורות canvas\" בלי עיצוב.",
    detect: [/art direction|visual identity|זהות חזותית|כיוון אמנותי|palette|פלטה/i, /#[0-9a-f]{6}\b/i],
  },
  {
    code: "juice",
    label: "Game feel ו-Juice",
    must:
      "סעיף Juice עם מספרים: screen shake (משרעת בפיקסלים ודעיכה במילישניות), hitstop או slow-mo בהתנגשות (60–120ms), חלקיקים לכל פעולה, squash & stretch, FOV kick במהירות, מספרים קופצים, רטט בטלפון (navigator.vibrate), פידבק תוך 100ms לכל קלט.",
    detect: [/screen ?shake|hit ?stop|slow-?mo|juice|game feel|squash|particles?|חלקיקים|רעידת מסך/i],
  },
  {
    code: "audio",
    label: "סאונד ומוזיקה",
    must: "רשימת אפקטים לכל פעולה, מוזיקה בשכבות שעולה עם העוצמה, ducking, השתקה ושמירת העדפה, Web Audio או Howler, נכסים ברישיון CC0.",
    detect: [/\b(sfx|audio|sound|howler|web audio|music)\b|סאונד|צליל|מוזיק/i],
  },
  {
    code: "controls",
    label: "שליטה במובייל ובמקלדת",
    must:
      "סכמת שליטה מלאה: מגע (ג׳ויסטיק וירטואלי, החלקה או הטיה), מקלדת וגיימפד. touch-action: none, האזנה עם passive: false, נעילת viewport, safe-area, כפתורים של 44px לפחות, רגישות ו-dead zone במספרים.",
    detect: [/touch|joystick|gamepad|swipe|tilt|מגע|ג׳ויסטיק|ג'ויסטיק/i],
  },
  {
    code: "difficulty",
    label: "עקומת קושי ועיצוב שלבים",
    must: "טבלת קושי לפי זמן או שלב (קצב הופעה, מהירות, צפיפות), גלים, אירועים ובוס, נקודות מנוחה, ומה משתנה בכל דקה.",
    detect: [/difficulty|waves?|spawn (rate|table)|level design|קושי|גלים/i],
  },
  {
    code: "progression",
    label: "התקדמות וסיבה לשחק שוב",
    must: "מטבע במשחק, פתיחת רכבים או דמויות, שדרוגים עם מחירים, מצבי משחק, אתגר יומי, לוח תוצאות, ושמירה (localStorage או IndexedDB).",
    detect: [/progression|unlock|upgrade|leaderboard|currency|coins|replay|daily|שדרוג|מטבעות|פתיחת|לוח תוצאות/i],
  },
  {
    code: "flow",
    label: "מסכים, הדרכה ו-HUD",
    must: "זרימת מסכים: פתיחה, תפריט, הדרכה ב-10 השניות הראשונות בלי טקסט ארוך, HUD, Pause, Game Over עם ניסיון חוזר בלחיצה אחת, הגדרות.",
    detect: [/\bhud\b|tutorial|onboarding|pause|game over|menu|הדרכה|תפריט/i],
  },
  {
    code: "engineering",
    label: "הנדסה וביצועים עקביים",
    must:
      "סטאק אחד עקבי (אם Three.js אז R3F או vanilla, Tailwind רק לתפריטים), fixed timestep עם delta, object pooling ואפס הקצאות בלולאה, תקציב ביצועים (60fps בטלפון בינוני, draw calls, זיכרון), טעינת נכסים מראש.",
    detect: [/fixed (time)?step|delta ?time|object pool|pooling|draw calls|60 ?fps/i],
  },
  {
    code: "done",
    label: "אבני דרך והגדרת סיום",
    must: "Vertical slice קודם, משחק שאפשר לשחק בסוף כל שלב, ורשימת סיום מדידה: 60fps יציב 10 דקות, שלושה אנשים משחקים בלי הסבר, אין placeholders, קרדיטים לנכסים.",
    detect: [/vertical slice|milestone|definition of done|acceptance|checklist|אבני דרך|הגדרת סיום|רשימת בדיקה/i],
  },
];

const SITE: Pillar[] = [
  {
    code: "offer",
    label: "הבטחה ופעולה אחת",
    must: "למי האתר, ההבטחה במשפט אחד, והפעולה האחת שהגולש עושה (קביעת תור, וואטסאפ, רכישה). המסך הראשון אומר את שלושתם.",
    detect: [/value proposition|primary (cta|action)|hero|הבטחה|קריאה לפעולה|cta/i],
  },
  {
    code: "tokens",
    label: "מערכת עיצוב בקודים",
    must: "צבעים בקודי HEX עם תפקיד, זוג גופנים, סקאלת טיפוגרפיה עם clamp, ריווחים, רדיוסים וצללים.",
    detect: [/#[0-9a-f]{6}\b/i, /font|גופן/i],
  },
  {
    code: "motion",
    label: "שפת תנועה",
    must: "משכי זמן במילישניות, עקומות cubic-bezier, מה נכנס ואיך, גלילה, hover, ו-prefers-reduced-motion.",
    detect: [/cubic-bezier|ease|reduced-motion|תנועה|אנימצי/i],
  },
  {
    code: "sections",
    label: "מפת סקשנים עם תוכן אמיתי",
    must: "כל סקשן לפי הסדר, עם כותרת, טקסט אמיתי בעברית ותפקיד. פרטים חסרים ב[סוגריים].",
    detect: [/section|סקשן|מבנה העמוד|page anatomy/i],
  },
  {
    code: "signature",
    label: "רכיבי חתימה עם קוד",
    must: "3 עד 6 רכיבים שעושים את האתר לבלתי נשכח, עם קטע CSS או TSX קצר לכל אחד.",
    detect: [/```(css|tsx|jsx|ts|js|html)/i],
  },
  {
    code: "conversion",
    label: "המרה ואמון",
    must: "CTA ראשי ומשני, טפסים קצרים עם ולידציה, וואטסאפ, הוכחות אמיתיות, מחירים שקופים, אין דחיפות מזויפת.",
    detect: [/whatsapp|וואטסאפ|form|טופס|trust|testimonial|המלצות|ביקורות|conversion|המרה/i],
  },
  {
    code: "rtl",
    label: "עברית ו-RTL",
    must: "dir=rtl, לשון פנייה, מספרים ומחירים ב-bdi, אייקוני חץ הפוכים, ובדיקת RTL לכל רכיב.",
    detect: [/\brtl\b|dir="rtl"|עברית/i],
  },
  {
    code: "perf",
    label: "ביצועים ו-SEO",
    must: "LCP עד 2.5 שניות, INP עד 200ms, CLS עד 0.1, תמונות AVIF או WebP, מטא, OG ו-schema.",
    detect: [/\blcp\b|core web vitals|\bseo\b|lighthouse|ביצועים/i],
  },
  {
    code: "a11y",
    label: "נגישות ומובייל",
    must: "WCAG AA, ניגודיות, פוקוס נראה, אזורי לחיצה של 44px, ובדיקה ב-375px בלי גלילה לצד.",
    detect: [/wcag|a11y|accessib|נגישות/i, /375|mobile|מובייל|נייד/i],
  },
  {
    code: "done",
    label: "שלבים ורשימת סיום",
    must: "שלבי בנייה קטנים ממוספרים עם בדיקה אחרי כל אחד, ורשימת בדיקה סופית ממוספרת.",
    detect: [/checklist|definition of done|רשימת בדיקה|הגדרת סיום|quality/i],
  },
];

const APP: Pillar[] = [
  { code: "job", label: "משתמש ומשימה מרכזית", must: "מי המשתמש, המשימה האחת שהוא בא לעשות, ומדד הצלחה במספר.", detect: [/\busers?\b|persona|job to be done|audience|customers?|clients?|משתמש|לקוח|מטרה/i] },
  { code: "screens", label: "מפת מסכים וזרימות", must: "כל מסך, מה יש בו, ואיך עוברים ביניהם, כולל זרימת הרשמה ראשונה.", detect: [/screens?|flows?|views?|routes?|pages?|מסכים|מסך|זרימ/i] },
  { code: "data", label: "מודל נתונים", must: "טבלאות, שדות וקשרים, ומה נשמר איפה.", detect: [/schema|table|model|טבלה|נתונים/i] },
  { code: "security", label: "הרשאות ואבטחה", must: "התחברות, תפקידים, RLS או בדיקות בצד שרת, אין מפתחות בצד לקוח, הגבלת קצב.", detect: [/auth|rls|role|permission|הרשא|אבטח/i] },
  { code: "states", label: "מצבי ריק, טעינה ושגיאה", must: "לכל מסך: ריק, טעינה, שגיאה ואין חיבור, עם טקסט אמיתי.", detect: [/empty state|loading|error state|skeleton|מצב ריק|טעינה/i] },
  { code: "tokens", label: "מערכת עיצוב", must: "צבעים בקודי HEX, גופנים, ריווחים, רכיבים ומצבי רכיב.", detect: [/#[0-9a-f]{6}\b/i] },
  { code: "motion", label: "מיקרו-אינטראקציות", must: "מעברים בין מסכים, פידבק ללחיצה, משכי זמן ועקומות, ו-reduced motion.", detect: [/cubic-bezier|transition|micro-?interaction|תנועה|אנימצי/i] },
  { code: "integrations", label: "אינטגרציות", must: "כל שירות חיצוני, איך מתחברים, ומה קורה כשהוא נופל.", detect: [/api|webhook|integration|supabase|stripe|אינטגרצ/i] },
  { code: "perf", label: "ביצועים ונייד", must: "תקציב ביצועים, עבודה במובייל, ו-offline אם רלוונטי.", detect: [/performance|offline|pwa|mobile|ביצועים|נייד/i] },
  { code: "done", label: "בדיקות ורשימת סיום", must: "שלבים קטנים, בדיקות אוטומטיות למסלול הראשי, ורשימת סיום ממוספרת.", detect: [/test|checklist|definition of done|בדיק/i] },
];

const VIDEO: Pillar[] = [
  { code: "hook", label: "הוק בשתי השניות הראשונות", must: "מה רואים ושומעים ב-0 עד 2 שניות, ולמה ממשיכים לצפות.", detect: [/hook|הוק|first (2|two|3) seconds|שתי השניות/i] },
  { code: "format", label: "פורמט טכני", must: "יחס (9:16, 16:9), אורך, fps, רזולוציה, safe zones לכתוביות.", detect: [/9:16|16:9|1080|fps|aspect/i] },
  { code: "shots", label: "רשימת שוטים עם זמנים", must: "כל שוט עם זמן התחלה וסיום, מה בפריים, ותנועה.", detect: [/shot|שוט|scene|סצנה|storyboard/i, ANY_NUMBERS] },
  { code: "camera", label: "מצלמה, עדשה ותאורה", must: "סוג שוט, עדשה במ״מ, תנועת מצלמה, תאורה ושעת יום לכל שוט.", detect: [/\b\d{2,3}mm\b|lens|dolly|tracking|lighting|עדשה|תאורה/i] },
  { code: "character", label: "דמויות עקביות", must: "גיליון דמות קבוע (מראה, לבוש, גיל, סגנון) שחוזר מילה במילה בכל שוט.", detect: [/character|model|דמות|דוגמנ/i] },
  { code: "type", label: "טיפוגרפיה וכתוביות", must: "גופן, גודל, מיקום, אנימציית טקסט, וכתוביות מסונכרנות.", detect: [/caption|typography|כתוביות|טיפוגרפ|font|גופן/i] },
  { code: "audio", label: "סאונד וקריינות", must: "מוזיקה עם BPM, אפקטים, קריינות ומיקס.", detect: [/\bbpm\b|music|sfx|voice ?over|קריינות|מוזיק|סאונד/i] },
  { code: "edit", label: "קצב עריכה ומעברים", must: "קצב חיתוכים לפי הביט, סוגי מעברים, ושיא.", detect: [/cut|transition|edit|beat|מעבר|עריכה|חיתוך/i] },
  { code: "tool", label: "פרומפט לכלי היעד", must: "ניסוח מותאם לכלי (Veo, Kling, Runway, Midjourney או GSAP) כולל פרמטרים.", detect: [/veo|kling|runway|midjourney|sora|gsap|remotion|--ar/i] },
  { code: "done", label: "בדיקת מסירה", must: "רשימת בדיקה: כתוביות, safe zones, עקביות דמויות, לוגו וסיום עם קריאה לפעולה.", detect: [/checklist|רשימת בדיקה|delivery|מסירה/i] },
];

const GENERIC: Pillar[] = [
  { code: "role", label: "תפקיד מדויק", must: "תפקיד מומחה ספציפי, לא \"אתה עוזר\".", detect: [/you are|אתה (מומחה|מפתח|מעצב|ארכיטקט|במאי)|role/i] },
  { code: "goal", label: "מטרה והצלחה במספרים", must: "מה, למי, למה, ומה ההצלחה במספר.", detect: [/goal|success|מטרה|הצלחה/i] },
  { code: "concrete", label: "ערכים מדויקים", must: "קודי צבע, מידות, זמנים וכמויות. אף פעם לא \"מודרני ונקי\".", detect: [/#[0-9a-f]{6}\b/i, ANY_NUMBERS] },
  { code: "structure", label: "מבנה מלא", must: "כל חלק לפי הסדר עם תוכן אמיתי.", detect: [/^#{2,3}\s/m] },
  { code: "examples", label: "דוגמאות", must: "דוגמה טובה ודוגמה רעה לכל כלל חשוב.", detect: [/example|דוגמ/i] },
  { code: "rules", label: "חוקים ואיסורים", must: "מה חובה ומה אסור.", detect: [/do not|don't|never|אסור|אל ת/i] },
  { code: "steps", label: "שלבי עבודה", must: "שלבים קטנים ממוספרים עם בדיקה אחרי כל אחד.", detect: [/^\s*\d+[.)]\s/m] },
  { code: "edge", label: "מקרי קצה", must: "מה קורה כשחסר מידע, כשהקלט שגוי, וכשמשהו נופל.", detect: [/edge case|fallback|error|מקרי קצה|שגיאה/i] },
  { code: "tool", label: "התאמה לכלי היעד", must: "ניסוח שמתאים לכלי שבו משתמשים.", detect: [/cursor|claude|gemini|chatgpt|lovable|bolt|v0|antigravity/i] },
  { code: "done", label: "הגדרת סיום", must: "רשימת בדיקה סופית מדידה.", detect: [/checklist|definition of done|רשימת בדיקה|הגדרת סיום/i] },
];

export const STANDARDS: Record<StandardKind, Standard> = {
  game: { kind: "game", label: "משחק", pillars: GAME },
  site: { kind: "site", label: "אתר", pillars: SITE },
  app: { kind: "app", label: "אפליקציה", pillars: APP },
  video: { kind: "video", label: "סרטון", pillars: VIDEO },
  image: { kind: "image", label: "תמונה", pillars: VIDEO.filter((p) => !["audio", "edit", "format"].includes(p.code)).concat(GENERIC.slice(0, 3)) },
  brand: { kind: "brand", label: "מותג", pillars: GENERIC },
  agent: { kind: "agent", label: "סוכן", pillars: GENERIC },
  course: { kind: "course", label: "קורס", pillars: GENERIC },
  other: { kind: "other", label: "פורמט", pillars: GENERIC },
};

const KIND_HINTS: [StandardKind, RegExp][] = [
  ["game", /משחק|\bgames?\b|racing|shooter|arcade|platformer|three\.js|r3f|phaser|מרוץ|יריות/i],
  ["video", /סרטון|וידאו|\bvideo\b|\breels?\b|ריל|veo|kling|runway|sora|פרסומת/i],
  ["image", /תמונה|תמונות|midjourney|imagen|\bimage\b|photo ?shoot|פוסטר/i],
  ["app", /אפליקצי|\bapp\b|dashboard|crm|\bsaas\b|מערכת ניהול|לידים/i],
  ["site", /אתר|דף נחיתה|landing|website|\bsite\b|חנות|store/i],
  ["brand", /מיתוג|מותג|\bbrand\b|לוגו|logo/i],
  ["agent", /סוכן|\bagent\b|בוט|\bbot\b|mcp/i],
  ["course", /קורס|שיעור|\bcourse\b|lesson/i],
];

/** Best-guess kind from free text (latest message first). */
export function detectStandardKind(text: string, fallback: StandardKind = "other"): StandardKind {
  const t = text.slice(0, 4000);
  return KIND_HINTS.find(([, re]) => re.test(t))?.[0] ?? fallback;
}

export type Grade = { kind: StandardKind; score: number; pillars: { code: string; label: string; ok: boolean }[]; missing: string[] };

/** Out of 10, one point per pillar present. A quick structural check, not a taste judgement. */
export function gradeFormat(text: string, kind: StandardKind): Grade {
  const std = STANDARDS[kind] ?? STANDARDS.other;
  const pillars = std.pillars.map((p) => ({ code: p.code, label: p.label, ok: p.detect.every((re) => re.test(text)) }));
  const ok = pillars.filter((p) => p.ok).length;
  const score = Math.round((ok / pillars.length) * 100) / 10;
  return { kind: std.kind, score, pillars, missing: pillars.filter((p) => !p.ok).map((p) => p.label) };
}

/** The Hebrew brief block that tells the AI what a 10 looks like for this kind, plus the self-review gate. */
export function standardBrief(kind: StandardKind): string {
  const std = STANDARDS[kind] ?? STANDARDS.other;
  const lines = std.pillars.map((p, i) => `${i + 1}. **${p.label}:** ${p.must}`);
  return `## הסטנדרט של 10 ל${std.label} (חובה, כל עמוד בנפרד)
פורמט שחסר בו אחד מהעמודים האלה הוא לא 10, גם אם הוא נראה טוב. כל עמוד מקבל סעיף משלו עם ערכים מדויקים, לא משפט כללי.
${lines.join("\n")}

## בדיקה עצמית לפני שליחה
לפני שאתה כותב את הבלוק, עבור על ${std.pillars.length} העמודים אחד אחד. עמוד שחסר, כללי מדי ("אפקטים יפים", "עיצוב מודרני") או סותר עמוד אחר (למשל סטאק שלא מתאים ל-canvas או ל-Three.js): תקן לפני שאתה שולח. אל תכתוב ציון ואל תכתוב את הבדיקה עצמה בתשובה, רק פורמט שעובר אותה.`;
}

/** Grades a finished card: frontmatter `kind:` first, else the words of the card and the request. */
export function gradeCard(text: string, hint = ""): Grade {
  const fm = text.match(/^---[\s\S]*?\nkind:\s*([a-z]+)/i)?.[1]?.toLowerCase();
  const kind = fm && fm in STANDARDS ? (fm as StandardKind) : detectStandardKind(`${hint}\n${text}`, "other");
  return gradeFormat(text, kind);
}

/** The follow-up that asks the AI to complete exactly what is missing. */
export function improvePrompt(g: Grade): string {
  return `תעלה את ה${STANDARDS[g.kind].label} לרמת 10. תשלים בדיוק את מה שחסר, כל אחד בסעיף משלו עם ערכים מדויקים: ${g.missing.join(", ")}. החזר את הגרסה המלאה.`;
}
