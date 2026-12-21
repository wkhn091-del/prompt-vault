# הוראות ל-Cursor: חיבור Omek OS ועבודה מעל branch feat/omek-os-v1

> העתק את כל הקובץ הזה ל-Cursor כמשימה. אין כאן אף מפתח או סוד, ואסור להוסיף כאלה לקוד או ל-git.

## חוקי ברזל (לפני הכול)
1. עובדים רק על ה-branch `feat/omek-os-v1`. לא נוגעים ב-`main`, לא עושים merge ולא מעלים ל-Production בלי אישור מפורש של רוזן.
2. לא מוחקים קבצים קיימים ולא משנים את 79 סקריפטי השיטה (`src/data/sites-bodies*`, `src/lib/sites-*`).
3. לא שוברים את ה-SSO בין Prompt Vault ל-SiteForge (`src/app/api/auth/academy-sso`, `siteforge/src/app/auth/handoff`) ולא את `/api/mcp`.
4. מפתחות רק במשתני סביבה (Vercel / `.env.local` מקומי). `.env*` לא נכנס ל-git. לא מדפיסים מפתחות ללוג.
5. אחרי כל שינוי: `npm run build` נקי בשני האתרים.

## איפה הדברים
| מה | נתיב |
|---|---|
| Migration של Omek OS | `supabase/migrations/20261220120000_omek_os.sql` |
| ספריית הצד-שרת | `src/lib/omek/*` |
| ממשקי API | `src/app/api/os/*` (me, library, asset, forge, studio, crm, redeem, tokens, preview, admin/*) |
| עמודים | `src/app/library`, `src/app/forge`, `src/app/planner`, `src/app/studio`, `src/app/upgrade`, `src/app/admin/vault` |
| המתכנן (בריף ללקוח) | `src/lib/omek/planner.ts`, `src/lib/omek/planner-catalog.ts`, `src/app/api/os/planner/route.ts`, `src/components/omek/PlannerApp.tsx` |
| רכיבים | `src/components/omek/*` |
| כלי MCP חדשים | `src/lib/omek/mcp-tools.ts` (נרשמים מתוך `src/app/api/mcp/route.ts`) |
| האדריכל (עוזר AI ב-/forge) | `src/lib/omek/ai/*`, `src/app/api/os/assistant/route.ts`, `src/app/api/os/assistant/key/route.ts`, `src/components/omek/ForgeAssistant.tsx`, `src/components/omek/KeyWizard.tsx` |
| Migration של האדריכל | `supabase/migrations/20261221090000_omek_ai_assistant.sql` |
| Migration של מפעל הסקילים | `supabase/migrations/20261221120000_omek_skill_factory.sql` |
| קוד מפעל הסקילים | `src/lib/omek/factory/*`, `src/app/api/os/admin/skills/route.ts`, `src/components/omek/AdminFactoryPanel.tsx` |
| סרטון → סקיל (שלב 4) | `src/lib/omek/factory/video-*.ts`, `src/app/api/os/admin/video-skill/route.ts`, `src/components/omek/VideoToSkillCard.tsx` |
| ערכת מותג (שלב 5) | `src/lib/omek/brand/*`, `src/app/api/os/brand/*`, `src/app/brand/page.tsx`, `src/components/omek/BrandApp.tsx` |
| Max (שלב 6) | `src/lib/omek/max/pipeline.ts`, `src/app/api/os/max/route.ts`, `src/app/max/page.tsx`, `src/components/omek/MaxApp.tsx` |
| סטנדרט 10 | `src/lib/omek/standard.ts`, `src/components/omek/TenMeter.tsx` |
| שכבת האנימציה של ה-OS | `src/components/omek/OsMotion.tsx`, סוף `src/app/globals.css` |
| אתר → סקיל (שלב 3) | `src/lib/omek/factory/site-*.ts`, `src/app/api/os/admin/site-skill/route.ts`, `src/components/omek/SiteToSkillCard.tsx` |
| SiteForge | `siteforge/src/app/omek-os`, `siteforge/src/app/api/tier`, `siteforge/src/lib/omek-tier.ts`, `siteforge/src/components/omek/OmekOsProduct.tsx` |
| תוכנית מלאה | `docs/OMEK_OS_PLAN.md` |

## שלב 0: הכנה מקומית
```bash
git fetch origin
git checkout feat/omek-os-v1
npm ci
cd siteforge && npm ci && cd ..
```
צור `.env.local` בשורש וב-`siteforge/` לפי `.env.example` שבכל תיקייה, עם הערכים מ-Vercel (Production) או מ-Supabase. לא לעשות להם commit.

## שלב 1: משתני סביבה ב-Vercel ל-Preview (הסיבה ל"Supabase is not configured")
בקישור התצוגה של ה-branch מופיעה ההודעה `Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY` והכספת ריקה. הסיבה: המשתנים מוגדרים ב-Vercel רק לסביבת Production, ולא לסביבת Preview.

בפרויקט Vercel של Prompt Vault: Settings → Environment Variables. לכל אחד מהמשתנים הבאים לסמן גם **Preview** (אותו ערך כמו ב-Production):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (חובה ל-Omek OS: מסלולים, קודים, טוקנים, ניהול)
- `NEXT_PUBLIC_APP_URL`
- `NEXT_PUBLIC_ACADEMY_URL`
- `ADMIN_EMAILS` ו-`NEXT_PUBLIC_ADMIN_EMAILS` (המייל של רוזן, כדי שיהיה Admin)
- `MCP_API_KEY`, `MCP_OAUTH_SECRET`, `ACADEMY_CORS_ORIGINS` (אם קיימים ב-Production)
- אופציונלי: `OMEK_GITHUB_TOKEN`: טוקן GitHub לקריאה בלבד (fine-grained, Contents: Read) כדי ש"אתר → סקיל" יוכל לקרוא גם ריפו פרטיים. בלעדיו עובדים ריפו ציבוריים, קישור חי וקבצי ZIP. לסמן Production וגם Preview, ולא לשים אותו בקוד.
- אופציונלי: `OMEK_CRM_TABLE` (שם טבלת הלידים לסטודיו, ברירת מחדל `leads`)
- **חדש, חובה לאדריכל:** `OMEK_KEY_ENCRYPTION_SECRET` (ראו שלב 2א). לסמן Production וגם Preview.
- **חדש, אופציונלי:** `GEMINI_API_KEY` (ראו שלב 2א).

אחרי השמירה: Deployments → הפריסה האחרונה של `feat/omek-os-v1` → Redeploy. משתנים חדשים לא נכנסים לפריסה קיימת.

## שלב 2: להריץ את ה-Migration ב-Supabase
בלי זה: הספרייה והמפעל עובדים מהאינדקס הסטטי, אבל קודי גישה, מסלולי תלמידים, טוקני MCP אישיים, העלאת סרטונים וחיבורי סרטון לחומרים נכשלים.

אפשרות א (הכי פשוט): Supabase Dashboard → SQL Editor → להדביק את כל `supabase/migrations/20261220120000_omek_os.sql` → Run.

אפשרות ב (CLI):
```bash
npx supabase link --project-ref <PROJECT_REF>
npx supabase db push
```

בדיקה אחרי ההרצה (SQL Editor):
```sql
select table_name from information_schema.tables
where table_schema = 'public'
  and table_name in ('user_tiers','access_codes','access_code_redemptions','vault_assets','vault_asset_links','mcp_personal_tokens');
select id from storage.buckets where id = 'vault-videos';
```
צריכות לחזור 6 טבלאות ו-bucket אחד. ה-Migration לא יוצר אף קוד גישה ואף מסלול. הכול נוצר מ-`/admin/vault`.

אחר כך להריץ באותה דרך גם את `supabase/migrations/20261221090000_omek_ai_assistant.sql` (האדריכל), ולבדוק:
```sql
select table_name from information_schema.tables
where table_schema = 'public' and table_name in ('omek_ai_keys','omek_ai_usage');
select proname from pg_proc where proname in ('omek_ai_take','omek_ai_refund');
```
צריכות לחזור 2 טבלאות ו-2 פונקציות. בשתי הטבלאות RLS פעיל בלי אף מדיניות, בכוונה: הדפדפן לא יכול לקרוא אותן בכלל, גם לא את השורה של עצמו. השרת מזהה את המשתמש המחובר וקורא או כותב רק את השורה שלו.

ואחר כך את `supabase/migrations/20261221120000_omek_skill_factory.sql` (מפעל הסקילים), ולבדוק:
```sql
select table_name from information_schema.tables
where table_schema = 'public' and table_name like 'omek_skill%';
```
צריכות לחזור 4 טבלאות: `omek_skills`, `omek_skill_versions`, `omek_skill_atoms`, `omek_skill_events`. גם כאן RLS פעיל בלי מדיניות, בכוונה: רק השרת קורא וכותב. טקסט הסקילים לא נשלח לדפדפן חוץ מלאדמין.

## שלב 2א: האדריכל, עוזר ה-AI במפעל (Gemini)
איך זה עובד: כל משתמש מחבר מפתח Gemini אישי וחינמי מ-Google AI Studio דרך אשף בן 5 שלבים ב-`/forge`. המפתח נבדק מול Google, נשמר מוצפן (AES-256-GCM) בטבלה `omek_ai_keys`, ולא חוזר לדפדפן אף פעם. מוצגים רק 4 התווים האחרונים. מי שעוד לא חיבר מפתח מקבל "טעימה" יומית קטנה על המפתח של רוזן.

1. **מפתח הצפנה (חובה):** ליצור מחרוזת אקראית ארוכה במחשב, בלי להדביק אותה בשום קובץ ב-git:
   ```bash
   openssl rand -base64 48
   ```
   להכניס אותה ב-Vercel כ-`OMEK_KEY_ENCRYPTION_SECRET` (Production + Preview), ובמחשב ב-`.env.local`. **אסור להחליף אותה אחר כך**: החלפה הופכת את כל המפתחות השמורים לבלתי קריאים, והמשתמשים יצטרכו לחבר מחדש.
2. **מפתח הטעימה (אופציונלי):** `GEMINI_API_KEY` = מפתח של רוזן מ-https://aistudio.google.com/apikey. בלעדיו, משתמש בלי מפתח אישי יראה "חברו מפתח Gemini אישי כדי להתחיל".
3. **מכסת טעימה ליום (אופציונלי):** `OMEK_AI_TASTE_FREE` (ברירת מחדל 3), `OMEK_AI_TASTE_COURSE` (6), `OMEK_AI_TASTE_PRO` (10), `OMEK_AI_TASTE_ADMIN` (1000). עם מפתח אישי אין הגבלה של האתר, רק הגבלת קצב של 12 הודעות בדקה.
4. **רשימות מודלים (אופציונלי):** הקוד מנסה מודלים לפי הסדר ועובר לבא בתור כשמודל חסר, עמוס או נכשל. ברירות המחדל נמצאות ב-`src/lib/omek/ai/models.ts`. אם Google משנה שמות מודלים, אפשר לעדכן בלי לגעת בקוד, עם רשימה מופרדת בפסיקים: `OMEK_AI_MODELS_FREE`, `OMEK_AI_MODELS_COURSE`, `OMEK_AI_MODELS_PRO`, `OMEK_AI_MODELS_TASTE`. מסלול Pro מקבל את המודלים החזקים ביותר שהמפתח של המשתמש מורשה להם.
5. **חשוב לדעת על השכבה החינמית של Gemini:** יש לה מגבלת בקשות יומית נמוכה, ו-Google רשאית להשתמש בתוכן שנשלח אליה כדי לשפר את המודלים. כשיש תלמידים אמיתיים, ובמיוחד עם פרטי לקוחות, כדאי להפעיל חיוב בחשבון Google של מפתח הטעימה. האשף מציג את זה גם למשתמשים.
6. **בדיקה:** להתחבר, `/forge` → "האדריכל: שיחה עם AI" → "חיבור מפתח Gemini" → לעבור את 5 השלבים עם מפתח אמיתי → לשלוח "פורמט לדף נחיתה לקליניקה". צריך להגיע כרטיס "פורמט מוכן" עם "העתקה חכמה". לבדוק גם מפתח שגוי (הודעת שגיאה עם תיקונים נפוצים) ו"הסרת המפתח".

## שלב 3: כתובות חזרה של התחברות ב-Supabase
Supabase → Authentication → URL Configuration → Redirect URLs: להוסיף את דומיין התצוגה של Vercel (למשל תבנית עם `*` לפריסות Preview של הפרויקט) וגם את הדומיין של SiteForge. בלי זה ההתחברות בקישור התצוגה חוזרת לדומיין הלא נכון.

## שלב 4: SiteForge ב-Vercel
ל-branch אין פריסת SiteForge (ב-GitHub מופיע סטטוס Vercel רק לפרויקט Prompt Vault).
- לבדוק אם יש פרויקט Vercel נפרד ל-SiteForge שמחובר לאותו repo עם Root Directory = `siteforge`.
- אם יש: לוודא ש-Preview Deployments פעילים ל-branches, ולהוסיף לו את המשתנים ל-Preview: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_VAULT_URL`, `NEXT_PUBLIC_MAIN_SITE_URL`, `ADMIN_EMAILS`, `NEXT_PUBLIC_ADMIN_EMAILS`, `SESSION_SECRET`, `CERT_SECRET`, `ACCESS_CODES` (אותם ערכים כמו ב-Production).
- אם אין: לא ליצור פרויקט חדש בלי אישור של רוזן. לדווח לו.
- SiteForge קורא את המסלול מטבלת `user_tiers` דרך מדיניות RLS "Read own tier", לכן גם הוא תלוי ב-Migration.
- `NEXT_PUBLIC_VAULT_URL` ב-Preview של SiteForge צריך להצביע לקישור התצוגה של Prompt Vault, אחרת "פתיחה עם קוד גישה" שולח לאתר הראשי.

## שלב 5: בדיקה ראשונה כ-Admin
1. להתחבר עם המייל שב-`ADMIN_EMAILS`.
2. `/admin/vault` → "קודי גישה" → ליצור קוד למסלול "קורס" ל-1 שימוש. הקוד מוצג פעם אחת בלבד, בפורמט `OMEK-XXXX-XXXX`.
3. בחשבון שני (לא Admin): `/upgrade` → "יש לי קוד גישה" → להזין → המסלול נפתח והדף מתרענן.
4. כ-Admin: הכפתור "תצוגה: …" בפינה השמאלית התחתונה מחליף תצוגה בין חינם / קורס / פרו / Admin. לוודא שהנעילות משתנות.
5. `/admin/vault` → "סרטונים וחומרים": להעלות סרטון קצר ולחבר אליו פורמט ב-"חיבור סרטון לחומרים".
6. `/admin/vault` → "מפעל הסקילים": להוריד מהדרייב את התיקייה "סקילים לבניית אתרים" כ-ZIP (לחיצה ימנית → הורדה), ולגרור את ה-ZIP לאזור ההעלאה. גם קבצי `.skill` (למשל `web-game-arsenal.skill`, `premium-code-video.skill`) וקבצי `SKILL.md` בודדים נקלטים. כל סקיל מופיע ב"ממתין לבדיקה" עם ציון, DNA ואבני בניין. "פרסום" פותח אותו ללקוחות דרך MCP.

## שלב 5א: בדיקת "אתר → סקיל"

1. `/admin/vault` → לשונית "מפעל הסקילים" → כרטיס "אתר אחד, או כמה ביחד, הופכים לסקיל".
2. לבחור "ריפו", לכתוב `wkhn091-del/lawyer` ולהקיש "קריאת ה-DNA": אמורים להופיע צבעים, פונטים וסדר הסקשנים בלי AI.
3. "כתיבת הסקיל" (צריך `GEMINI_API_KEY` או מפתח אישי מחובר): הסקיל נכנס לתור "ממתין לבדיקה".
4. "אתר חי" מקבל רק https, וחוסם כתובות פנימיות (localhost, 127.0.0.1, 169.254.x). זה מכוון.
5. חבילת 8 הסקילים שנכתבו מהאתרים של רוזן: `github-skills-bundle.json` (או ה-ZIP) מתיקיית הקבצים של הפרויקט. גוררים לכרטיס "גוררים לכאן סקילים" ומקבלים 8 סקילים בתור, כל אחד בציון 100.

## שלב 5ב: בדיקת "סרטון → סקיל"

1. המיגרציה של המפעל יוצרת גם bucket פרטי בשם `omek-videos` ב-Supabase Storage. לוודא שהוא קיים (Storage → Buckets) ושהוא **לא** Public.
2. `/admin/vault` → "מפעל הסקילים" → כרטיס "סרטון שאהבת הופך לסקיל".
3. קישור YouTube **ציבורי** (watch, shorts או youtu.be) → "להשתמש" → "ניתוח הסרטון". אמור להופיע כרטיס עם יחס, אורך, חיתוכים לדקה, פלטה, הוק ושוטים. זה לוקח עד 3 דקות.
4. "כתיבת הסקיל": הסקיל נכנס לתור "ממתין לבדיקה".
5. העלאת קובץ: MP4, MOV או WebM. בתוכנית החינמית של Supabase המגבלה היא 50MB לקובץ, גם אם ה-bucket מוגדר ל-500MB. הקובץ נמחק מהאחסון ומ-Gemini מיד אחרי הניתוח.
6. אם הניתוח נכשל עם קובץ: מפתח ה-Gemini צריך הרשאה ל-Files API (מפתח רגיל מ-AI Studio מאפשר).

## שלב 5ג: בדיקת ערכת מותג

1. המיגרציה של המפעל יוצרת גם את הטבלה `omek_brand_kits` (RLS פעיל, בלי policies, רק השרת ניגש).
2. `/brand` מחובר: "מתיאור" → לכתוב משפט על עסק → "ליצור עם AI" → הערכה מתמלאת והתצוגה המקדימה מתעדכנת.
3. "מאתר קיים": קישור https לאתר חי או `https://github.com/owner/repo`.
4. "שמירת הערכה": הראשונה הופכת לפעילה. מגבלות: חינם 1, קורס 3, פרו 20.
5. ב-`/forge` וב-`/skills` מופיעה בחירת מותג ליד מפתח ה-Gemini. פורמט חדש אמור לכלול את קודי הצבע והגופנים של הערכה.
6. הורדות: BRAND.md, brand.css (משתנים ו-@theme של Tailwind v4), JSON.

## שלב 5ד: בדיקת Max (פרו בלבד)

1. `/max` עם משתמש פרו (או אדמין). משתמש בלי פרו רואה מסך נעול עם קישור למסלולים.
2. לכתוב תיאור של עסק, לבחור מה בונים, ולהקיש "להריץ את Max". ארבעה שלבים רצים ברצף, כל אחד בבקשה נפרדת (עד 5 דקות לשלב): ערכת מותג, סקיל לבנייה, סקיל לסרטון השקה, תוכנית השקה.
3. אם יש ערכת מותג פעילה, Max משתמש בה. אחרת הוא יוצר אחת (היא לא נשמרת לבד).
4. כל סקיל עובר את סטנדרט 10, ואם חסר משהו Max משלים פעם אחת לבד. זה מכפיל את הקריאות ל-Gemini.
5. "הורדת החבילה (ZIP)": BRAND.md, brand.css, שני סקילים ב-.claude/skills, LAUNCH-PLAN.md ו-START.md.
6. "שמירה ל«הסקילים שלי»" משתמשת במכסת השמירות החודשית הרגילה.

## שלב 6: רשימת בדיקות לפני שרוזן מאשר
- כל הנתיבים מחזירים 200: `/`, `/tools`, `/websites`, `/animations`, `/backgrounds`, `/mcp`, `/login`, `/library`, `/forge`, `/planner`, `/skills`, `/studio`, `/upgrade`, `/admin/vault`.
- `/skills` (בונה הסקילים): עם מפתח Gemini אישי, לכתוב "סקיל למשחק מכוניות למובייל", לענות על השאלות, ולקבל כרטיס "סקיל מוכן". "שמירה וקבלת החבילה" שומר אותו כסקיל פרטי (רק לבעלים), מציג קבצים ל-Claude Code או ל-Cursor, פרומפט פתיחה והורדת ZIP. לבדוק שבלשונית "הסקילים שלי" הוא מופיע, ושהמכסה החודשית יורדת (חינם 1, קורס 10, פרו 40). בקשה לאתר פישינג או קזינו נחסמת לפני שהיא מגיעה ל-Gemini.
- "ספריית הסקילים" ב-`/skills` מציגה רק סקילים שפורסמו במפעל. סקיל נעול נפתח כתצוגה מקוצרת בלבד, ו-ZIP לא מוצע לו.
- `/websites`: ב-View Source ובקבצי ה-JS אין טקסט מלא של פורמט. "העתקה" מושכת מ-`/api/os/asset/<id>?body=1` רק למשתמש עם הרשאה (בלי התחברות מחזיר 401).
- `/planner`: לעבור את 6 השלבים (למשל מערכת תורים + Claude Code), לוודא שמתקבלים פרומפטים לפי הסדר, קבצים לכלי והורדה כקובץ. במסלול החינמי 2 שלבים פתוחים והשאר נעולים.
- `/forge` → האדריכל: שיחה מלאה עם מפתח אישי, כרטיס פורמט, העתקה, הורדה כקובץ, עצירה באמצע, ושיחה חדשה. ב-Network לוודא שהמפתח לא מופיע באף תשובה מהשרת.
- `/forge` → בנייה מהירה בשלושה תרחישים: דף נחיתה לקליניקה (Cursor), משחק מובייל (Claude Code), רילס (כלי וידאו). בכל אחד: 5 לשוניות (פרומפט־על, קובץ חוקים, סקיל לפרויקט, מפת שלבים, מוכן למכור) וחומרים מהכספת.
- MCP: `tools/list` מחזיר 12 כלים (4 הישנים + `search_vault_assets`, `compile_build_blueprint`, `run_ready_to_sell_checklist` + 5 של מפעל הסקילים: `search_skills`, `get_skill`, `list_my_skills`, `submit_skill`, `factory_queue`).
- מפעל הסקילים: לייבא את אותו קובץ פעמיים (הפעם השנייה: "כבר קיים"), לייבא גרסה מעודכנת של אותו סקיל (נוצרת גרסה 2), ולוודא שקובץ עם טלפון או מייל נשמר עם `{{PHONE}}` / `{{EMAIL}}`. דרך MCP עם טוקן של משתמש פרו: `search_skills` ואז `get_skill` עם `tool: "cursor"` מחזיר `.cursor/rules/<slug>.mdc`, ועם `claude_code` מחזיר `.claude/skills/<slug>/SKILL.md`. משתמש חינמי מקבל תצוגה מקוצרת בלבד.
- מובייל ב-375px: אין גלילה לצדדים בכל עמודי OS, הסרגל הימני הופך לשורת לשוניות נגללת, והחלונות נפתחים מלמטה.
- `npm run build` נקי בשורש וב-`siteforge/`.

## בעיות ידועות ולמה
1. **"Supabase is not configured" בקישור התצוגה:** משתני הסביבה לא מסומנים ל-Preview ב-Vercel (שלב 1).
2. **קודים, מסלולים, טוקנים והעלאות לא עובדים:** ה-Migration עוד לא רץ (שלב 2). ה-API מחזיר שגיאת מסד נתונים.
3. **אין קישור תצוגה ל-SiteForge:** אין פריסת Vercel ל-SiteForge על ה-branch (שלב 4).
4. **`/tools` עדיין שולח את טקסטי הסקילים לדפדפן:** ההגנה שנסגרה היא ב-`/websites` בלבד. אפשר להעביר את `/tools` לאותה שיטה (`src/lib/omek/site-body-meta.ts` + `copyProtectedAsset`) כמשימה נפרדת, אחרי אישור של רוזן.
5. **תשלום לא מחובר בכוונה:** כפתורי השדרוג פותחים חלון "ההרשמה נפתחת בקרוב / פתיחה עם קוד גישה". לא לחבר סליקה בלי אישור.
6. **אזהרות build:** "Dynamic filesystem access" מגיעות מ-`src/app/api/kit/[slug]/[[...path]]/route.ts`, קובץ קיים שלא שונה. אלה אזהרות ולא שגיאות.
7. **האדריכל לא עונה:** חסר `OMEK_KEY_ENCRYPTION_SECRET` או `SUPABASE_SERVICE_ROLE_KEY` (חיבור מפתח מחזיר "חיבור מפתחות עוד לא הופעל"), או שה-Migration של האדריכל לא רץ. בלי `GEMINI_API_KEY` אין טעימה, רק מפתח אישי.
8. **CRM בסטודיו:** קורא בלבד מטבלה בשם `OMEK_CRM_TABLE` (ברירת מחדל `leads`). אם הטבלה לא קיימת, "משיכה מה-CRM" מציג שגיאה ושאר הסטודיו עובד.
9. **לא נבדק בעין על מכשיר אמיתי:** הבדיקות היו build, TypeScript, lint ובקשות HTTP. צריך לעבור על העמודים בטלפון אמיתי (iPhone ו-Android).

## מה לא לעשות
- לא להעלות ל-Production ולא לעשות merge ל-`main` עד שרוזן כותב במפורש.
- לא ליצור פרויקטי Vercel או Supabase חדשים בלי אישור.
- לא להדביק מפתחות בקוד, ב-README או בהודעות commit.
