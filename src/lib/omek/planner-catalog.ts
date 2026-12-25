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
  shopAnalytics: { id: "analytics", label: "מדידה", spec: "אנליטיקס שמכבד פרטיות, ומדידת אירועי מסחר: צפייה במוצר, הוספה לסל, התחלת Checkout ורכישה." },
  appAnalytics: { id: "analytics", label: "מדידת מוצר", spec: "אירועי מוצר: הרשמה, ערך ראשון, פעולת הליבה ושימור (D1/D7), באנליטיקס שמכבד פרטיות." },
  leaderboard: { id: "leaderboard", label: "ניקוד וטבלת שיאים", spec: "ניקוד ברור בכל ריצה, שיא אישי וטבלת שיאים מקוונת עם הגנה מפני רמאות בסיסית בשרת." },
  shop: { id: "shop", label: "חנות בתוך המשחק", spec: "חנות פריטים ושדרוגים עם מטבע משחק, שמירה מקומית ומאזן הוגן." },
  levels: { id: "levels", label: "שלבים וקושי עולה", spec: "מבנה שלבים עם קושי עולה הדרגתי ופתיחת שלבים חדשים." },
  sound: { id: "sound", label: "סאונד ואפקטים", spec: "אפקטים לכל פעולה ומוזיקה ברישיון, מתג השתקה ושמירת העדפה." },
  touch: { id: "touch", label: "שליטת מובייל / טאץ׳", spec: "שליטה ביד אחת במגע (החלקה או ג'ויסטיק וירטואלי), מקלדת ושלט בדסקטופ, והגדרת רגישות." },
  saveProgress: { id: "save", label: "שמירת התקדמות", spec: "שמירה אוטומטית של התקדמות, מטבעות ופריטים, והמשך מאיפה שעצרו (מקומית, ואופציונלית בענן)." },
  multiplayer: { id: "multiplayer", label: "מולטיפלייר", spec: "משחק מול חברים בזמן אמת (WebSocket / Realtime) עם חדרים וקוד הזמנה, ובדיקת תוצאות בשרת." },
  achievements: { id: "achievements", label: "הישגים ואתגר יומי", spec: "הישגים לפתיחה ואתגר יומי שמחזיר שחקנים, עם תגמול במטבעות." },
  gameAnalytics: { id: "analytics", label: "מדידת שחקנים", spec: "מדידת שימור (D1/D7), אורך סשן, ואיפה שחקנים נתקעים או נוטשים, בלי מידע אישי." },
  tools: { id: "tools", label: "כלים לסוכן", spec: "כלים מוגדרים עם סכמות קלט, הרשאות מינימליות, ואישור אדם לכל פעולת כתיבה." },
  channels: { id: "channels", label: "ערוצים", spec: "חיבור לערוצים שנבחרו (WhatsApp Business API, Slack, ווידג'ט באתר או מייל), עם אימות Webhook ומפתחות בשרת בלבד." },
  knowledge: { id: "knowledge", label: "מאגר ידע", spec: "מקורות ידע (מסמכים, אתר, שאלות נפוצות) עם חיפוש סמנטי (RAG), ציטוט המקור, ותשובת 'אין לי מידע' כשאין." },
  triggers: { id: "triggers", label: "הרצה מתוזמנת וטריגרים", spec: "הרצה לפי זמן (Cron) או אירוע (Webhook, מייל נכנס, שורה חדשה), עם מניעת הרצה כפולה ולוג לכל ריצה." },
  agentAnalytics: { id: "analytics", label: "לוגים ועלויות", spec: "לוג לכל שיחה ופעולה, עלות לשיחה, שיעור פתרון ושיעור העברה לנציג." },
  music: { id: "music", label: "מוזיקה ברישיון", spec: "מוזיקה ברישיון שמובילה את הקצב, עם נקודות חיתוך על הביט." },
  hooks: { id: "hook_variants", label: "3 גרסאות הוק", spec: "שלוש פתיחות שונות לאותו סרטון, לבדיקת A/B של מה שעוצר גלילה." },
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
    features: [F.catalog, F.cart, F.coupons, F.shipping, F.clientArea, F.adminPanel, F.whatsapp, F.seo, F.shopAnalytics],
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
    features: [F.auth, F.dashboard, F.notifications, F.payments, F.adminPanel, F.pwa, F.appAnalytics, F.multilang],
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
    features: [F.touch, F.levels, F.leaderboard, F.sound, F.saveProgress, F.shop, F.achievements, F.multiplayer, F.pwa, F.gameAnalytics],
    defaults: ["touch", "levels", "leaderboard", "sound", "save"],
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
    features: [F.tools, F.channels, F.knowledge, F.triggers, F.memory, F.handoff, F.evals, F.agentAnalytics],
    defaults: ["tools", "channels", "handoff", "evals"],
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
    features: [F.captions, F.beforeAfter, F.voice, F.music, F.hooks],
    defaults: ["captions", "before_after"],
  },
];

/** Every style chip. Ids are the keys of DESIGN_DIRECTIONS (forge.ts); each brief picks its own subset. */
export const PLANNER_STYLES: { id: string; label: string; swatch: [string, string, string] }[] = [
  { id: "יוקרתי", label: "יוקרתי", swatch: ["#0f0c09", "#c9a46a", "#f3e6cf"] },
  { id: "מינימליסטי", label: "מינימליסטי", swatch: ["#f6f5f2", "#111111", "#9a9a95"] },
  { id: "חם ומשפחתי", label: "חם ומשפחתי", swatch: ["#f4e9dc", "#c4673f", "#6b7b4a"] },
  { id: "נועז", label: "נועז", swatch: ["#0a0a0a", "#ff4d1f", "#ffffff"] },
  { id: "טכנולוגי", label: "טכנולוגי", swatch: ["#07090c", "#3ddc97", "#a7b0bd"] },
  { id: "אמנותי", label: "אמנותי", swatch: ["#efe7da", "#1f3a5f", "#d9563b"] },
  { id: "ריאליסטי", label: "ריאליסטי", swatch: ["#d9d4cc", "#3c3a36", "#8a7d6b"] },
  { id: "קולנועי", label: "קולנועי", swatch: ["#050505", "#e0b25b", "#5a6b7a"] },
  { id: "רך וידידותי", label: "רך וידידותי", swatch: ["#f7f4ff", "#6c5ce7", "#ffd6a5"] },
  { id: "אמין ומקצועי", label: "אמין ומקצועי", swatch: ["#0d1b2a", "#2f80ed", "#e9eef5"] },
  { id: "ניאון / סייברפאנק", label: "ניאון / סייברפאנק", swatch: ["#07021a", "#ff2bd6", "#00f0ff"] },
  { id: "פיקסל־ארט", label: "פיקסל־ארט", swatch: ["#1b1b2f", "#f9c80e", "#43bccd"] },
  { id: "3D ריאליסטי", label: "3D ריאליסטי", swatch: ["#1a1d21", "#c8642c", "#8fa3b0"] },
  { id: "מינימליסטי נקי", label: "מינימליסטי נקי", swatch: ["#f2f2ee", "#ff5a36", "#1c1c1c"] },
  { id: "קרטון / ארקייד", label: "קרטון / ארקייד", swatch: ["#ffd23f", "#ee4266", "#3bceac"] },
  { id: "פנטזיה", label: "פנטזיה", swatch: ["#1d1135", "#b388eb", "#f7d488"] },
  { id: "מקצועי ותמציתי", label: "מקצועי ותמציתי", swatch: ["#0f1115", "#5b8def", "#d6dbe4"] },
  { id: "חם ואישי", label: "חם ואישי", swatch: ["#fbf1e6", "#d9774b", "#5c4033"] },
  { id: "שנון והומוריסטי", label: "שנון והומוריסטי", swatch: ["#fff6d6", "#ff7a00", "#2d2d2d"] },
  { id: "רשמי ומדויק", label: "רשמי ומדויק", swatch: ["#f4f4f2", "#1f2d3d", "#8c8c8c"] },
  { id: "UGC אותנטי", label: "UGC אותנטי", swatch: ["#efe9e1", "#e85d3a", "#3a3a3a"] },
  { id: "אנימציה / מושן", label: "אנימציה / מושן", swatch: ["#111827", "#facc15", "#38bdf8"] },
];

export type BriefKey = "name" | "field" | "city" | "audience" | "goal";
/** Projects of the same kind share their brief fields, so switching between them keeps what was typed. */
export type BriefKind = "business" | "site3d" | "app" | "game" | "agent" | "video";

export type PlannerBrief = {
  kind: BriefKind;
  /** Step 02 in the stepper and on its card. */
  step: string;
  sub: string;
  description: { label: string; placeholder: string };
  /** The five stored slots, relabeled per kind. The labels also go into the package. */
  fields: { key: BriefKey; label: string; placeholder: string; wide?: boolean }[];
  style: { step: string; title: string; sub: string; heading: string; options: string[] };
  colors: { label: string; placeholder: string };
  reference: { label: string; placeholder: string; ltr: boolean };
};

const WEB_STYLES = ["יוקרתי", "מינימליסטי", "חם ומשפחתי", "נועז", "טכנולוגי", "אמנותי"];
const WEB_STYLE = {
  step: "סגנון",
  title: "סגנון עיצובי",
  sub: "בוחרים עד שניים. כל סגנון הופך להחלטות מדויקות של צבע, גופן ותנועה.",
  heading: "כיוון עיצובי",
  options: WEB_STYLES,
};
const WEB_EXTRAS = {
  colors: { label: "צבעים שהלקוח ביקש (לא חובה)", placeholder: "שחור וזהב, או קודי HEX" },
  reference: { label: "אתר שהלקוח אוהב (לא חובה)", placeholder: "example.com", ltr: true },
};

function businessBrief(o: {
  description: string;
  name: [string, string];
  field: [string, string];
  city: [string, string];
  audience: [string, string];
  goal: [string, string];
}): PlannerBrief {
  return {
    kind: "business",
    step: "על העסק",
    sub: "פרטים אמיתיים יוצרים חבילה מדויקת. מה שלא ידוע נשאר [בסוגריים] למילוי.",
    description: { label: "מה רוצים לבנות, במשפט או שניים *", placeholder: o.description },
    fields: [
      { key: "name", label: o.name[0], placeholder: o.name[1] },
      { key: "field", label: o.field[0], placeholder: o.field[1] },
      { key: "city", label: o.city[0], placeholder: o.city[1] },
      { key: "audience", label: o.audience[0], placeholder: o.audience[1] },
      { key: "goal", label: o.goal[0], placeholder: o.goal[1], wide: true },
    ],
    style: WEB_STYLE,
    ...WEB_EXTRAS,
  };
}

const BRIEFS: Record<string, PlannerBrief> = {
  landing: businessBrief({
    description: "לדוגמה: דף נחיתה לקליניקה לטיפולי פנים בטבריה, שמביא פניות בוואטסאפ",
    name: ["שם העסק", "סטודיו לוטוס"],
    field: ["תחום", "קליניקה, מספרה, עורך דין…"],
    city: ["עיר / אזור", "טבריה"],
    audience: ["קהל יעד", "נשים 25–50 באזור"],
    goal: ["הפעולה האחת שהגולש צריך לעשות", "להשאיר פרטים, לשלוח וואטסאפ…"],
  }),
  business: businessBrief({
    description: "לדוגמה: אתר למשרד עורכי דין בחיפה, עם עמוד לכל תחום וטופס פנייה",
    name: ["שם העסק", "כהן ושות׳ עורכי דין"],
    field: ["תחום", "משרד עורכי דין, קליניקה, מספרה…"],
    city: ["עיר / אזור", "חיפה והקריות"],
    audience: ["קהל יעד", "בעלי עסקים קטנים באזור"],
    goal: ["הפעולה האחת שהגולש צריך לעשות", "לקבוע פגישה, להשאיר פרטים, להתקשר…"],
  }),
  booking: businessBrief({
    description: "לדוגמה: מערכת תורים למספרה בטבריה, עם תזכורות ותשלום מקדמה",
    name: ["שם העסק", "סטודיו לוטוס"],
    field: ["סוג העסק והשירותים", "מספרה: תספורת, צבע, החלקה"],
    city: ["עיר / אזור", "טבריה"],
    audience: ["מי קובע תורים", "לקוחות קבועים, נשים 20–45"],
    goal: ["מה הלקוח צריך להשלים", "לקבוע תור ולשלם מקדמה…"],
  }),
  shop: businessBrief({
    description: "לדוגמה: חנות אונליין לקרמיקה בעבודת יד, עם משלוחים לכל הארץ",
    name: ["שם החנות", "חומר וכד"],
    field: ["מה מוכרים", "קרמיקה בעבודת יד, ספלים וצלחות"],
    city: ["אזורי משלוח", "כל הארץ, איסוף עצמי מחיפה"],
    audience: ["קהל קונים", "נשים 25–45 שאוהבות עיצוב לבית"],
    goal: ["הפעולה האחת שהקונה צריך לעשות", "להוסיף לסל ולקנות…"],
  }),
  site3d: {
    kind: "site3d",
    step: "על המותג והחוויה",
    sub: "מה מציגים ולמי. התלת־ממד צריך לשרת מסר אחד ברור.",
    description: { label: "מה רוצים לבנות, במשפט או שניים *", placeholder: "לדוגמה: אתר תלת־ממד לשעון יוקרה, שמסתובב ונפתח בגלילה" },
    fields: [
      { key: "name", label: "שם המותג או המוצר", placeholder: "אורה שעונים" },
      { key: "field", label: "מה מציגים בתלת־ממד", placeholder: "השעון עצמו, מבפנים ומבחוץ" },
      { key: "city", label: "התחושה שהחוויה צריכה לתת", placeholder: "יוקרה שקטה, דיוק, מלאכת יד" },
      { key: "audience", label: "קהל יעד", placeholder: "גברים 30–55, אספני שעונים" },
      { key: "goal", label: "הפעולה האחת שהגולש צריך לעשות", placeholder: "להזמין, להשאיר פרטים, לקבוע הדגמה…", wide: true },
    ],
    style: { ...WEB_STYLE, options: ["קולנועי", "ריאליסטי", "יוקרתי", "טכנולוגי", "אמנותי", "נועז"] },
    ...WEB_EXTRAS,
  },
  app: {
    kind: "app",
    step: "על המוצר",
    sub: "מה המוצר פותר ולמי. מה שלא ידוע נשאר [בסוגריים] למילוי.",
    description: { label: "מה רוצים לבנות, במשפט או שניים *", placeholder: "לדוגמה: אפליקציה לניהול משימות לצוותים קטנים, עם תזכורות ודשבורד שבועי" },
    fields: [
      { key: "name", label: "שם המוצר", placeholder: "Taskly" },
      { key: "field", label: "הבעיה שהוא פותר", placeholder: "משימות הולכות לאיבוד בין וואטסאפ למייל" },
      { key: "city", label: "פלטפורמה", placeholder: "Web, מובייל (iOS / Android), או שניהם" },
      { key: "audience", label: "קהל משתמשים", placeholder: "צוותים של 3–20 אנשים בעסקים קטנים" },
      { key: "goal", label: "פעולת הליבה של המשתמש", placeholder: "להירשם, ליצור משימה ראשונה, לייצר דוח…", wide: true },
    ],
    style: {
      step: "סגנון",
      title: "סגנון ממשק",
      sub: "בוחרים עד שניים. כל סגנון הופך להחלטות מדויקות של צבע, גופן, צפיפות ותנועה בממשק.",
      heading: "כיוון עיצובי לממשק",
      options: ["מינימליסטי", "טכנולוגי", "רך וידידותי", "אמין ומקצועי", "נועז", "יוקרתי"],
    },
    colors: { label: "צבעי מותג (לא חובה)", placeholder: "כחול וטורקיז, או קודי HEX" },
    reference: { label: "מוצר שאוהבים (לא חובה)", placeholder: "linear.app", ltr: true },
  },
  game: {
    kind: "game",
    step: "על המשחק",
    sub: "ז׳אנר, פלטפורמה ומה השחקן עושה. משחק טוב מתחיל בלולאה אחת חזקה.",
    description: {
      label: "מה רוצים לבנות, במשפט או שניים *",
      placeholder: "לדוגמה: משחק מרוצי רחוב תלת־ממדי למובייל ולדפדפן, עם ניטרו, דריפטים ושדרוג רכבים",
    },
    fields: [
      { key: "name", label: "שם המשחק", placeholder: "ניטרו רחוב" },
      { key: "field", label: "ז׳אנר", placeholder: "מרוצים, ארקייד, פאזל, פעולה, פלטפורמה…" },
      { key: "city", label: "פלטפורמה", placeholder: "דפדפן, מובייל / APK, דסקטופ…" },
      { key: "audience", label: "שחקני יעד", placeholder: "שחקני קז׳ואל, גיימרים 13–30…" },
      { key: "goal", label: "לולאת המשחק המרכזית / מטרת השחקן", placeholder: "לעקוף יריבים, לאסוף מטבעות ולפתוח מכוניות חדשות…", wide: true },
    ],
    style: {
      step: "סגנון ארט",
      title: "סגנון ארט",
      sub: "בוחרים עד שניים. הסגנון קובע דמויות, עולם, צבעים, HUD ואפקטים.",
      heading: "סגנון ארט",
      options: ["ניאון / סייברפאנק", "פיקסל־ארט", "3D ריאליסטי", "מינימליסטי נקי", "קרטון / ארקייד", "פנטזיה"],
    },
    colors: { label: "צבעי המשחק (לא חובה)", placeholder: "סגול וטורקיז זוהר, או קודי HEX" },
    reference: { label: "משחק להשראה (לא חובה)", placeholder: "Asphalt 9, Subway Surfers…", ltr: false },
  },
  agent: {
    kind: "agent",
    step: "על הסוכן / האוטומציה",
    sub: "מה הסוכן עושה, איפה הוא רץ ומה הוא מפיק. גבולות ברורים הם חלק מהבריף.",
    description: {
      label: "מה רוצים לבנות, במשפט או שניים *",
      placeholder: "לדוגמה: סוכן שעונה ללידים מהאתר, מסכם כל פנייה ושולח לבעל העסק סיכום יומי",
    },
    fields: [
      { key: "name", label: "שם הסוכן", placeholder: "נועה, העוזרת של הקליניקה" },
      { key: "field", label: "מה הוא עושה ומתי הוא רץ", placeholder: "עונה לכל פנייה חדשה תוך דקה, ומסכם כל ערב" },
      { key: "city", label: "ערוצים", placeholder: "WhatsApp, Slack, ווידג'ט באתר, מייל…" },
      { key: "audience", label: "מקורות מידע וכלים", placeholder: "שאלות נפוצות, מחירון, יומן Google, CRM…" },
      { key: "goal", label: "התוצאה שהסוכן מפיק", placeholder: "פגישה ביומן, ליד מסוכם ב־CRM, דוח יומי…", wide: true },
    ],
    style: {
      step: "אישיות",
      title: "אישיות וטון",
      sub: "בוחרים עד שניים. האישיות קובעת איך הסוכן מדבר, כמה הוא מפרט ואיך הוא מסרב.",
      heading: "אישיות וטון",
      options: ["מקצועי ותמציתי", "חם ואישי", "שנון והומוריסטי", "רשמי ומדויק"],
    },
    colors: { label: "צבעי ממשק השיחה (לא חובה)", placeholder: "לפי צבעי המותג, או קודי HEX" },
    reference: { label: "סוכן או בוט לדוגמה (לא חובה)", placeholder: "הבוט של חברת הסלולר שלי…", ltr: false },
  },
  reels: {
    kind: "video",
    step: "על הסרטון",
    sub: "מה מקדמים ולמי. סרטון אחד, מסר אחד, פעולה אחת.",
    description: { label: "מה רוצים ליצור, במשפט או שניים *", placeholder: "לדוגמה: רילס של 25 שניות לפיצריה, לפני/אחרי של פיצה יוצאת מהטאבון" },
    fields: [
      { key: "name", label: "שם העסק או המותג", placeholder: "פיצריה ניקו" },
      { key: "field", label: "מה מקדמים", placeholder: "מבצע משפחתי, מוצר חדש, השקה…" },
      { key: "city", label: "פלטפורמה", placeholder: "אינסטגרם, טיקטוק, יוטיוב שורטס…" },
      { key: "audience", label: "קהל יעד", placeholder: "משפחות בחיפה והקריות" },
      { key: "goal", label: "מה הצופה עושה בסוף", placeholder: "להזמין, לשלוח הודעה, להיכנס לקישור…", wide: true },
    ],
    style: {
      step: "סגנון",
      title: "סגנון ויזואלי",
      sub: "בוחרים עד שניים. הסגנון קובע צילום, תאורה, קצב עריכה וכתוביות.",
      heading: "סגנון ויזואלי",
      options: ["קולנועי", "UGC אותנטי", "נועז", "אנימציה / מושן", "יוקרתי", "חם ומשפחתי"],
    },
    colors: { label: "צבעי מותג לכתוביות (לא חובה)", placeholder: "לבן וכתום, או קודי HEX" },
    reference: { label: "סרטון לדוגמה (לא חובה)", placeholder: "קישור לרילס שאוהבים", ltr: true },
  },
};

export function briefFor(productId: string): PlannerBrief {
  return BRIEFS[productId] ?? BRIEFS.landing;
}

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
