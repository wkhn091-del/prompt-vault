/** Client-safe catalog for the planner wizard (no server imports). */
import type { ProjectType } from "./types";

export const PLANNER_TOOLS = ["claude_code", "cursor", "chatgpt", "ai_studio", "antigravity"] as const;
export type PlannerTool = (typeof PLANNER_TOOLS)[number];

export const PLANNER_TOOL_INFO: Record<PlannerTool, { label: string; hint: string }> = {
  claude_code: { label: "Claude Code", hint: "קובץ CLAUDE.md, סקיל לפרויקט ופרומפטים לפי הסדר" },
  cursor: { label: "Cursor", hint: "חוקים ב־.cursor/rules ופרומפטים ל־Agent" },
  chatgpt: { label: "ChatGPT", hint: "הוראות לפרויקט ב־ChatGPT ופרומפטים לפי הסדר" },
  ai_studio: { label: "Google AI Studio", hint: "System instructions ופרומפטים ל־Build" },
  antigravity: { label: "Antigravity", hint: "קובץ AGENTS.md ופרומפטים לסוכן" },
};

export type PlannerFeature = { id: string; label: string; spec: string };

export type PlannerProduct = {
  id: string;
  label: string;
  hint: string;
  type: ProjectType;
  /** Default screens / sections / scenes the plan builds, in order. */
  screens: { title: string; spec: string }[];
  features: PlannerFeature[];
  /** Features ticked by default. */
  defaults: string[];
};

const F = {
  whatsapp: { id: "whatsapp", label: "כפתור וואטסאפ", spec: "כפתור וואטסאפ צף וקבוע, שפותח צ'אט עם הודעה מוכנה שמזכירה את העמוד שממנו הגיעו." },
  leadForm: { id: "lead_form", label: "טופס לידים", spec: "טופס קצר (שם, טלפון, מה מעניין) עם ולידציה, הודעת הצלחה ברורה, ושליחה לשרת (Route Handler) שמעבירה למייל או ל־CRM. אין מפתחות בצד לקוח." },
  reviews: { id: "reviews", label: "המלצות לקוחות", spec: "אזור המלצות אמיתיות (שם, תמונה, משפט) עם מקום ברור למילוי. אסור להמציא המלצות." },
  gallery: { id: "gallery", label: "גלריית עבודות", spec: "גלריה רספונסיבית עם תמונות מותאמות (next/image), lightbox נגיש, וטעינה עצלה." },
  faq: { id: "faq", label: "שאלות נפוצות", spec: "אקורדיון שאלות נפוצות נגיש, עם schema של FAQ ל־SEO." },
  seo: { id: "seo", label: "SEO מקומי מלא", spec: "metadata לכל דף, sitemap.xml, robots.txt, schema של LocalBusiness, כותרות H1 ייחודיות וכתובות ידידותיות." },
  blog: { id: "blog", label: "בלוג / מאמרים", spec: "בלוג עם עמוד רשימה ועמוד מאמר, ניהול תוכן בקבצים או CMS, ותגיות." },
  accessibility: { id: "a11y", label: "נגישות מלאה", spec: "עמידה ב־WCAG 2.1 AA: ניגודיות, ניווט מקלדת, alt לתמונות, הצהרת נגישות." },
  analytics: { id: "analytics", label: "מדידה", spec: "אנליטיקס שמכבד פרטיות, ומדידת אירועים: לחיצה על וואטסאפ, שליחת טופס, קביעת תור." },
  multilang: { id: "multilang", label: "שתי שפות", spec: "עברית (RTL) ואנגלית (LTR) עם מתג שפה, כתובות לכל שפה ו־hreflang." },
  calendar: { id: "calendar", label: "יומן תורים", spec: "תצוגת יומן של זמנים פנויים לפי שירות, משך ועובד, עם חסימת זמנים תפוסים בשרת (לא רק בדפדפן)." },
  reminders: { id: "reminders", label: "תזכורות", spec: "תזכורת אוטומטית יום לפני ושעתיים לפני (מייל או הודעה), עם קישור לביטול או שינוי." },
  deposit: { id: "deposit", label: "מקדמה בתשלום", spec: "תשלום מקדמה דרך ספק סליקה (Stripe / ספק ישראלי) ב־Checkout מאובטח, עם Webhook שמאשר את התור רק אחרי תשלום." },
  clientArea: { id: "client_area", label: "אזור לקוח", spec: "הרשמה והתחברות, רשימת התורים או ההזמנות של הלקוח, וביטול לפי מדיניות." },
  adminPanel: { id: "admin", label: "פאנל ניהול", spec: "פאנל ניהול מוגן: שירותים, מחירים, שעות פעילות, חופשות, לקוחות וייצוא. הרשאות בשרת." },
  catalog: { id: "catalog", label: "קטלוג מוצרים", spec: "קטלוג עם קטגוריות, סינון, חיפוש ועמוד מוצר עם גלריה, וריאציות ומלאי." },
  cart: { id: "cart", label: "עגלה ותשלום", spec: "עגלה, Checkout מאובטח דרך ספק סליקה, Webhook לאישור הזמנה, ומייל אישור." },
  coupons: { id: "coupons", label: "קופונים", spec: "קודי הנחה עם תוקף ומגבלת שימושים, שנבדקים בשרת." },
  shipping: { id: "shipping", label: "משלוחים", spec: "אפשרויות משלוח ואיסוף עצמי, מחיר לפי אזור, ומעקב סטטוס הזמנה." },
  auth: { id: "auth", label: "הרשמה והתחברות", spec: "הרשמה, התחברות, שחזור סיסמה וקוד חד־פעמי, עם RLS לכל טבלה." },
  notifications: { id: "notifications", label: "התראות", spec: "התראות בתוך האפליקציה ובמייל, עם הגדרות למשתמש." },
  pwa: { id: "pwa", label: "התקנה כאפליקציה (PWA)", spec: "Manifest, אייקונים, עבודה בסיסית אופליין והתקנה למסך הבית." },
  payments: { id: "payments", label: "מנוי או תשלום", spec: "מנויים או תשלום חד־פעמי דרך ספק סליקה, עם Webhook ועמוד ניהול מנוי." },
  dashboard: { id: "dashboard", label: "דשבורד נתונים", spec: "דשבורד עם מדדים אמיתיים מהמסד, גרפים נגישים ומצבי טעינה." },
  leaderboard: { id: "leaderboard", label: "טבלת שיאים", spec: "טבלת שיאים מקוונת עם הגנה מפני רמאות בסיסית בשרת." },
  shop: { id: "shop", label: "חנות בתוך המשחק", spec: "חנות פריטים עם מטבע משחק, שמירה מקומית ומאזן הוגן." },
  levels: { id: "levels", label: "שלבים והתקדמות", spec: "מבנה שלבים עם קושי עולה, שמירת התקדמות ופתיחת שלבים." },
  sound: { id: "sound", label: "סאונד ומוזיקה", spec: "אפקטים ומוזיקה ברישיון, מתג השתקה ושמירת העדפה." },
  tools: { id: "tools", label: "כלים לסוכן", spec: "כלים מוגדרים עם סכמות קלט, הרשאות מינימליות, ואישור אדם לכל פעולת כתיבה." },
  memory: { id: "memory", label: "זיכרון", spec: "זיכרון שיחה ומשתמש עם אפשרות מחיקה, בלי שמירת מידע רגיש." },
  handoff: { id: "handoff", label: "העברה לנציג", spec: "העברה לנציג אנושי כשאין תשובה בטוחה, עם סיכום השיחה." },
  evals: { id: "evals", label: "בדיקות איכות", spec: "10 תרחישי בדיקה אוטומטיים לפני כל שינוי פרומפט, עם לוג עלות לשיחה." },
  captions: { id: "captions", label: "כתוביות בעברית", spec: "כתוביות עבריות מסונכרנות, בתוך האזור הבטוח של האפליקציה." },
  beforeAfter: { id: "before_after", label: "לפני / אחרי", spec: "מבנה לפני/אחרי עם מעבר חד באמצע ורגע 'וואו'." },
  voice: { id: "voice", label: "קריינות", spec: "קריינות בעברית בקצב מהיר וברור, מסונכרנת לחיתוכים." },
  scroll3d: { id: "scroll3d", label: "אנימציית גלילה", spec: "סצנה תלת־ממדית שזזה עם הגלילה (ScrollTrigger), עם fallback סטטי." },
  model: { id: "model", label: "מודל מוצר תלת־ממד", spec: "מודל GLB דחוס (Draco/Meshopt) עם תאורה מוקפדת וסיבוב בגרירה." },
} satisfies Record<string, PlannerFeature>;

export const PLANNER_PRODUCTS: PlannerProduct[] = [
  {
    id: "landing",
    label: "דף נחיתה",
    hint: "עמוד אחד שמביא פניות",
    type: "landing_page",
    screens: [
      { title: "Hero", spec: "כותרת בשפת הלקוח, משפט משנה, CTA ראשי לוואטסאפ ותמונה אמיתית אחת חזקה." },
      { title: "הבעיה והפתרון", spec: "3 כאבים של הקהל ואיך העסק פותר אותם, בלי סיסמאות." },
      { title: "שירותים", spec: "כרטיסי שירות עם תועלת אחת ברורה לכל אחד." },
      { title: "הוכחה חברתית", spec: "המלצות, מספרים ולוגואים, מעל הקפל השני." },
      { title: "קריאה לפעולה וסיום", spec: "טופס קצר + וואטסאפ, ופוטר עם פרטי קשר וכתובת." },
    ],
    features: [F.whatsapp, F.leadForm, F.reviews, F.gallery, F.faq, F.seo, F.accessibility, F.analytics],
    defaults: ["whatsapp", "lead_form", "reviews", "seo"],
  },
  {
    id: "business",
    label: "אתר עסקי",
    hint: "כמה עמודים, SEO וניהול תוכן",
    type: "business_site",
    screens: [
      { title: "דף הבית", spec: "Hero, שירותים, הוכחה חברתית ו־CTA." },
      { title: "עמוד לכל שירות", spec: "עמוד עם כוונת חיפוש משלו, H1 ייחודי, שאלות ו־CTA." },
      { title: "אודות", spec: "סיפור העסק, הצוות ותמונות אמיתיות." },
      { title: "צור קשר", spec: "טופס, מפה, שעות פעילות ווואטסאפ." },
    ],
    features: [F.whatsapp, F.leadForm, F.seo, F.blog, F.gallery, F.faq, F.reviews, F.multilang, F.accessibility, F.analytics],
    defaults: ["whatsapp", "lead_form", "seo", "faq"],
  },
  {
    id: "booking",
    label: "מערכת תורים",
    hint: "קביעת תורים, תזכורות וניהול",
    type: "app",
    screens: [
      { title: "דף פתיחה", spec: "מי העסק, השירותים ו־CTA גדול לקביעת תור." },
      { title: "בחירת שירות ועובד", spec: "רשימת שירותים עם משך ומחיר, ובחירת עובד אם יש." },
      { title: "בחירת זמן", spec: "יומן זמנים פנויים, נוח לאגודל, עם אזור זמן נכון." },
      { title: "פרטים ואישור", spec: "שם, טלפון, הערה, אישור ומסך תודה עם הוספה ליומן." },
      { title: "ניהול לבעל העסק", spec: "יומן יומי ושבועי, חסימת זמנים, לקוחות ושירותים." },
    ],
    features: [F.calendar, F.reminders, F.deposit, F.clientArea, F.adminPanel, F.whatsapp, F.pwa, F.analytics],
    defaults: ["calendar", "reminders", "admin", "whatsapp"],
  },
  {
    id: "shop",
    label: "חנות אונליין",
    hint: "מוצרים, עגלה ותשלום",
    type: "business_site",
    screens: [
      { title: "דף הבית", spec: "קולקציה מובילה, קטגוריות והטבה." },
      { title: "קטגוריה", spec: "רשת מוצרים עם סינון ומיון." },
      { title: "עמוד מוצר", spec: "גלריה, וריאציות, מחיר, מלאי, הוספה לעגלה ושאלות." },
      { title: "עגלה ו־Checkout", spec: "סיכום, משלוח, קופון ותשלום מאובטח." },
    ],
    features: [F.catalog, F.cart, F.coupons, F.shipping, F.clientArea, F.adminPanel, F.whatsapp, F.seo, F.analytics],
    defaults: ["catalog", "cart", "shipping", "seo"],
  },
  {
    id: "app",
    label: "אפליקציה / SaaS",
    hint: "משתמשים, נתונים ודשבורד",
    type: "app",
    screens: [
      { title: "דף נחיתה", spec: "מה האפליקציה עושה, למי, והרשמה." },
      { title: "הרשמה וזרימה ראשונה", spec: "מהרשמה לערך ראשון בפחות מדקה." },
      { title: "המסך הראשי", spec: "הפעולה המרכזית של המוצר, עם מצב ריק, טעינה ושגיאה." },
      { title: "הגדרות וחשבון", spec: "פרופיל, התראות, מנוי ומחיקת חשבון." },
    ],
    features: [F.auth, F.dashboard, F.notifications, F.payments, F.adminPanel, F.pwa, F.analytics, F.multilang],
    defaults: ["auth", "dashboard", "notifications"],
  },
  {
    id: "site3d",
    label: "אתר תלת־ממד",
    hint: "חוויה עם עומק ותנועה",
    type: "3d_site",
    screens: [
      { title: "פתיחה תלת־ממדית", spec: "סצנה אחת חזקה שמציגה את המוצר או המותג, עם טקסט קריא תמיד." },
      { title: "סיפור בגלילה", spec: "3–4 שלבים שמתגלים בגלילה, כל אחד עם מסר אחד." },
      { title: "פרטים ו־CTA", spec: "מפרט, מחיר או הזמנה, ו־CTA זמין תמיד." },
    ],
    features: [F.scroll3d, F.model, F.whatsapp, F.leadForm, F.seo, F.analytics],
    defaults: ["scroll3d", "model", "whatsapp"],
  },
  {
    id: "game",
    label: "משחק",
    hint: "ווב או מובייל, בשלבים קטנים",
    type: "game",
    screens: [
      { title: "לולאת משחק", spec: "המכניקה המרכזית עובדת ב־60fps עם שליטת מגע." },
      { title: "מסך פתיחה והדרכה", spec: "התחלה תוך 10 שניות והדרכה בתוך המשחק." },
      { title: "שלב ראשון מלא", spec: "שלב שלם עם ניצחון והפסד." },
      { title: "תפריטים ושמירה", spec: "Pause, הגדרות, שמירה והמשך." },
    ],
    features: [F.levels, F.leaderboard, F.shop, F.sound, F.pwa, F.analytics],
    defaults: ["levels", "sound"],
  },
  {
    id: "agent",
    label: "סוכן AI / בוט",
    hint: "צ'אט שעונה ופועל בבטחה",
    type: "agent_bot",
    screens: [
      { title: "תפקיד וגבולות", spec: "מה הסוכן עושה, למי, ומה אסור לו." },
      { title: "כלים ונתונים", spec: "הכלים, מקורות הידע וההרשאות." },
      { title: "ממשק שיחה", spec: "חלון שיחה בעברית, הזרמת תשובות ומצבי שגיאה." },
    ],
    features: [F.tools, F.memory, F.handoff, F.evals, F.whatsapp, F.analytics],
    defaults: ["tools", "handoff", "evals"],
  },
  {
    id: "reels",
    label: "רילס / וידאו",
    hint: "סרטון 9:16 שמביא פניות",
    type: "video_reels",
    screens: [
      { title: "הוק", spec: "1.5 השניות הראשונות: תמונה או משפט שעוצרים גלילה." },
      { title: "גוף", spec: "3–5 שוטים קצרים, שינוי כל 1–2 שניות." },
      { title: "סיום ו־CTA", spec: "תוצאה ברורה וקריאה לפעולה אחת." },
    ],
    features: [F.captions, F.beforeAfter, F.voice],
    defaults: ["captions", "before_after"],
  },
];

export const PLANNER_STYLES: { id: string; label: string; swatch: [string, string, string] }[] = [
  { id: "יוקרתי", label: "יוקרתי", swatch: ["#0f0c09", "#c9a46a", "#f3e6cf"] },
  { id: "מינימליסטי", label: "מינימליסטי", swatch: ["#f6f5f2", "#111111", "#9a9a95"] },
  { id: "חם ומשפחתי", label: "חם ומשפחתי", swatch: ["#f4e9dc", "#c4673f", "#6b7b4a"] },
  { id: "נועז", label: "נועז", swatch: ["#0a0a0a", "#ff4d1f", "#ffffff"] },
  { id: "טכנולוגי", label: "טכנולוגי", swatch: ["#07090c", "#3ddc97", "#a7b0bd"] },
  { id: "אמנותי", label: "אמנותי", swatch: ["#efe7da", "#1f3a5f", "#d9563b"] },
  { id: "ריאליסטי", label: "ריאליסטי", swatch: ["#d9d4cc", "#3c3a36", "#8a7d6b"] },
  { id: "קולנועי", label: "קולנועי", swatch: ["#050505", "#e0b25b", "#5a6b7a"] },
];

export type PlannerInput = {
  productId: string;
  business: { name?: string; field?: string; city?: string; audience?: string; goal?: string; description: string };
  styles: string[];
  colors?: string;
  reference?: string;
  features: string[];
  tool: PlannerTool;
};

export type PlannerPrompt = { n: number; title: string; goal: string; text: string; locked?: boolean };
export type PlannerFile = { filename: string; note: string; content: string };

export type PlannerPackage = {
  meta: {
    product: string;
    productLabel: string;
    tool: PlannerTool;
    toolLabel: string;
    preview: boolean;
    generatedAt: string;
  };
  plan: string;
  prompts: PlannerPrompt[];
  files: PlannerFile[];
  howTo: string[];
  assets: { id: string; title: string; category: string; locked: boolean }[];
};

export function productById(id: string): PlannerProduct | undefined {
  return PLANNER_PRODUCTS.find((p) => p.id === id);
}
