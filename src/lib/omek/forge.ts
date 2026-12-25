import "server-only";
import { getFullIndex, forViewer, type PublicAsset } from "./index";
import { gateToMarkdown, getReadyToSellGate } from "./ready-to-sell";
import { expandTerms, scoreEntry } from "./search";
import type { IndexEntry } from "./static-index";
import { PROJECT_TYPE_LABELS, STAGE_LABELS, tierAllows, tokenize } from "./taxonomy";
import type { AccessTier, ProjectType, WorkStage } from "./types";
import { FORGE_TOOL_LABELS, type BusinessDetails, type ForgeTool } from "./forge-tools";
import { STANDARDS, type StandardKind } from "./standard";

export { FORGE_TOOLS, FORGE_TOOL_LABELS, type BusinessDetails, type ForgeTool } from "./forge-tools";


export type ForgeInput = {
  type: ProjectType;
  description: string;
  audience?: string;
  style?: string;
  tool: ForgeTool;
  business?: BusinessDetails;
};

export type ForgeBlueprint = {
  meta: {
    type: ProjectType;
    typeLabel: string;
    tool: ForgeTool;
    toolLabel: string;
    preview: boolean;
    generatedAt: string;
  };
  assets: PublicAsset[];
  videos: PublicAsset[];
  tabs: {
    prompt: string;
    rules: { filename: string; content: string };
    roadmap: string;
    qa: string;
    /** A reusable project skill (Claude Code SKILL.md / Cursor rule). */
    skill: { filename: string; content: string };
  };
};

/** Which 10-standard each forge project type is held to. */
const FORGE_STANDARD: Record<ProjectType, StandardKind> = {
  landing_page: "site",
  business_site: "site",
  "3d_site": "site",
  game: "game",
  app: "app",
  video_reels: "video",
  agent_bot: "agent",
  sales: "other",
};

/** Stages every blueprint should cover, in order. */
const CORE_STAGES: WorkStage[] = ["spec", "design", "build", "qa"];

export const STACK: Record<ProjectType, string> = {
  landing_page: "Next.js (App Router) + TypeScript + Tailwind, RTL מלא, קובץ תוכן אחד (content.ts), טופס + וואטסאפ, פריסה ל־Vercel.",
  business_site: "Next.js + TypeScript + Tailwind, Sanity או קובצי תוכן לניהול, ניתוב לכל שירות, SEO מלא (metadata, sitemap, schema), פריסה ל־Vercel.",
  "3d_site": "Next.js + React Three Fiber + drei, מודלי GLB דחוסים (Draco/Meshopt), fallback סטטי, אנימציות גלילה עם GSAP/ScrollTrigger.",
  game: "Three.js / React Three Fiber (ווב) או Capacitor לעטיפת מובייל, לולאת משחק עם fixed timestep, נכסים CC0/CC-BY בלבד, שמירה מקומית.",
  app: "Next.js או Expo, Supabase (Auth + Postgres + RLS), ולידציה עם zod, מצבי טעינה/שגיאה לכל מסך.",
  video_reels: "תסריט שוט־אחר־שוט, יחס 9:16 ב־1080×1920, כתוביות עבריות, כלי יצירה (Kling / Veo / Runway / Remotion) לפי הצורך.",
  agent_bot: "Claude API / Agent SDK, כלים מוגדרים עם סכמות, מפתחות בשרת בלבד, אישור אדם לכל פעולת כתיבה, לוגים ו־evals.",
  sales: "דמו חי על Vercel, הצעת מחיר מתבנית, תסריט שיחה, כרטיסי התנגדויות ורילס לפני/אחרי.",
};

export const PRINCIPLES: Record<ProjectType, string[]> = {
  landing_page: [
    "עיצוב שלא נראה כמו AI: כיוון אסתטי אחד ברור, טיפוגרפיה מכוונת (Heebo/Assistant לעברית + גופן תצוגה אחד), בלי גרדיאנט סגול ברירת מחדל ובלי אייקונים גנריים בכל כרטיס.",
    "מסר אחד, פעולה אחת: כותרת שמדברת בשפת הלקוח, CTA קבוע לוואטסאפ, הוכחה חברתית מעל הקפל.",
    "Mobile-first ב־375px, RTL מושלם, LCP מתחת ל־2.5 שניות.",
  ],
  business_site: [
    "עיצוב שלא נראה כמו AI: מערכת עיצוב קטנה (צבעים, רווחים, רדיוסים) שנאכפת בכל דף.",
    "כל שירות = דף עם כוונת חיפוש משלו, H1 ייחודי ו־CTA.",
    "תוכן ניתן לעדכון בלי מפתח (CMS / קובץ תוכן), RTL ו־Mobile-first.",
  ],
  "3d_site": [
    "התלת־ממד משרת את המסר ולא מחליף אותו: טקסט קריא תמיד, CTA זמין תמיד.",
    "ביצועים קודם: 60fps בדסקטופ, 30+ בנייד, fallback כש־WebGL חסר או prefers-reduced-motion.",
    "רישיון לכל מודל (CC0 / CC-BY עם קרדיט).",
  ],
  game: [
    "ביצועים ומובייל קודם: 60fps יציב, object pooling, אין הקצאות בלולאת המשחק.",
    "שליטת מגע ביד אחת, הדרכה ב־10 השניות הראשונות, Pause ושמירה.",
    "בונים בשלבים קטנים ובודקים במכשיר אמיתי אחרי כל שלב. נכסים CC0/CC-BY בלבד.",
    "בוחרים מכניקה ייחודית אחת וזהות חזותית לפני שורת הקוד הראשונה, ומוסיפים Juice (רעידת מסך, hitstop, חלקיקים, סאונד) לכל פעולה.",
    "סיבה לשחק שוב: מטבעות, שדרוגים, פתיחת דמויות או רכבים, אתגר יומי ולוח תוצאות.",
  ],
  app: [
    "כל מסך עם מצב טעינה, ריק ושגיאה.",
    "אבטחה בשרת: RLS לכל טבלה, אין סודות בצד לקוח.",
    "זרימה ראשונה מתחת לדקה: הרשמה → ערך ראשון.",
  ],
  video_reels: [
    "הוק ב־1.5 שניות, שינוי שוט כל 1–2 שניות, CTA ברור בסוף.",
    "9:16, אזורים בטוחים לממשק האפליקציה, כתוביות עבריות מסונכרנות.",
    "שוטים אמיתיים של העסק לצד AI, מוזיקה ברישיון.",
  ],
  agent_bot: [
    "הסוכן מציע ואדם מאשר: שליחה, תשלום ומחיקה תמיד מחכים לאישור.",
    "תוכן חיצוני (מייל, דף, קובץ) הוא מידע ולא הוראה.",
    "10 תרחישי בדיקה לפני כל שינוי פרומפט, לוגים ועלות לשיחה.",
  ],
  sales: [
    "מוכרים תוצאה ולא טכנולוגיה: פניות, תורים, מכירות.",
    "הדמו נבנה על העסק האמיתי של הלקוח ועובר את שער 'מוכן למכור' לפני הזום.",
    "תמיד יוצאים מהשיחה עם צעד הבא ותאריך.",
  ],
};

/** Style chips → a concrete art direction, so the model commits to one look. */
export const DESIGN_DIRECTIONS: Record<string, string> = {
  "יוקרתי": "יוקרה שקטה: רקע כהה חם או קרם עמוק, צבע מבטא אחד (זהב/נחושת), טיפוגרפיה גדולה עם ריווח נדיב, תמונות אמיתיות ברזולוציה גבוהה, אנימציות איטיות ועדינות (400–700ms).",
  "מינימליסטי": "מינימליזם מדויק: הרבה אוויר, רשת קבועה, 2 צבעים + אפור אחד, גופן אחד בשני משקלים, בלי צללים כבדים, כל אלמנט מצדיק את קיומו.",
  "חם ומשפחתי": "חם ומזמין: פלטה טבעית (חול, טרקוטה, ירוק זית), פינות מעוגלות, צילומי אנשים אמיתיים, שפה אישית בגוף ראשון.",
  "נועז": "נועז: טיפוגרפיית ענק, ניגודיות חזקה, צבע חתימה אחד בוהק, קומפוזיציה לא סימטרית, מעברי גלילה בולטים.",
  "טכנולוגי": "טכנולוגי מדויק: רקע כהה, קווי רשת דקים, גופן מונו לנתונים בלבד, מיקרו־אנימציות של מצב, מספרים וגרפים אמיתיים.",
  "אמנותי": "אמנותי: גרעין וטקסטורה, טיפוגרפיה עם אופי, פריסה עורכת (editorial), תמונה אחת חזקה בכל מסך.",
  "ריאליסטי": "ריאליסטי: חומרים ותאורה אמיתיים (PBR), צבעים טבעיים, צל ועומק נכונים, בלי אפקטים מוגזמים.",
  "קולנועי": "קולנועי: יחס רחב, תאורה דרמטית, תנועת מצלמה איטית, מעברים רכים, פסקול שמוביל את הקצב.",
  "רך וידידותי": "רך וידידותי: פינות מעוגלות, צבעי פסטל עם מבטא אחד חי, איורים קטנים במצבים ריקים, מיקרו־אנימציות קופצניות וטקסטים בגובה העיניים.",
  "אמין ומקצועי": "אמין ומקצועי: כחול עמוק ואפורים נקיים, טבלאות וטפסים מסודרים, היררכיה ברורה, בלי אפקטים, הדגשה רק למה שדורש פעולה.",
  "ניאון / סייברפאנק": "ניאון / סייברפאנק: רקע לילי כהה, קווי ניאון ורוד־טורקיז זוהרים (bloom), גשם והשתקפויות, HUD זוויתי עם גופן מונו, ופוסט־פרוססינג עדין (chromatic aberration).",
  "פיקסל־ארט": "פיקסל־ארט: רזולוציה נמוכה בכוונה (16 או 32 פיקסל לאריח) עם סקייל שלם בלי טשטוש, פלטה מוגבלת של 16–32 צבעים, אנימציות פריים־בפריים, וגופן פיקסל ל־HUD.",
  "3D ריאליסטי": "3D ריאליסטי: חומרי PBR, תאורת HDRI וצללים רכים, עומק שדה ו־motion blur מתונים, צבעוניות טבעית, ו־LOD כדי לשמור על 60fps בנייד.",
  "מינימליסטי נקי": "מינימליסטי נקי: צורות גיאומטריות פשוטות, 2–3 צבעים חזקים על רקע אחיד, בלי טקסטורות, HUD מינימלי, והתנועה והאפקטים הם שמספרים את הסיפור.",
  "קרטון / ארקייד": "קרטון / ארקייד: צבעים רוויים, קווי מתאר עבים, הגזמה ב־squash & stretch, חלקיקים ורעידות מסך בכל פגיעה, וגופן כותרות שמן ושמח.",
  "פנטזיה": "פנטזיה: עולם קסום עם תאורה חמה וזוהר מאגי, פלטה סגולה־זהובה, ממשק עם מסגרות מעוטרות, ואפקטי חלקיקים לכישופים ולפריטים.",
  "מקצועי ותמציתי": "אישיות מקצועית ותמציתית: משפטים קצרים, תשובה קודם ופירוט רק לפי בקשה, בלי אימוג'י ובלי חנופה, ושאלה אחת בכל פעם כשחסר מידע.",
  "חם ואישי": "אישיות חמה ואישית: פונה בשם, מגלה הבנה במשפט אחד ואז עוזר, עברית מדוברת וטבעית, אימוג'י אחד לכל היותר, וסירוב עדין עם חלופה.",
  "שנון והומוריסטי": "אישיות שנונה: הומור קליל שלא בא על חשבון התשובה, משפטים קצרים וקצביים, בלי בדיחות בנושאים רגישים או בתלונות.",
  "רשמי ומדויק": "אישיות רשמית ומדויקת: שפה תקנית, מספרים ותאריכים מדויקים, ציטוט המקור לכל עובדה, ואמירה מפורשת כשאין מידע.",
  "UGC אותנטי": "UGC אותנטי: צילום בטלפון ביד, אור טבעי, דיבור ישיר למצלמה, חיתוכים מהירים, כתוביות גדולות, ומראה של לקוח אמיתי ולא של פרסומת.",
  "אנימציה / מושן": "אנימציה / מושן: טיפוגרפיה קינטית, צורות וגרפים שזזים על הביט, מעברים חלקים בין סצנות, ופלטה של 3 צבעים לכל הסרטון.",
};

/** Measurable finish line per type. */
export const DONE: Record<ProjectType, string[]> = {
  landing_page: ["Lighthouse בנייד: Performance 90+, Accessibility 95+, SEO 100", "טופס ווואטסאפ נבדקו עם פנייה אמיתית", "אין גלילה לצדדים ב־375px", "כל הטקסטים אמיתיים, בלי Lorem ובלי placeholder"],
  business_site: ["Lighthouse בנייד 90+ בכל דף", "metadata, sitemap.xml, robots.txt ו־schema לעסק", "כל דף שירות עם H1 ייחודי ו־CTA", "תוכן ניתן לעריכה בלי מפתח"],
  "3d_site": ["60fps בדסקטופ ו־30+ בנייד בינוני", "fallback סטטי כש־WebGL חסר ו־prefers-reduced-motion מכובד", "מודלים דחוסים, משקל דף ראשון מתחת ל־3MB", "קובץ קרדיטים לכל מודל"],
  game: ["60fps יציב 10 דקות בטלפון בינוני", "הדרכה ב־10 השניות הראשונות, Pause ושמירה", "שלושה אנשים משחקים בלי הסבר", "קובץ קרדיטים לכל נכס"],
  app: ["הרשמה עד ערך ראשון מתחת לדקה", "RLS על כל טבלה, משתמש א' לא רואה נתונים של ב'", "מצב טעינה, ריק ושגיאה בכל מסך", "אין סודות בצד לקוח"],
  video_reels: ["הוק ב־1.5 שניות", "9:16 ב־1080×1920 עם כתוביות עבריות מסונכרנות", "CTA ברור ב־2 השניות האחרונות", "מוזיקה ונכסים ברישיון"],
  agent_bot: ["10 תרחישי בדיקה עוברים", "כל פעולת כתיבה מחכה לאישור אדם", "מפתחות בשרת בלבד, לוגים ועלות לשיחה", "תוכן חיצוני לא מפעיל פעולות"],
  sales: ["הדמו חי על קישור ציבורי ועובר את שער מוכן למכור", "הצעת מחיר מוכנה עם 3 חבילות", "תסריט שיחה וכרטיסי התנגדויות מודפסים", "צעד הבא ותאריך נקבעים בשיחה"],
};

export const ROLE: Record<ProjectType, string> = {
  landing_page: "מעצב מוצר ומפתח פרונטאנד בכיר בסטודיו בוטיק, שמתמחה בדפי נחיתה שממירים",
  business_site: "מפתח Next.js בכיר ומומחה SEO מקומי, שבונה אתרי עסק שמביאים פניות",
  "3d_site": "מפתח קריאייטיב בכיר ל־WebGL ו־React Three Fiber",
  game: "מפתח משחקים בכיר עם ניסיון במובייל ובביצועים",
  app: "מהנדס Full-stack בכיר שבונה מוצרי SaaS מאובטחים",
  video_reels: "במאי ועורך וידאו בכיר לרשתות חברתיות",
  agent_bot: "ארכיטקט סוכני AI בכיר שבונה סוכנים בטוחים לפרודקשן",
  sales: "יועץ מכירות ומפתח דמו בסטודיו בוטיק",
};

export function designDirection(style?: string): string {
  const picked = (style ?? "")
    .split(/[,،·]/)
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => DESIGN_DIRECTIONS[x] ?? `${x}: תרגם את הסגנון להחלטות מדויקות של צבע, גופן, ריווח ותנועה.`);
  if (!picked.length) {
    return "בחר כיוון אסתטי אחד שמתאים לקהל, כתוב אותו במשפט אחד לפני שמתחילים, ואל תסטה ממנו.";
  }
  return picked.map((d) => `- ${d}`).join("\n");
}

function slugify(input: ForgeInput): string {
  const base = (input.business?.name || PROJECT_TYPE_LABELS[input.type] || "project").toString();
  const latin = base.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return latin || `omek-${input.type.replace(/_/g, "-")}`;
}

export function stageGuide(assets: IndexEntry[]): string {
  const order: WorkStage[] = ["spec", "design", "build", "qa", "marketing", "sales"];
  const lines: string[] = [];
  for (const st of order) {
    const fit = assets.filter((a) => a.stages.includes(st));
    if (!fit.length) continue;
    lines.push(`- **${STAGE_LABELS[st]}:** ${fit.map((a) => a.title).join(" · ")}`);
  }
  return lines.join("\n");
}

export function criticalGate(type: ProjectType): string {
  const gate = getReadyToSellGate(type);
  const items = gate.sections.flatMap((sec) => sec.items.filter((i) => i.critical).map((i) => `- [ ] ${i.label} (${i.how})`));
  return items.join("\n");
}

function skillFile(input: ForgeInput, assets: IndexEntry[]): { filename: string; content: string } {
  const slug = slugify(input);
  const label = PROJECT_TYPE_LABELS[input.type];
  const desc = `בונה ${label} של Studio Omek ברמת פרימיום: ${input.description.replace(/\s+/g, " ").slice(0, 160)}. השתמש בסקיל הזה בכל משימה בפרויקט הזה.`;
  const body = `# ${label} · סקיל פרויקט

## מתי להשתמש
בכל משימה בפרויקט: מאפיון ועד מסירה. הסקיל מחליף הסברים חוזרים.

## תפקיד
אתה ${ROLE[input.type]}. עובדים בעברית וב־RTL מלא.

## הפרויקט
${input.description}
${input.audience ? `קהל יעד: ${input.audience}\n` : ""}${businessBlock(input.business)}

## סטאק
${STACK[input.type]}

## כיוון עיצובי
${designDirection(input.style)}

## תהליך קבוע לכל משימה
1. קרא את המשימה ואת הקבצים הרלוונטיים לפני שכותבים קוד.
2. כתוב תוכנית קצרה של 3–6 צעדים.
3. בצע צעד אחד בכל פעם, ובדוק אותו (build, TypeScript, lint, תצוגה בנייד).
4. אל תמציא פרטי עסק, מחירים או המלצות. חסר מידע? שאל.
5. סיים בסיכום: מה השתנה, מה נבדק, מה נשאר.

## עקרונות
${PRINCIPLES[input.type].map((p) => `- ${p}`).join("\n")}

## הגדרת סיום
${DONE[input.type].map((d) => `- [ ] ${d}`).join("\n")}

## שער מוכן למכור (סעיפים קריטיים)
${criticalGate(input.type)}

## חומרים מהכספת לפי שלב
${stageGuide(assets) || "- אין חומרים מקושרים"}

## אסור
- למחוק קבצים קיימים או לשנות מבנה בלי סיבה כתובה.
- מפתחות API או סודות בקוד צד־לקוח.
- commit או push בלי אישור מפורש.
`.replace(/\n{3,}/g, "\n\n");

  if (input.tool === "cursor") {
    return {
      filename: `.cursor/rules/${slug}.mdc`,
      content: `---\ndescription: ${desc}\nglobs:\nalwaysApply: true\n---\n\n${body}`,
    };
  }
  return {
    filename: `.claude/skills/${slug}/SKILL.md`,
    content: `---\nname: ${slug}\ndescription: ${desc}\n---\n\n${body}`,
  };
}

const MAX_BODY = 6000;
const MAX_APPENDIX = 36000;

export function pickAssets(
  all: IndexEntry[],
  input: ForgeInput,
  tier: AccessTier,
  preview: boolean,
): IndexEntry[] {
  const text = [input.description, input.audience, input.style, input.business?.field]
    .filter(Boolean)
    .join(" ");
  const terms = expandTerms(text);
  const pool = all.filter(
    (e) =>
      e.kind !== "video" &&
      e.copyable &&
      e.projectTypes.includes(input.type) &&
      (preview || tierAllows(tier, e.access)),
  );

  // Check what the user actually typed (synonyms would add "unity" to every game).
  const raw = tokenize(text);
  const mentioned = (re: RegExp) => raw.some((t) => re.test(t));
  const wantsEngine = mentioned(/unity|unreal|quest|godot|vr/);
  const scored = pool
    .map((e) => {
      let s = scoreEntry(e, terms);
      if (e.kind === "template") s += 3;
      if (e.categoryId.startsWith("method-")) s += 4; // the method scripts lead
      if (e.access === "free") s += 1;
      // Don't push 3D formats into a flat site unless asked for.
      if (input.type !== "3d_site" && e.projectTypes.includes("3d_site") && !mentioned(/^3d$|תלת|three|webgl/)) s -= 5;
      // Engine-specific game packs only when that engine is named.
      if (input.type === "game" && !wantsEngine && /unity|unreal|meta-quest|nvidia/.test(e.categoryId)) s -= 12;
      if (input.type === "game" && /playcanvas|pmndrs|claude-agents|design/.test(e.categoryId)) s += 2;
      return { e, s };
    })
    .sort((a, b) => b.s - a.s);

  const picked: IndexEntry[] = [];
  const perCat = new Map<string, number>();
  const titles = new Set<string>();
  const take = (e: IndexEntry) => {
    if (picked.includes(e) || titles.has(e.title.trim())) return false;
    const n = perCat.get(e.categoryId) ?? 0;
    if (n >= 2) return false;
    picked.push(e);
    titles.add(e.title.trim());
    perCat.set(e.categoryId, n + 1);
    return true;
  };

  // 1) best asset per core stage, so the package covers Spec → QA
  for (const st of CORE_STAGES) {
    const hit = scored.find((x) => x.e.stages.includes(st) && !picked.includes(x.e));
    if (hit) take(hit.e);
  }
  // 2) fill by relevance up to 8
  for (const { e, s } of scored) {
    if (picked.length >= 8) break;
    // After the minimum of 5, only keep genuinely relevant items.
    if (picked.length >= 5 && s < 3) break;
    take(e);
  }
  return picked.slice(0, Math.max(5, Math.min(8, picked.length)));
}

export function pickVideos(all: IndexEntry[], input: ForgeInput): IndexEntry[] {
  const terms = expandTerms(`${input.description} ${input.style ?? ""}`);
  return all
    .filter((e) => e.kind === "video" && e.projectTypes.includes(input.type))
    .map((e) => ({ e, s: scoreEntry(e, terms) + (e.videoUrl ? 3 : 0) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 2)
    .map((x) => x.e);
}

export function businessBlock(b?: BusinessDetails): string {
  if (!b || !Object.values(b).some((v) => (Array.isArray(v) ? v.length : v))) return "";
  const lines = ["## פרטי העסק (אמיתיים — אל תמציא)"];
  if (b.name) lines.push(`- שם: ${b.name}`);
  if (b.field) lines.push(`- תחום: ${b.field}`);
  if (b.city) lines.push(`- עיר / אזור: ${b.city}`);
  if (b.phone) lines.push(`- טלפון / וואטסאפ: ${b.phone}`);
  if (b.services?.length) lines.push(`- שירותים: ${b.services.join(", ")}`);
  if (b.usp) lines.push(`- מה מבדל אותם: ${b.usp}`);
  return lines.join("\n");
}

function rulesFile(input: ForgeInput): { filename: string; content: string } {
  const filename =
    input.tool === "cursor"
      ? ".cursorrules"
      : input.tool === "claude_code"
        ? "CLAUDE.md"
        : input.tool === "antigravity"
          ? "AGENTS.md"
          : "STYLE_BIBLE.md";
  const label = PROJECT_TYPE_LABELS[input.type];
  const isWeb = ["landing_page", "business_site", "3d_site", "app", "sales"].includes(input.type);

  if (input.tool === "video_tool") {
    return {
      filename,
      content: `# Style Bible · ${label}

## מותג
- סגנון: ${input.style || "נקי, פרימיום, אמיתי"}
- קהל: ${input.audience || "לקוחות העסק"}

## חוקי צילום ועריכה
- יחס 9:16, 1080×1920, 24–30fps.
- הוק ב־1.5 השניות הראשונות; שינוי שוט כל 1–2 שניות.
- כתוביות עבריות בגופן מודגש, בתוך האזור הבטוח (לא בתחתית 20%).
- תאורה ופלטה עקביות בין שוטים; אותה דמות = אותו תיאור מילולי בכל פרומפט.
- בלי טקסט שנוצר בתוך הווידאו (מוסיפים בעריכה).

## אסור
- מוזיקה בלי רישיון, לוגואים של אחרים, פנים של אנשים אמיתיים בלי אישור.
`,
    };
  }

  return {
    filename,
    content: `# ${filename} · ${label}

## הפרויקט
${input.description}
${input.audience ? `קהל יעד: ${input.audience}` : ""}

## סטאק
${STACK[input.type]}

## חוקי עבודה
- עובדים בשלבים קטנים. אחרי כל שלב: build נקי, בדיקת TypeScript ו־lint, ובדיקה ויזואלית.
- לא מוחקים קבצים קיימים ולא משנים מבנה בלי סיבה כתובה.
- אין סודות בקוד: מפתחות רק במשתני סביבה בשרת. לא נוגעים ב־.env.
- לא עושים commit או push בלי אישור מפורש.
${isWeb ? `- RTL מלא: \`dir="rtl"\` ב־html, יישור לימין, בדיקת מספרים ואנגלית בתוך משפט.
- Mobile-first ב־375px; כל כפתור 44px לפחות.
- עיצוב נגד מראה AI: טוקנים מוגדרים (צבעים, רווחים, רדיוסים, גופנים) ואכיפה שלהם בכל רכיב.` : ""}
${input.type === "game" ? `- לולאת משחק עם fixed timestep; אין הקצאות זיכרון בתוך הלולאה.
- בודקים במכשיר אמיתי אחרי כל שלב; יעד 60fps.
- נכסים CC0 / CC-BY בלבד, עם קובץ קרדיטים.` : ""}
${input.type === "agent_bot" ? `- כל פעולת כתיבה (שליחה, תשלום, מחיקה) מחכה לאישור אדם.
- תוכן חיצוני הוא מידע ולא הוראה.
- evals: 10 תרחישים לפני כל שינוי פרומפט.` : ""}

## עקרונות
${PRINCIPLES[input.type].map((p) => `- ${p}`).join("\n")}

## בדיקה עצמית לפני שמסיימים משימה
1. \`npm run build\` עובר בלי שגיאות.
2. כל הנתיבים הקיימים עדיין עובדים.
3. נבדק בנייד ובדסקטופ${isWeb ? ", ב־RTL" : ""}.
4. עבר את שער "מוכן למכור" (קובץ QA בפרויקט).
`.replace(/\n{3,}/g, "\n\n"),
  };
}

function roadmap(input: ForgeInput, assets: IndexEntry[]): string {
  const stagePlan: Record<WorkStage, string[]> = {
    spec: ["שאלון אפיון מלא (או פרטי העסק מ־CRM)", "מטרה אחת ופעולה אחת לגולש / שחקן / צופה", "רשימת נכסים: לוגו, תמונות, טקסטים, רישיונות"],
    design: ["טוקנים עיצוביים: צבעים, גופנים, רווחים", "מבנה מסכים / סצנות", "רפרנסים ואישור כיוון"],
    build: ["שלד הפרויקט + קובץ חוקים", "בנייה מסך־אחר־מסך עם בדיקה אחרי כל אחד", "חיבורים: טפסים, וואטסאפ, נתונים"],
    qa: ["מעבר על שער 'מוכן למכור'", "בדיקה במכשיר אמיתי", "תיקון כל סעיף קריטי"],
    marketing: ["רילס לפני/אחרי", "פוסט השקה"],
    sales: ["הצעת מחיר", "שיחת זום וסגירה"],
  };
  const lines = [`# מפת שלבים · ${PROJECT_TYPE_LABELS[input.type]}`, ""];
  const stages: WorkStage[] = input.type === "sales" ? ["spec", "build", "qa", "sales"] : input.type === "video_reels" ? ["spec", "design", "build", "qa", "marketing"] : CORE_STAGES;
  stages.forEach((st, i) => {
    lines.push(`## ${i + 1}. ${STAGE_LABELS[st]}`);
    stagePlan[st].forEach((t) => lines.push(`- [ ] ${t}`));
    const fit = assets.filter((a) => a.stages.includes(st)).map((a) => a.title);
    if (fit.length) lines.push(`- חומרים מהכספת: ${fit.join(" · ")}`);
    lines.push("");
  });
  return lines.join("\n").trim();
}

function superPrompt(
  input: ForgeInput,
  assets: IndexEntry[],
  videos: IndexEntry[],
  preview: boolean,
  rulesName: string,
): string {
  const label = PROJECT_TYPE_LABELS[input.type];
  const tool = FORGE_TOOL_LABELS[input.tool];
  const head = `# פרומפט־על · ${label} · ${tool}

אתה ${ROLE[input.type]}. אתה עובד עבור Studio Omek ובונה ${label} ברמת פרימיום, ב־RTL מלא ובעברית. המטרה: תוצאה שלקוח משלם עליה בשמחה, לא דמו.

## המשימה
${input.description}
${input.audience ? `\nקהל יעד: ${input.audience}` : ""}${input.style ? `\nסגנון עיצובי: ${input.style}` : ""}

${businessBlock(input.business)}

## סטאק
${STACK[input.type]}

## כיוון עיצובי
${designDirection(input.style)}

## עקרונות שאסור לוותר עליהם
${PRINCIPLES[input.type].map((p) => `- ${p}`).join("\n")}

## הגדרת סיום (מדידה)
${DONE[input.type].map((d) => `- ${d}`).join("\n")}

## הסטנדרט של 10 (כל עמוד מקבל סעיף משלו בתוכנית)
${STANDARDS[FORGE_STANDARD[input.type]].pillars.map((p, i) => `${i + 1}. ${p.label}: ${p.must}`).join("\n")}

## איך עובדים (שלב אחרי שלב)
1. קרא את \`${rulesName}\` ופעל לפיו לאורך כל העבודה.
2. אפיון: סכם במשפטים קצרים מה בונים, למי, ומה הפעולה האחת. אם חסר מידע קריטי, שאל לפני שממשיכים.
3. עיצוב: הגדר טוקנים (צבעים, גופנים, רווחים, רדיוסים) והצג מבנה מסכים.
4. בנייה: מסך אחר מסך. אחרי כל מסך הרץ build, TypeScript ו־lint, ותקן לפני שממשיך.
5. בדיקה: עבור על הסעיפים הקריטיים של שער "מוכן למכור" (למטה) וסמן כל אחד. אל תסיים עם סעיף קריטי פתוח.
6. בסיום: סיכום קצר — מה נבנה, מה נבדק, ומה נשאר.

## חוקי ברזל
- לא מוחקים קבצים קיימים ולא עושים commit / push בלי אישור.
- אין מפתחות או סודות בקוד.
- לא ממציאים פרטי עסק, מחירים או המלצות. משתמשים רק במה שנמסר.

## פורמט תשובה בכל שלב
- כותרת השלב, מה עשית בנקודות קצרות, אילו קבצים השתנו, ומה נבדק.
- אם משהו נכשל: מה נכשל, למה, ואיך תיקנת.

## שער מוכן למכור (סעיפים קריטיים)
${criticalGate(input.type)}`;

  const list = [
    "",
    "## חומרים שנבחרו מהכספת",
    ...assets.map((a, i) => `${i + 1}. ${a.title} · ${a.category} (${a.stages.map((s) => STAGE_LABELS[s]).join(", ")})`),
    "",
    "## איך להשתמש בחומרים לפי שלב",
    stageGuide(assets) || "- אין חומרים מקושרים",
    ...(videos.length
      ? ["", "## שיעורי הדרכה מומלצים", ...videos.map((v) => `- ${v.title} (${v.category})`)]
      : []),
  ].join("\n");

  if (preview) {
    return `${head.replace(/\n{3,}/g, "\n\n")}\n${list}\n\n---\nזו גרסת טעימה. במסלול קורס / Pro הפרומפט כולל את הטקסט המלא של כל הפורמטים והסקילים שנבחרו.`;
  }

  let budget = MAX_APPENDIX;
  const appendix: string[] = ["", "## נספח: הטקסט המלא של החומרים (להשתמש לפי השלב)"];
  for (const a of assets) {
    if (budget <= 0) break;
    const body = a.body().trim();
    if (!body) continue;
    const slice = body.length > MAX_BODY ? `${body.slice(0, MAX_BODY)}\n…(קוצר — הגרסה המלאה בספרייה)` : body;
    const chunk = `\n### ${a.title}\n${slice}`;
    budget -= chunk.length;
    appendix.push(chunk);
  }

  return `${head.replace(/\n{3,}/g, "\n\n")}\n${list}\n${appendix.join("\n")}`;
}

/** Build the full 4-tab package. Deterministic — no external AI calls, no keys. */
export async function compileBlueprint(
  input: ForgeInput,
  tier: AccessTier,
  opts: { preview: boolean },
): Promise<ForgeBlueprint> {
  const all = await getFullIndex();
  const assets = pickAssets(all, input, tier, opts.preview);
  const videos = pickVideos(all, input);
  const rules = rulesFile(input);
  const gate = getReadyToSellGate(input.type);

  return {
    meta: {
      type: input.type,
      typeLabel: PROJECT_TYPE_LABELS[input.type],
      tool: input.tool,
      toolLabel: FORGE_TOOL_LABELS[input.tool],
      preview: opts.preview,
      generatedAt: new Date().toISOString(),
    },
    assets: assets.map((a) => forViewer(a, tier)),
    videos: videos.map((v) => forViewer(v, tier)),
    tabs: {
      prompt: superPrompt(input, assets, videos, opts.preview, rules.filename),
      rules: opts.preview
        ? { filename: rules.filename, content: `${rules.content.split("\n").slice(0, 14).join("\n")}\n\n…(הקובץ המלא נפתח במסלול קורס / Pro)` }
        : rules,
      roadmap: roadmap(input, assets),
      qa: opts.preview
        ? `${gateToMarkdown(gate).split("\n").slice(0, 12).join("\n")}\n\n…(השער המלא נפתח במסלול קורס)`
        : gateToMarkdown(gate),
      skill: opts.preview
        ? (() => {
            const sk = skillFile(input, assets);
            return { filename: sk.filename, content: `${sk.content.split("\n").slice(0, 22).join("\n")}\n\n…(הסקיל המלא נפתח במסלול קורס / Pro)` };
          })()
        : skillFile(input, assets),
    },
  };
}
