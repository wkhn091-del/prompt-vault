# ספר ההסבר — טעימה מקורס 2

_שלב `st-B8` בקורס אתרים_

## מילון למתחילים (חובה לקרוא לפני המשימה)

**.env.local (ENV)** — קובץ טקסט סודי על המחשב שלכם. שמים בו מפתחות API וסיסמאות של הפרויקט. רק אצלכם — לא שולחים לצ׳אט, לא מעתיקים ל-GitHub, לא שולחים למנטור.

**מפתח API** — כמו סיסמה שמאפשרת לתוכנה שלכם לדבר עם שירות חיצוני (Claude, Telegram, Google וכו'). שומרים רק ב-.env.local / Bitwarden.

**Cursor** — תוכנת העבודה שבה בונים את האתר ומדביקים סקריפטים לבינה המלאכותית.

**Next.js** — מסגרת לבניית אתרים מודרניים שרצה עם Node על המחשב ואחר כך באוויר.

**Vercel** — המקום שמעלים אליו את האתר לאוויר (Production) — כולל משתני סביבה בשרת.

**GitHub** — מקום לשמור את הקוד בענן, עם היסטוריה וגיבוי — לא שמים שם סודות.

**וואטסאפ / wa.me** — קישור שפותח שיחה עם מספר בינלאומי והודעה מוכנה — כפתור CTA נפוץ באתרים.

## ההסבר המלא של השלב

### ⭐ B8 · נפתח אחרי שלב 50

**מה זה:** אוטומציות ראשונות: סוכן וואטסאפ לתורים, שלוש אוטומציות במערכת אחת, ותגובה-להודעה באינסטגרם.

- `kapso-whatsapp-booking-agent`
- `sagiv-grant-02-three-automations-one-system`
- `ck-08-comment-to-dm-zernio`
- `niv-zarfati-16-kapso-whatsapp`
- `niv-zarfati-14-composio-connector`
- `ck-36-make-first-automation`

📍 **איפה מדביקים:** בפאנל הסוכן של Cursor (`Ctrl+I`, מצב Agent) כשתיקיית הפרויקט פתוחה — או ב-Claude (לשונית Code באפליקציית Claude desktop, באותה תיקייה). סקריפט שלא נוגע בקבצים אפשר להדביק גם בצ׳אט רגיל של Claude.

⧉ SCRIPT · `ck-08-comment-to-dm-zernio` — **העתק הכל ↗**

{{script:ck-08-comment-to-dm-zernio}}
⧉ הטקסט המלא · תגובה שהופכת להודעה פרטית (Comment-to-DM) עם Zernio · 

📍 **איפה מדביקים:** בפאנל הסוכן של Cursor (`Ctrl+I`, מצב Agent) כשתיקיית הפרויקט פתוחה — או ב-Claude (לשונית Code באפליקציית Claude desktop, באותה תיקייה). סקריפט שלא נוגע בקבצים אפשר להדביק גם בצ׳אט רגיל של Claude.

⧉ SCRIPT · `niv-zarfati-16-kapso-whatsapp` — **העתק הכל ↗**

{{script:niv-zarfati-16-kapso-whatsapp}}
⧉ הטקסט המלא · סוכן WhatsApp אישי עם Claude Code ו-Kapso (API רשמי) · 

📍 **איפה מדביקים:** בפאנל הסוכן של Cursor (`Ctrl+I`, מצב Agent) כשתיקיית הפרויקט פתוחה — או ב-Claude (לשונית Code באפליקציית Claude desktop, באותה תיקייה). סקריפט שלא נוגע בקבצים אפשר להדביק גם בצ׳אט רגיל של Claude.

⧉ SCRIPT · `niv-zarfati-14-composio-connector` — **העתק הכל ↗**

{{script:niv-zarfati-14-composio-connector}}
⧉ הטקסט המלא · חיבור Claude לאינסטגרם, לינקדאין, YouTube ועוד דרך Composio · 

### ▲ איך עובדים עם בוסטר
- [ ] בחרתי פורמט אחד מהרשימה
- [ ] הרצתי על הדמו הבא שלי ובדקתי QA
- [ ] רשמתי מה עבד, והכנסתי לתבנית האישית אם כן

<div style="page-break-after:always"></div>

---

# 🛠 כל סקריפטי ההתקנה — במקום אחד

| שלב | מה מתקינים / מחברים | סקריפט | סטטוס |
|---|---|---|---|
| 08 | Cursor ב-Windows: סקילים ו-MCP לבניית אתרים | cursor-windows-site-setup | קיים בקורס / אצל אבישי |
| 08 | Node.js + Git + פרויקט Next.js ראשון | sf-setup-node-next | קיים בקורס / אצל אבישי |
| 22 | Git + חשבון GitHub + push ראשון לריפו פרטי | sf-github-push | קיים בקורס / אצל אבישי |
| 23 | חיבור Vercel לריפו + Deploy ראשון | sf-vercel-deploy | קיים בקורס / אצל אבישי |
| 24 | מפתחות API וטופס לידים לשרת | sf-env-keys-form | קיים בקורס / אצל אבישי |
| 26 | חיבור דומיין ל-Vercel (DNS) | sf-domain-connect | קיים בקורס / אצל אבישי |
| 28 | חיבור Google Search Console + sitemap | sf-gsc-connect | 

**כלל:** סקריפטים — רק אחרי שער הסקריפטים (סוף שלב 3). כל התקנה — בצ׳אט Agent חדש, בתיקיית הפרויקט. אם משהו נכשל: מעתיקים את השגיאה המלאה ועובדים עם `sf-fix-error` (שלב 8). **אף פעם** לא מדביקים מפתח, טוקן או סיסמה בצ׳אט.

<div style="page-break-after:always"></div>

---
