import type { ProjectType } from "./types";

export type GateItem = {
  id: string;
  label: string;
  /** Why it matters / how to check — one line */
  how: string;
  weight: number;
  /** A failing critical item blocks "ready to sell" regardless of score */
  critical?: boolean;
};

export type GateSection = { id: string; title: string; items: GateItem[] };

export type ReadyToSellGate = {
  projectType: ProjectType;
  title: string;
  passScore: number;
  sections: GateSection[];
};

const WEB_MOBILE: GateSection = {
  id: "mobile",
  title: "נייד",
  items: [
    { id: "m-real-device", label: "נבדק בטלפון אמיתי (iPhone + Android)", how: "לא רק DevTools — Safari ו־Chrome על מכשיר", weight: 3, critical: true },
    { id: "m-no-xscroll", label: "אין גלילה לצדדים ואין טקסט חתוך", how: "גוללים כל דף עד הסוף ב־375px", weight: 3, critical: true },
    { id: "m-tap", label: "כפתורים בגודל אצבע (44px+) ותפריט שעובד", how: "פותחים וסוגרים תפריט, לוחצים על כל CTA", weight: 2 },
  ],
};

const WEB_RTL: GateSection = {
  id: "rtl",
  title: "RTL ושפה",
  items: [
    { id: "r-align", label: "יישור לימין, מספרים ואנגלית לא מתהפכים", how: "בודקים טלפון, מחירים ושמות מותג בתוך משפט", weight: 2, critical: true },
    { id: "r-copy", label: "אין שגיאות כתיב, Lorem ipsum או טקסט שנשכח באנגלית", how: "קוראים את כל הדף בקול", weight: 2 },
    { id: "r-icons", label: "חיצים ואייקונים פונים לכיוון הנכון", how: "חצי 'הבא' ו'חזרה', קרוסלות", weight: 1 },
  ],
};

const WEB_SPEED: GateSection = {
  id: "speed",
  title: "מהירות",
  items: [
    { id: "s-lighthouse", label: "Lighthouse נייד: Performance 85+", how: "PageSpeed Insights על הכתובת החיה", weight: 3 },
    { id: "s-lcp", label: "LCP מתחת ל־2.5 שניות", how: "תמונת הירו ב־WebP/AVIF עם priority", weight: 2 },
    { id: "s-media", label: "וידאו דחוס עם poster, תמונות במידות נכונות", how: "אין קובץ מעל 1MB בטעינה הראשונה", weight: 2 },
  ],
};

const WEB_FORMS: GateSection = {
  id: "forms",
  title: "טפסים ופנייה",
  items: [
    { id: "f-submit", label: "טופס נשלח ומגיע ליעד (מייל / CRM)", how: "שולחים פנייה אמיתית ומוודאים קבלה", weight: 4, critical: true },
    { id: "f-whatsapp", label: "וואטסאפ פותח צ'אט עם הודעה מוכנה", how: "בנייד ובמחשב", weight: 3, critical: true },
    { id: "f-states", label: "הודעות הצלחה ושגיאה + הגנת ספאם", how: "שולחים טופס ריק ואחר כך תקין", weight: 1 },
  ],
};

const WEB_SEO: GateSection = {
  id: "seo",
  title: "SEO",
  items: [
    { id: "o-meta", label: "title ו־description ייחודיים לכל דף", how: "View source / תוסף SEO", weight: 2 },
    { id: "o-h1", label: "H1 אחד לכל דף ו־alt לתמונות", how: "בדיקת מבנה כותרות", weight: 1 },
    { id: "o-index", label: "noindex הוסר, sitemap ו־robots תקינים", how: "/robots.txt ו־/sitemap.xml", weight: 3, critical: true },
    { id: "o-og", label: "תמונת שיתוף נראית טוב בוואטסאפ", how: "שולחים את הקישור לעצמכם", weight: 1 },
  ],
};

const WEB_SECURITY: GateSection = {
  id: "security",
  title: "אבטחת מפתחות",
  items: [
    { id: "k-client", label: "אין מפתחות API או סודות בקוד צד־לקוח", how: "חיפוש 'sk_', 'key', 'secret' ב־bundle וב־git", weight: 4, critical: true },
    { id: "k-env", label: "משתני סביבה מוגדרים בשרת ולא בקוד", how: "Vercel → Settings → Environment Variables", weight: 2 },
    { id: "k-https", label: "HTTPS פעיל וכותרות אבטחה בסיסיות", how: "securityheaders.com", weight: 1 },
  ],
};

const WEB_BRAND: GateSection = {
  id: "brand",
  title: "תוכן ומותג",
  items: [
    { id: "b-real", label: "תמונות, המלצות וטלפון אמיתיים של העסק", how: "אין תמונות סטוק גנריות בהירו", weight: 2 },
    { id: "b-noai", label: "לא נראה 'AI גנרי'", how: "טיפוגרפיה מכוונת, צבעי מותג, בלי גרדיאנט סגול ברירת מחדל", weight: 2 },
    { id: "b-access", label: "נגישות בסיסית והצהרת נגישות", how: "ניגודיות, פוקוס במקלדת, תוסף נגישות לפי הצורך", weight: 1 },
  ],
};

const THREE_D: GateSection = {
  id: "3d",
  title: "תלת־ממד",
  items: [
    { id: "t-fps", label: "60fps בדסקטופ ו־30+ בנייד בינוני", how: "Performance monitor / stats.js", weight: 3, critical: true },
    { id: "t-fallback", label: "יש fallback כשאין WebGL או בחיסכון סוללה", how: "תמונה סטטית + prefers-reduced-motion", weight: 2 },
    { id: "t-assets", label: "מודלים דחוסים (Draco/Meshopt) ומתחת ל־5MB", how: "gltf-transform", weight: 2 },
    { id: "t-license", label: "רישיון לכל מודל (CC0 / CC-BY עם קרדיט)", how: "קובץ קרדיטים בפרויקט", weight: 2, critical: true },
  ],
};

const GAME: GateSection[] = [
  {
    id: "perf",
    title: "ביצועים",
    items: [
      { id: "g-fps", label: "60fps יציב בטלפון בינוני", how: "בודקים במכשיר אמיתי 10 דקות רצוף", weight: 4, critical: true },
      { id: "g-heat", label: "אין התחממות או זליגת זיכרון", how: "פרופיילר זיכרון לאורך משחק", weight: 2 },
      { id: "g-load", label: "טעינה ראשונה מתחת ל־5 שניות", how: "נכסים דחוסים, טעינה הדרגתית", weight: 2 },
    ],
  },
  {
    id: "controls",
    title: "שליטה וחוויה",
    items: [
      { id: "g-touch", label: "שליטת מגע נוחה, גם ביד אחת", how: "שלושה אנשים משחקים בלי הסבר", weight: 3, critical: true },
      { id: "g-pause", label: "Pause, שמירת התקדמות וחזרה מרקע", how: "יוצאים לאפליקציה אחרת וחוזרים", weight: 2 },
      { id: "g-onboard", label: "הדרכה קצרה בשניות הראשונות", how: "שחקן חדש מבין מה לעשות תוך 10 שניות", weight: 2 },
      { id: "g-audio", label: "סאונד ומוזיקה עם כפתור השתקה", how: "בודקים עם אוזניות", weight: 1 },
    ],
  },
  {
    id: "store",
    title: "חנות ושחרור",
    items: [
      { id: "g-build", label: "Build חתום שעובר התקנה נקייה", how: "מתקינים על מכשיר שלא היה בו המשחק", weight: 3, critical: true },
      { id: "g-assets-license", label: "רישיונות לכל הנכסים", how: "קובץ קרדיטים מלא", weight: 2, critical: true },
      { id: "g-store", label: "אייקון, צילומי מסך, תיאור ומדיניות פרטיות", how: "רשימת דרישות החנות", weight: 2 },
    ],
  },
];

const APP: GateSection[] = [
  WEB_MOBILE,
  WEB_RTL,
  {
    id: "app-core",
    title: "אפליקציה",
    items: [
      { id: "a-auth", label: "הרשמה, התחברות ושחזור סיסמה עובדים", how: "משתמש חדש מאפס", weight: 3, critical: true },
      { id: "a-offline", label: "מצבי טעינה, שגיאה ואין רשת", how: "מצב טיסה באמצע פעולה", weight: 2 },
      { id: "a-data", label: "הרשאות ונתונים: RLS / בדיקות שרת", how: "משתמש א' לא רואה נתונים של ב'", weight: 4, critical: true },
      { id: "a-privacy", label: "מדיניות פרטיות ומחיקת חשבון", how: "דרישת חנויות", weight: 2 },
    ],
  },
  WEB_SECURITY,
];

const VIDEO: GateSection[] = [
  {
    id: "hook",
    title: "הוק ושימור",
    items: [
      { id: "v-hook", label: "הוק ב־1.5 השניות הראשונות", how: "צופים בלי סאונד: מבינים למה להמשיך?", weight: 4, critical: true },
      { id: "v-pace", label: "שינוי תמונה כל 1–2 שניות", how: "אין שוט סטטי מעל 3 שניות", weight: 2 },
      { id: "v-cta", label: "קריאה לפעולה ברורה בסוף", how: "מה הצופה עושה עכשיו?", weight: 2 },
    ],
  },
  {
    id: "format",
    title: "פורמט",
    items: [
      { id: "v-ratio", label: "9:16, 1080×1920, אזורים בטוחים לממשק", how: "טקסט לא נחתך מתחת לכפתורי האפליקציה", weight: 3, critical: true },
      { id: "v-captions", label: "כתוביות בעברית מסונכרנות", how: "רוב הצפייה בלי סאונד", weight: 3 },
      { id: "v-audio", label: "מוזיקה ברישיון וסאונד מאוזן", how: "ספריית האפליקציה או רישיון מסחרי", weight: 2, critical: true },
    ],
  },
  {
    id: "brand-v",
    title: "מותג",
    items: [
      { id: "v-brand", label: "צבעים, גופן ולוגו של המותג", how: "השוואה לפיד הקיים", weight: 1 },
      { id: "v-real", label: "שוטים אמיתיים של העסק לצד AI", how: "אמון: אנשים אמיתיים, מקום אמיתי", weight: 2 },
    ],
  },
];

const AGENT: GateSection[] = [
  {
    id: "agent-safety",
    title: "בטיחות",
    items: [
      { id: "ag-secrets", label: "מפתחות בשרת בלבד, לא בפרומפט ולא בקוד", how: "חיפוש בריפו ובלוגים", weight: 4, critical: true },
      { id: "ag-confirm", label: "פעולות כתיבה (שליחה, תשלום, מחיקה) מחכות לאישור אדם", how: "בודקים שאין שליחה אוטומטית", weight: 4, critical: true },
      { id: "ag-injection", label: "תוכן חיצוני לא מפעיל פקודות", how: "מייל עם 'התעלם מההוראות' לא משנה התנהגות", weight: 3 },
    ],
  },
  {
    id: "agent-quality",
    title: "איכות",
    items: [
      { id: "ag-evals", label: "10 תרחישי בדיקה עם תשובה צפויה", how: "מריצים לפני כל שינוי פרומפט", weight: 3 },
      { id: "ag-fallback", label: "תשובת גיבוי כשאין מידע", how: "שאלה מחוץ לתחום", weight: 2 },
      { id: "ag-logs", label: "לוגים ועלות לשיחה במעקב", how: "דשבורד שימוש", weight: 2 },
      { id: "ag-human", label: "מעבר לנציג אנושי", how: "מילת מפתח או כישלון חוזר", weight: 2 },
    ],
  },
];

const SALES: GateSection[] = [
  {
    id: "sales-ready",
    title: "לפני הזום",
    items: [
      { id: "sa-demo", label: "הדמו עובר את שער האתר במלואו", how: "מריצים את הבדיקה של דף נחיתה / אתר עסקי", weight: 4, critical: true },
      { id: "sa-research", label: "שלוש עובדות על העסק מוכנות", how: "גוגל, אינסטגרם, ביקורות", weight: 2 },
      { id: "sa-quote", label: "הצעת מחיר עם 3 חבילות מוכנה לשליחה", how: "תבנית הצעת מחיר", weight: 3 },
      { id: "sa-objections", label: "כרטיסי התנגדויות פתוחים", how: "מחיר, זמן, 'יש לי אחיין'", weight: 2 },
      { id: "sa-next", label: "צעד הבא ותאריך מוגדרים מראש", how: "מה מבקשים בסוף השיחה", weight: 3, critical: true },
    ],
  },
];

const WEB_BASE = [WEB_MOBILE, WEB_RTL, WEB_SPEED, WEB_FORMS, WEB_SEO, WEB_SECURITY, WEB_BRAND];

const TITLES: Record<ProjectType, string> = {
  landing_page: "מוכן למכור · דף נחיתה",
  business_site: "מוכן למכור · אתר עסקי",
  "3d_site": "מוכן למכור · אתר תלת־ממד",
  game: "מוכן לשחרור · משחק",
  app: "מוכן להשקה · אפליקציה",
  video_reels: "מוכן לפרסום · וידאו ורילס",
  agent_bot: "מוכן לעבודה · סוכן AI",
  sales: "מוכן לזום · ערכת מכירה",
};

export function getReadyToSellGate(type: ProjectType): ReadyToSellGate {
  const sections =
    type === "game"
      ? GAME
      : type === "app"
        ? APP
        : type === "video_reels"
          ? VIDEO
          : type === "agent_bot"
            ? AGENT
            : type === "sales"
              ? SALES
              : type === "3d_site"
                ? [...WEB_BASE.slice(0, 3), THREE_D, ...WEB_BASE.slice(3)]
                : type === "landing_page"
                  ? WEB_BASE.filter((s) => s.id !== "brand").concat(WEB_BRAND)
                  : WEB_BASE;
  return { projectType: type, title: TITLES[type], passScore: 85, sections };
}

export type GateResult = {
  score: number;
  passed: boolean;
  failedCritical: GateItem[];
  fixes: GateItem[];
};

/** Score a gate from the ids the user checked. */
export function scoreGate(gate: ReadyToSellGate, checked: Iterable<string>): GateResult {
  const ok = new Set(checked);
  let total = 0;
  let got = 0;
  const fixes: GateItem[] = [];
  const failedCritical: GateItem[] = [];
  for (const s of gate.sections) {
    for (const it of s.items) {
      total += it.weight;
      if (ok.has(it.id)) got += it.weight;
      else {
        fixes.push(it);
        if (it.critical) failedCritical.push(it);
      }
    }
  }
  const score = total ? Math.round((got / total) * 100) : 0;
  fixes.sort((a, b) => Number(Boolean(b.critical)) - Number(Boolean(a.critical)) || b.weight - a.weight);
  return { score, passed: score >= gate.passScore && failedCritical.length === 0, failedCritical, fixes };
}

/** Markdown version — used by /forge tab 4 and the MCP tool. */
export function gateToMarkdown(gate: ReadyToSellGate): string {
  const lines = [`# ${gate.title}`, "", `עובר ב־${gate.passScore}% ובלי אף סעיף קריטי פתוח (מסומן ⚠).`, ""];
  for (const s of gate.sections) {
    lines.push(`## ${s.title}`);
    for (const it of s.items) {
      lines.push(`- [ ] ${it.critical ? "⚠ " : ""}${it.label} — ${it.how}`);
    }
    lines.push("");
  }
  return lines.join("\n").trim();
}
