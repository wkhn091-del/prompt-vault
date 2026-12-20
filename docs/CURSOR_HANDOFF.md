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
| עמודים | `src/app/library`, `src/app/forge`, `src/app/studio`, `src/app/upgrade`, `src/app/admin/vault` |
| רכיבים | `src/components/omek/*` |
| כלי MCP חדשים | `src/lib/omek/mcp-tools.ts` (נרשמים מתוך `src/app/api/mcp/route.ts`) |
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
- אופציונלי: `OMEK_CRM_TABLE` (שם טבלת הלידים לסטודיו, ברירת מחדל `leads`)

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

## שלב 6: רשימת בדיקות לפני שרוזן מאשר
- כל הנתיבים מחזירים 200: `/`, `/tools`, `/websites`, `/animations`, `/backgrounds`, `/mcp`, `/login`, `/library`, `/forge`, `/studio`, `/upgrade`, `/admin/vault`.
- `/websites`: ב-View Source ובקבצי ה-JS אין טקסט מלא של פורמט. "העתקה" מושכת מ-`/api/os/asset/<id>?body=1` רק למשתמש עם הרשאה (בלי התחברות מחזיר 401).
- `/forge` בשלושה תרחישים: דף נחיתה לקליניקה (Cursor), משחק מובייל (Claude Code), רילס (כלי וידאו). בכל אחד: 5 לשוניות (פרומפט־על, קובץ חוקים, סקיל לפרויקט, מפת שלבים, מוכן למכור) וחומרים מהכספת.
- MCP: `tools/list` מחזיר 7 כלים (4 הישנים + `search_vault_assets`, `compile_build_blueprint`, `run_ready_to_sell_checklist`).
- מובייל ב-375px: אין גלילה לצדדים בכל עמודי OS, הסרגל הימני הופך לשורת לשוניות נגללת, והחלונות נפתחים מלמטה.
- `npm run build` נקי בשורש וב-`siteforge/`.

## בעיות ידועות ולמה
1. **"Supabase is not configured" בקישור התצוגה:** משתני הסביבה לא מסומנים ל-Preview ב-Vercel (שלב 1).
2. **קודים, מסלולים, טוקנים והעלאות לא עובדים:** ה-Migration עוד לא רץ (שלב 2). ה-API מחזיר שגיאת מסד נתונים.
3. **אין קישור תצוגה ל-SiteForge:** אין פריסת Vercel ל-SiteForge על ה-branch (שלב 4).
4. **`/tools` עדיין שולח את טקסטי הסקילים לדפדפן:** ההגנה שנסגרה היא ב-`/websites` בלבד. אפשר להעביר את `/tools` לאותה שיטה (`src/lib/omek/site-body-meta.ts` + `copyProtectedAsset`) כמשימה נפרדת, אחרי אישור של רוזן.
5. **תשלום לא מחובר בכוונה:** כפתורי השדרוג פותחים חלון "ההרשמה נפתחת בקרוב / פתיחה עם קוד גישה". לא לחבר סליקה בלי אישור.
6. **אזהרות build:** "Dynamic filesystem access" מגיעות מ-`src/app/api/kit/[slug]/[[...path]]/route.ts`, קובץ קיים שלא שונה. אלה אזהרות ולא שגיאות.
7. **CRM בסטודיו:** קורא בלבד מטבלה בשם `OMEK_CRM_TABLE` (ברירת מחדל `leads`). אם הטבלה לא קיימת, "משיכה מה-CRM" מציג שגיאה ושאר הסטודיו עובד.
8. **לא נבדק בעין על מכשיר אמיתי:** הבדיקות היו build, TypeScript, lint ובקשות HTTP. צריך לעבור על העמודים בטלפון אמיתי (iPhone ו-Android).

## מה לא לעשות
- לא להעלות ל-Production ולא לעשות merge ל-`main` עד שרוזן כותב במפורש.
- לא ליצור פרויקטי Vercel או Supabase חדשים בלי אישור.
- לא להדביק מפתחות בקוד, ב-README או בהודעות commit.
