# Omek OS — תוכנית וארכיטקטורה (שלב 0)

ענף: `feat/omek-os-v1` · בלי commit / push / deploy עד "תדחוף".

## מצב הריפו (נכון ל־20.12.2026)
- שתי אפליקציות Next.js 16.4.6 (Turbopack, React 19.3, Tailwind 4.3):
  - שורש הריפו = **Prompt Vault** (`src/`), נתיבים: `/`, `/tools`, `/websites`, `/animations`, `/backgrounds`, `/mcp`, `/login`, `/go/academy`.
  - `siteforge/` = **SiteForge Academy** (פורט 3001), קורסים מ־`siteforge/content/courses/*.json`, מבחן, תעודה, מדליות.
- SSO: Vault מנפיק magic-link חד־פעמי ב־`/api/auth/academy-sso`, ו־SiteForge מקבל ב־`/auth/handoff`. אותו פרויקט Supabase לשתיהן.
- אדמין: `ADMIN_EMAILS` או `app_metadata.role in (admin, academy_admin)` (`src/lib/admin.ts`, `/api/me`).
- MCP: `src/app/api/mcp/route.ts` (mcp-handler), כלים קיימים: `list_prompts`, `search_prompts`, `get_prompt`, `list_backgrounds`. OAuth 2.1 + PKCE (`src/lib/mcp-oauth.ts`), טוקן JWT עם `sub` = userId, סקופים `mcp:read` / `mcp:premium`.
- נתונים סטטיים: `src/lib/sites-library.ts` (53 קורסים/חבילות, כ־1,000 צעדים), `src/data/sites-bodies.json` (632 גופי פורמט, כולל 65 מפתחות `m79-*` של סקריפטי השיטה), `src/lib/tools-arsenal.ts` + `aaa-skills-categories.json`, `games-official-academy-courses.json` (113 סקילי משחקים), `official-skills-academy-courses.json`.
- Supabase: טבלה אחת `prompts` + באקט `previews`.
- בסיס: הענף `feat/omek-os-v1` יושב מעל `sync/latest-local` (הגרסה המקומית המלאה שנדחפה ב־20.12.2026). build, TypeScript ו־lint נבדקו על הבסיס הזה בשתי האפליקציות.

## טוקנים עיצוביים של Prompt Vault (משתמשים בהם בדיוק)
- רקע: `#000` / `#050505`, משטחים `#0b0c0a`, `#0c0c0e`, `#121214`, גבולות `white/[0.06–0.12]`.
- גופנים: Outfit (`--font-display`), Heebo (`--font-heebo`, לכל עברית), Syne (`--font-syne`, כותרות-על), JetBrains Mono (`--font-mono`, תוויות uppercase עם tracking 0.18–0.28em).
- צבעי מבטא לפי אזור (קיימים): ליים `#c8f542` (Tools/arsenal), כתום `#ff7a45`→`#ffb35c` (Academy), ציאן `#38e5ff` (dashboard/MCP), זהב `#f0d9a8`→`#d4af7a` (Premium handoff).
- רכיבי רקע: `.lib-mesh`, `.arsenal-orb`, `.academy-orb`, `.dashboard-orb`, `.vault-grain`; כרטיסים: `.arsenal-card`, `.academy-card`, `.dashboard-card`, רדיוס `20px`, כפתורים `rounded-[10px]` / `rounded-full`.
- כותרות: `.lib-hero-title` + `clamp(3.4rem,10vw,7.4rem)`, תווית מונו מעל, תת־כותרת Syne באנגלית.
- מובייל: `SiteHeader` + `MobileNav` (דוק תחתון), `.mobile-pad-x`, `.chip-rail`, `ModeSwitcher`.

מיפוי ל־Omek OS: ספרייה = ציאן, Forge = ליים, Studio = כתום, שדרוג = זהב, Admin = לבן/ניטרלי.

## ארכיטקטורה של Omek OS
- `src/lib/omek/` — שכבת הליבה (server-first):
  - `types.ts` — `VaultAsset`, `AssetKind` (format | skill | video | template), `ProjectType` (landing_page, business_site, 3d_site, game, app, video_reels, agent_bot, sales), `WorkStage` (spec, design, build, qa, marketing, sales), `AccessTier` (free, course, pro, admin).
  - `taxonomy.ts` — תוויות בעברית + סיווג אוטומטי של הנכסים הקיימים לפי מזהה/כותרת.
  - `static-index.ts` — בונה אינדקס מאוחד מהנתונים הקיימים **בלי לשנות אותם** (קריאה בלבד מ־sites-library, tools-arsenal, חבילות סקילים ומשחקים, שיעורי SiteForge, תבניות עסקיות).
  - `business-templates.ts` — שאלון אפיון פרימיום, הצעת מחיר, תסריט שיחה, צ'קליסט בדיקה.
  - `db.ts` — נכסים, סרטונים וקישורים שהאדמין מוסיף ב־Supabase (נופל בשקט אם המיגרציה לא רצה).
  - `tiers.ts` — מסלולים והרשאות (`can()`), וקריאת מסלול מ־`user_tiers`.
  - `search.ts`, `forge.ts`, `ready-to-sell.ts`, `studio.ts`, `crm.ts`.
- גוף הפורמט לא נשלח ללקוח באינדקס. העתקה עוברת דרך `/api/os/asset/[id]` שבודק מסלול, והטקסט לא מוצג על המסך.
- API חדש תחת `/api/os/*`. דפים חדשים: `/library`, `/forge`, `/studio`, `/upgrade`, `/admin/vault`.
- MCP: שלושה כלים חדשים באותו route (`search_vault_assets`, `compile_build_blueprint`, `run_ready_to_sell_checklist`) + טוקן אישי `pvt_…` (hash בלבד ב־DB). הכלים הקיימים לא משתנים.
- SiteForge: עמוד מוצר `/omek-os` + `/api/tier`, על אותה טבלת `user_tiers`.
- מיגרציה: `supabase/migrations/20261220120000_omek_os.sql` (טבלאות, RLS, פונקציית מימוש קוד גישה).

## עקרונות
- אפס מחיקות, אפס שינוי בנתוני הסקריפטים, שינויים מינימליים בקבצים קיימים (ניווט + MCP בלבד).
- אין סודות בקוד, אין מגע ב־`.env`. משתני סביבה חדשים אופציונליים בלבד ומתועדים בסיכום.

---

## מה נבנה (v1)
| מודול | נתיב | מה יש |
|---|---|---|
| 1 · ספריית־העל | `/library` | חיפוש מאוחד (עברית/אנגלית + מילים נרדפות), סינון לפי סוג פרויקט, שלב וסוג נכס, "קודם צופים ואז מעתיקים", חלונית שיעור עם החומרים המחוברים, העתקה מוגנת לפי מסלול |
| 2 · המפעל | `/forge` | 8 סוגי פרויקט, תיאור + קהל + סגנון, 4 כלי יעד; בוחר 5–8 נכסים, 1–2 שיעורים, ומרכיב פרומפט־על, קובץ חוקים, מפת שלבים ושער "מוכן למכור". הנספח עם גוף החומרים לא מוצג על המסך |
| 3 · הסטודיו | `/studio` | דמו מפרטי עסק או מליד ב־CRM (אדמין, קריאה בלבד), שער "מוכן למכור" אינטראקטיבי עם ציון ורשימת תיקונים, תסריט שיחה, 5 כרטיסי התנגדויות ותסריט רילס לפני/אחרי |
| 4 · MCP | `/api/mcp` | נוספו `search_vault_assets`, `compile_build_blueprint`, `run_ready_to_sell_checklist`; טוקן אישי `pvt_…`; 4 הכלים הקיימים לא השתנו |
| 5 · מכירה ו־Admin | `/upgrade`, `/admin/vault`, SiteForge `/omek-os` | מסלולים free / course / pro / admin, מימוש קוד גישה, טוקני MCP אישיים, פאנל אדמין (העלאת סרטונים, הוספת פורמטים/סקילים, חיבור סרטון↔חומר, קודים, מסלולי תלמידים), עמוד מוצר ב־SiteForge |

API חדש: `/api/os/{me,library,asset/[id],forge,studio,crm,redeem,tokens}`, `/api/os/admin/{assets,links,codes,tiers,upload}`, SiteForge `/api/tier`.

## מיגרציה להרצה
`supabase/migrations/20261220120000_omek_os.sql` — טבלאות `user_tiers`, `access_codes`, `access_code_redemptions`, `vault_assets`, `vault_asset_links`, `mcp_personal_tokens`, פונקציה `omek_redeem_access_code`, באקט `vault-videos`. לא נוגעת בטבלאות קיימות.

## משתני סביבה חדשים (כולם אופציונליים)
- `OMEK_CRM_TABLE` — שם טבלת הלידים לקריאה בלבד (ברירת מחדל `leads`).
- אין תשלום בגרסה הזו: כל כפתור שדרוג (Vault ו־SiteForge) פותח מודאל "ההרשמה נפתחת בקרוב / פתיחה עם קוד גישה".

## מה נשאר לחבר
- להריץ את המיגרציה ב־Supabase.
- סליקה (בהמשך, כשתחליט): קישורי תשלום ו־webhook שמעדכן `user_tiers` (source = purchase).
- סרטוני הדרכה אמיתיים: להעלות דרך `/admin/vault` ולחבר לשיעורים (כרגע שיעורי SiteForge מופיעים עם קישור לאקדמיה).
- מדיניות המסלולים לכל חבילה ב־`src/lib/omek/static-index.ts` (FREE_PACKS / COURSE_PACKS) — לעבור ולאשר.
- `/tools` עדיין שולח לדפדפן את טקסטי הסקילים שלו (אותו דפוס שתוקן ב־/websites).

## תוספות (20.12, ערב)
- מתג תצוגה לאדמין: כפתור צף "תצוגה: …" שמחליף בין free / course / pro / admin. נשמר בעוגייה httpOnly (`omek_preview_tier`, 8 שעות) שהשרת מכבד רק כשהמשתמש באמת אדמין; לא מעלה הרשאות לאף אחד. `POST /api/os/preview`.
- `/websites`: הדפדפן מקבל רק דגלים (יש פורמט / הערה). הטקסט המלא נשלף מ־`/api/os/asset/[id]?body=1` בלחיצה על "העתק", לפי המסלול (מדיניות ב־`src/lib/omek/access-policy.ts`). חלון הקריאה מציג תקציר בלבד.
