# ספר ההסבר — הקמת סביבת Next.js ב-Cursor ונוהל תקלות

_שלב `st-8` בקורס אתרים_

## מילון למתחילים (חובה לקרוא לפני המשימה)

**מפתח API** — כמו סיסמה שמאפשרת לתוכנה שלכם לדבר עם שירות חיצוני (Claude, Telegram, Google וכו'). שומרים רק ב-.env.local / Bitwarden.

**RTL** — כיוון כתיבה מימין לשמאל — חובה לעברית באתר (`dir="rtl"`).

**Cursor** — תוכנת העבודה שבה בונים את האתר ומדביקים סקריפטים לבינה המלאכותית.

**localhost** — האתר רץ אצלכם במחשב בלבד (למשל localhost:3000) — עדיין לא באוויר לכולם.

**Next.js** — מסגרת לבניית אתרים מודרניים שרצה עם Node על המחשב ואחר כך באוויר.

**Vercel** — המקום שמעלים אליו את האתר לאוויר (Production) — כולל משתני סביבה בשרת.

**GitHub** — מקום לשמור את הקוד בענן, עם היסטוריה וגיבוי — לא שמים שם סודות.

**Tailwind** — שיטת עיצוב עם מחלקות קצרות בקוד (צבע, ריווח, RTL) במקום קובץ CSS ארוך.


## ההסבר המלא של השלב

שלב 8 — הקמת סביבת Next.js ב-Cursor ונוהל תקלות

מטרה: עכשיו, אחרי שהבסיס של Cursor, דף פשוט, פרומפטים ומיקוד יושבים חזק, מקימים את סביבת העבודה המקצועית של הסטודיו (Node.js + Next.js + Tailwind RTL) על המחשב — ולומדים פורמט קבוע לתקלות כדי ששום שגיאה לא תעצור אותך יותר מ-15 דקות.

* Node = המנוע שמריץ את כלי הבנייה. Next.js = השלד המקצועי שאיתו בונים אתרי סטודיו ודפי נחיתה מהירים.

* localhost:3000 = האתר רץ על שרת מקומי אצלך במחשב (השלב הבא אחרי Live Preview הפשוט), ואף אחד בחוץ עדיין לא רואה אותו.

* נוהל תקלות ("חוק 15 הדקות" + תבנית עברית S033): שגיאה היא מידע, לא כישלון. מביאים ל-Cursor חמישה דברים: (1) מה ניסית לעשות, (2) מה קרה בפועל, (3) הודעת השגיאה המלאה מהטרמינל או מהקונסול (F12 → Console), (4) קובץ חשוד, (5) מגבלה ("אל תשנה סעיפים אחרים"). נתקעת יותר מ-15 דקות? מעלים לקבוצה באותו פורמט.

	

  

  

✓ עושים

	✕ לא עושים

	אחרי התקנה — סוגרים ופותחים מחדש את Cursor

	לא מתקינים דברים שלא ביקשת

	מעתיקים את השגיאה המלאה

	לא שולחים מפתח או סיסמה בהודעת שגיאה

	מוסיפים מגבלה: "אל תשנה סעיפים אחרים"

	לא נתקעים לבד יותר מ-15 דקות

	

⧉ סקריפט ראשי

* cursor-windows-site-setup [קישור Vault] — הקמת Cursor ב-Windows לבניית אתרים (כולל Node וכלים בסיסיים).

* 📁 תקיה בסיסית לאתר: שלד layout.tsx עם RTL ופונט Heebo (קישור בחלק י׳).

* חבילת פתיחה לתלמידים (אושר): קובץ ZIP של שלד נקי — מבנה פרויקט בלבד, בלי נתוני לקוחות ובלי מפתחות. מכאן מתחילים את העבודה המקצועית, ואחר כך מעלים לריפו פרטי (שלב 22).

	

⧉ השלמה חדשה — פער אמיתי

* 1. sf-setup-node-next — חדש ⚑

* 2. sf-fix-error — חדש ⚑ (מיזוג S033: פורמט דיווח ותיקון תקלה בעברית פשוטה)

	

📍 איפה מדביקים: בפאנל הסוכן של Cursor (Ctrl+I, מצב Agent) כשתיקיית הפרויקט פתוחה — או ב-Claude (לשונית Code באפליקציית Claude desktop, באותה תיקייה). סקריפט שלא נוגע בקבצים אפשר להדביק גם בצ׳אט רגיל של Claude.

⧉ SCRIPT · sf-setup-node-next      העתק הכל ↗

	תפקיד: אתה מפתח בכיר שמלמד מתחיל מוחלט ב-Windows.

מטרה: להתקין את מה שצריך ולהקים פרויקט Next.js ראשון שרץ אצלי בתוך C:\Projects\siteforge.

שלבים:

1. בדוק ב-PowerShell אם מותקנים: node -v, npm -v, git --version. תסביר לי מה יצא.

2. מה שחסר, תתקין עם winget:

   winget install OpenJS.NodeJS.LTS

   winget install Git.Git

   ואחרי ההתקנה תבקש ממני לסגור ולפתוח מחדש את Cursor.

3. צור פרויקט בתיקייה [שם תיקייה, באנגלית ובלי רווחים]:

   npx create-next-app@latest [שם-הפרויקט] --typescript --tailwind --app --eslint --use-npm

   ותענה ברירת מחדל על כל שאלה.

4. היכנס לתיקייה, הרץ npm run dev, ותגיד לי לפתוח http://localhost:3000.

5. שנה את העמוד הראשי לעברית RTL: lang="he" dir="rtl" ב-layout, פונט Heebo מ-next/font/google, וכותרת "[כותרת]".

אילוצים:

- לפני כל פקודה, תסביר במשפט אחד מה היא עושה.

- אם יש שגיאה, תציג לי אותה, תסביר בעברית פשוטה ותתקן. אל תדלג.

- אל תתקין שום דבר שלא ביקשתי בלי לשאול.

	מעתיקים הכל · ממלאים את ה-[סוגריים] · מדביקים ב-Cursor (Agent) או ב-Claude

	

📍 איפה מדביקים: בפאנל הסוכן של Cursor (Ctrl+I, מצב Agent) כשתיקיית הפרויקט פתוחה — או ב-Claude (לשונית Code באפליקציית Claude desktop, באותה תיקייה). סקריפט שלא נוגע בקבצים אפשר להדביק גם בצ׳אט רגיל של Claude.

⧉ SCRIPT · sf-fix-error      העתק הכל ↗

	תפקיד: אתה מפתח בכיר שמתקן תקלות ומסביר למתחיל.

מטרה: לתקן את התקלה הזאת, ולהסביר לי מה קרה כדי שלא תחזור.

מה ניסיתי לעשות: [הפקודה או הפעולה האחרונה]

מה ציפיתי שיקרה: [משפט]

מה קרה בפועל: [משפט]

השגיאה המלאה (העתקה מלאה מהטרמינל או מ-F12 → Console):

[להדביק כאן]

קובץ חשוד (אם ידוע): [שם קובץ]

שלבים:

1. תסביר במשפט אחד בעברית פשוטה מה השגיאה אומרת.

2. תציע את הסיבה הכי סבירה, ואם יש, 2 סיבות נוספות.

3. תתקן את הסיבה הראשונה בלבד (בלי לשנות אזורים אחרים), ותגיד לי איך לבדוק שזה עבד.

אילוצים:

- אל תמחק קבצים ואל תשנה הגדרות בלי לשאול.

- אם השגיאה כוללת מפתח או סיסמה, תגיד לי למחוק אותם מההודעה ולהחליף את המפתח.

	מעתיקים הכל · ממלאים את ה-[סוגריים] · מדביקים ב-Cursor (Agent) או ב-Claude

	

🛠 שלב התקנה 08.1 — Cursor ב-Windows: סקילים ו-MCP לבניית אתרים

🛠 סקריפט התקנה ל-Cursor · Windows / PowerShell

CURSOR SETUP · cursor-windows-site-setup

מה זה עושה: מתקין ב-Cursor, פעם אחת, סקילים לעיצוב ולאנימציה, Impeccable ושרתי MCP (Playwright, Context7, shadcn, Figma, 21st) — עם גיבוי לפני כל שינוי, ובלי מפתחות בשיחה.

איך מריצים: פותחים את Cursor בתיקיית הפרויקט ← צ׳אט חדש במצב Agent ← מדביקים את הפרומפט כמו שהוא ← ממלאים את ה-[סוגריים] ← מאשרים כל פקודה רק אחרי שקראת את ההסבר שלה.

	

  

📍 איפה מדביקים: Cursor ← Ctrl+I ← מצב Agent, בתוך תיקיית הפרויקט (חלופה: Claude desktop ← לשונית Code ← אותה תיקייה).

⧉ SCRIPT · cursor-windows-site-setup      העתק הכל ↗

	You are setting up my Cursor on Windows for building premium, animated websites. Goal: complete the install steps yourself in the terminal, then give me a short OK/FAIL report. PowerShell only — no bash, no make.

 

You are setting up my Cursor on Windows (PowerShell only - no bash, no make) for building premium, animated, 3D, non-generic websites. Do the steps in order, run each command in the terminal yourself, and report OK/FAIL per step at the end.

 

HARD RULES: Never delete, overwrite or reset anything. Before editing %USERPROFILE%\.cursor\mcp.json or %USERPROFILE%\.cursor\hooks.json, copy it to <name>.backup-<timestamp> first. Only add MCP servers that are missing; leave existing ones untouched. Never buy, upgrade or sign up for any paid plan. Never put API keys in chat. If a step fails, show the error, try once more, and move on.

 

STEP 0 - Check: node -v (want v22+; if lower, warn me but continue), git --version (optional).

 

STEP 1 - Agent Skills (global, installed into %USERPROFILE%\.agents\skills, which Cursor loads):

npx -y skills@latest add emilkowalski/skills -s emil-design-eng animate improve-animations review-animations find-animation-opportunities apple-design pick-ui-library -g -a cursor --copy -y

npx -y skills@latest add https://github.com/Leonxlnx/taste-skill -s design-taste-frontend -g -a cursor --copy -y

npx -y skills@latest add anthropics/skills -s frontend-design -g -a cursor --copy -y

 

STEP 2 - Impeccable (back up %USERPROFILE%\.cursor\hooks.json first if it exists):

npx -y impeccable@latest install --providers=cursor --scope=global

 

STEP 3 - MCP servers. Merge these into %USERPROFILE%\.cursor\mcp.json under "mcpServers" (back up first, add only missing keys):

{

  "playwright": { "command": "npx", "args": ["-y", "@playwright/mcp@latest"] },

  "context7": { "command": "npx", "args": ["-y", "@upstash/context7-mcp@latest"] },

  "shadcn": { "command": "npx", "args": ["-y", "shadcn@latest", "mcp"] },

  "figma": { "url": "https://mcp.figma.com/mcp" },

  "21st": { "url": "https://21st.dev/api/mcp", "headers": { "x-api-key": "PASTE_YOUR_FREE_21ST_API_KEY_HERE__get_it_at_21st.dev/mcp" } }

}

Leave the 21st key as the placeholder - I will paste my own free key.

 

STEP 4 - Tell me to type /add-plugin figma in chat myself (recommended Figma setup) and to restart Cursor.

 

STEP 5 - Only if I have a website project open (package.json exists in the workspace root):

npm install motion gsap @gsap/react lenis three @react-three/fiber @react-three/drei @lottiefiles/dotlottie-react

then run /impeccable init for this project.

 

STEP 6 - Final report: a short table of every skill, MCP server and package with OK/FAIL, plus what I must do manually (restart Cursor, enable MCP toggles in Settings > MCP, log in to Figma, add the 21st key). From now on, when I ask for a website: use design-taste-frontend + frontend-design + emil-design-eng, Lenis smooth scroll, GSAP/Motion animations, R3F for 3D, Context7 for up-to-date docs, and verify the result visually with Playwright (mobile + desktop screenshots) before saying it's done. Finish with /impeccable polish.

 

After I restart Cursor, I will do these manual steps (remind me in the report, do not skip telling me):

1. מפעילים את כרסור מחדש.

2. ב-Settings, תחת MCP, מדליקים את השרתים.

3. כותבים בצ'אט:

/add-plugin figma

ומתחברים לפיגמה.

4. ממלאים את מפתח 21st החינמי בקובץ, לא בשיחה.

 

If I then ask for a first landing page, use this prompt (only after I approve building):

תבנה לי דף נחיתה ל[שם העסק]. תשתמש ב-design-taste-frontend, frontend-design ו-emil-design-eng, Lenis לגלילה חלקה, GSAP לאנימציות ו-R3F לאלמנט תלת־ממד אחד. תבדוק עם Playwright במובייל ובדסקטופ, ובסוף תריץ /impeccable polish.

 

Constraints already in HARD RULES above still apply: never delete/reset existing config without a timestamped backup; never buy or sign up for paid plans; never put API keys in chat (leave the 21st key as the placeholder; I fill a free key from https://21st.dev/mcp myself). Ask before STEP 5 (npm install) if a project is open. Don't commit or deploy.

 

Expected output: a short table of every skill, MCP server and package with OK/FAIL; what I must do manually; stop after the report unless I ask to build a page.

 

My details:

[Is a website project open? yes/no]

[Business name, only if I also want the landing-page prompt run]

	מדביקים ב-Agent של Cursor · PowerShell בלבד · בלי מפתחות בצ׳אט

	

✓ בדיקת הצלחה

* טבלת OK/FAIL בסוף, בלי FAIL פתוח

* אחרי הפעלה מחדש: השרתים דולקים ב-Settings › MCP

* node -v מחזיר v22 ומעלה

	

  

✕ התקלה

	✓ התיקון

	node -v נמוך מ-22

	winget upgrade OpenJS.NodeJS.LTS, סוגרים ופותחים את Cursor ומריצים שוב

	שרת MCP לא מופיע

	מפעילים את Cursor מחדש ומדליקים אותו ב-Settings › MCP

	mcp.json נשבר

	משחזרים מקובץ ה-.backup- שהסקריפט יצר, ומריצים שוב

	

🛠 שלב התקנה 08.2 — Node.js + Git + פרויקט Next.js ראשון

🛠 סקריפט התקנה ל-Cursor · Windows / PowerShell

CURSOR SETUP · sf-setup-node-next

מה זה עושה: בודק מה מותקן, מתקין Node LTS ו-Git עם winget, מקים פרויקט Next.js + Tailwind ב-C:\Projects\siteforge, ומעביר את העמוד לעברית RTL.

איך מריצים: פותחים את Cursor בתיקיית הפרויקט ← צ׳אט חדש במצב Agent ← מדביקים את הפרומפט כמו שהוא ← ממלאים את ה-[סוגריים] ← מאשרים כל פקודה רק אחרי שקראת את ההסבר שלה.

	

  

📍 איפה מדביקים: Cursor ← Ctrl+I ← מצב Agent, בתוך תיקיית הפרויקט (חלופה: Claude desktop ← לשונית Code ← אותה תיקייה).

⧉ SCRIPT · sf-setup-node-next      העתק הכל ↗

	תפקיד: אתה מפתח בכיר שמלמד מתחיל מוחלט ב-Windows.

מטרה: להתקין את מה שצריך ולהקים פרויקט Next.js ראשון שרץ אצלי בתוך C:\Projects\siteforge.

שלבים:

1. בדוק ב-PowerShell אם מותקנים: node -v, npm -v, git --version. תסביר לי מה יצא.

2. מה שחסר, תתקין עם winget:

   winget install OpenJS.NodeJS.LTS

   winget install Git.Git

   ואחרי ההתקנה תבקש ממני לסגור ולפתוח מחדש את Cursor.

3. צור פרויקט בתיקייה [שם תיקייה, באנגלית ובלי רווחים]:

   npx create-next-app@latest [שם-הפרויקט] --typescript --tailwind --app --eslint --use-npm

   ותענה ברירת מחדל על כל שאלה.

4. היכנס לתיקייה, הרץ npm run dev, ותגיד לי לפתוח http://localhost:3000.

5. שנה את העמוד הראשי לעברית RTL: lang="he" dir="rtl" ב-layout, פונט Heebo מ-next/font/google, וכותרת "[כותרת]".

אילוצים:

- לפני כל פקודה, תסביר במשפט אחד מה היא עושה.

- אם יש שגיאה, תציג לי אותה, תסביר בעברית פשוטה ותתקן. אל תדלג.

- אל תתקין שום דבר שלא ביקשתי בלי לשאול.

	מדביקים ב-Agent של Cursor · PowerShell בלבד · בלי מפתחות בצ׳אט

	

✓ בדיקת הצלחה

* node -v, npm -v, git --version מחזירים מספר גרסה

* npm run dev רץ, ו-http://localhost:3000 נפתח

* כותרת עברית מימין לשמאל, בפונט Heebo

	

  

✕ התקלה

	✓ התיקון

	node is not recognized

	סוגרים ופותחים מחדש את Cursor אחרי ההתקנה (ה-PATH מתעדכן רק בחלון חדש)

	running scripts is disabled

	מריצים פעם אחת Set-ExecutionPolicy -Scope CurrentUser RemoteSigned ופותחים טרמינל חדש

	winget לא קיים

	מעדכנים את "App Installer" מ-Microsoft Store, או מורידים Node LTS מ-nodejs.org

	Port 3000 is in use

	סוגרים טרמינל ישן שמריץ npm run dev, או פותחים את הפורט ש-Next מציע

	

נפתחים לניסיון: practice-ai-07-save-fix-prelaunch (שמירה ותיקון בשפה פשוטה)

	

