/** Friendly Hebrew labels for bare tool URLs in lesson RESOURCES. */

export type ResourceInfo = { name: string; why: string };

const BY_HOST: Record<string, ResourceInfo> = {
  "www.loom.com": {
    name: "Loom",
    why: "הקלטת מסך קצרה (וידאו) לשליחה ללקוח או למנטור",
  },
  "loom.com": {
    name: "Loom",
    why: "הקלטת מסך קצרה (וידאו) לשליחה ללקוח או למנטור",
  },
  "www.bitwarden.com": {
    name: "Bitwarden",
    why: "מנהל סיסמאות — שומרים שם סיסמאות ומפתחות, לא בפתק ולא בצ׳אט",
  },
  "bitwarden.com": {
    name: "Bitwarden",
    why: "מנהל סיסמאות — שומרים שם סיסמאות ומפתחות, לא בפתק ולא בצ׳אט",
  },
  "nextjs.org": { name: "Next.js", why: "תיעוד המסגרת לבניית האתר" },
  "www.nextjs.org": { name: "Next.js", why: "תיעוד המסגרת לבניית האתר" },
  "vercel.com": { name: "Vercel", why: "פריסת האתר לאוויר (Hosting)" },
  "www.vercel.com": { name: "Vercel", why: "פריסת האתר לאוויר (Hosting)" },
  "fonts.google.com": { name: "Google Fonts", why: "בחירת פונטים לאתר" },
  "claude.ai": { name: "Claude", why: "צ׳אט AI לתכנון ולכתיבת פרומפטים" },
  "chatgpt.com": { name: "ChatGPT", why: "צ׳אט AI לתכנון ולכתיבת פרומפטים" },
  "www.chatgpt.com": { name: "ChatGPT", why: "צ׳אט AI לתכנון ולכתיבת פרומפטים" },
  "cursor.com": { name: "Cursor", why: "סביבת העבודה שבה בונים את האתר" },
  "www.cursor.com": { name: "Cursor", why: "סביבת העבודה שבה בונים את האתר" },
  "www.pexels.com": { name: "Pexels", why: "תמונות מאגר חינמיות להמחשה" },
  "unsplash.com": { name: "Unsplash", why: "תמונות מאגר חינמיות להמחשה" },
  "www.unsplash.com": { name: "Unsplash", why: "תמונות מאגר חינמיות להמחשה" },
  "www.canva.com": { name: "Canva", why: "עיצוב מהיר לתמונות / מצגות" },
  "zoom.us": { name: "Zoom", why: "פגישות וידאו עם לקוחות" },
  "www.zoom.us": { name: "Zoom", why: "פגישות וידאו עם לקוחות" },
  "nodejs.org": { name: "Node.js", why: "התקנת מנוע הריצה לפרויקט" },
  "git-scm.com": { name: "Git", why: "שמירת גרסאות קוד" },
  "github.com": { name: "GitHub", why: "אחסון הקוד בענן" },
  "www.github.com": { name: "GitHub", why: "אחסון הקוד בענן" },
  "apify.com": { name: "Apify", why: "איסוף נתונים מגוגל מפות / אתרים" },
  "www.apify.com": { name: "Apify", why: "איסוף נתונים מגוגל מפות / אתרים" },
  "www.google.com": { name: "Google", why: "כלי Google (מפות / חיפוש)" },
  "maps.google.com": { name: "Google Maps", why: "חיפוש עסקים מקומיים" },
  "www.facebook.com": {
    name: "Facebook Ads Library",
    why: "ספריית מודעות — למצוא עסקים שכבר מפרסמים",
  },
  "pagespeed.web.dev": {
    name: "PageSpeed Insights",
    why: "בדיקת מהירות האתר במובייל",
  },
  "web.dev": { name: "web.dev", why: "מדריכי ביצועים ונגישות של Google" },
  "developers.google.com": {
    name: "Google Developers",
    why: "תיעוד רשמי של Google (Search / Maps)",
  },
  "support.google.com": {
    name: "תמיכת Google",
    why: "מדריכי עזרה רשמיים של Google",
  },
  "wa.me": { name: "WhatsApp Link", why: "קישור שפותח צ׳אט וואטסאפ עם הודעה" },
  "create.wa.link": {
    name: "wa.link",
    why: "יצירת קישור וואטסאפ מקוצר",
  },
  "ui.shadcn.com": { name: "shadcn/ui", why: "רכיבי UI מוכנים לאתר" },
  "21st.dev": { name: "21st.dev", why: "ספריית רכיבים ודוגמאות UI" },
  "land-book.com": { name: "Land-book", why: "השראה לדפי נחיתה" },
  "www.awwwards.com": { name: "Awwwards", why: "השראה לאתרים ברמה גבוהה" },
  "www.lapa.ninja": { name: "Lapa Ninja", why: "השראה לדפי נחיתה" },
  "www.nngroup.com": {
    name: "Nielsen Norman Group",
    why: "מאמרי UX על המרות ושימושיות",
  },
  "www.w3.org": { name: "W3C", why: "תקני נגישות ורשת" },
  "www.kolzchut.org.il": {
    name: "כל זכות",
    why: "מידע על זכויות וחובות בישראל (לא ייעוץ משפטי)",
  },
  "myaccount.google.com": {
    name: "חשבון Google",
    why: "הגדרות אבטחה ו־2FA בחשבון Google",
  },
  "calendar.google.com": {
    name: "Google Calendar",
    why: "יומן לפגישות וללוח זמנים",
  },
  "chromewebstore.google.com": {
    name: "Chrome Web Store",
    why: "התקנת תוספי דפדפן (למשל Instant Data Scraper)",
  },
  "mixkit.co": { name: "Mixkit", why: "וידאו וסאונד חינמיים להמחשה" },
  "www.mixkit.co": { name: "Mixkit", why: "וידאו וסאונד חינמיים להמחשה" },
  "learn.microsoft.com": {
    name: "Microsoft Learn",
    why: "מדריכי Windows / PowerShell",
  },
};

export function resourceInfoForUrl(href: string): ResourceInfo | null {
  try {
    const host = new URL(href).hostname.toLowerCase().replace(/^www\./, "");
    const withWww = `www.${host}`;
    return BY_HOST[host] ?? BY_HOST[withWww] ?? BY_HOST[`www.${host}`] ?? null;
  } catch {
    return null;
  }
}

export function labelForResourceUrl(href: string): string {
  const info = resourceInfoForUrl(href);
  if (!info) {
    try {
      return new URL(href).hostname.replace(/^www\./, "");
    } catch {
      return href;
    }
  }
  return `${info.name} — ${info.why}`;
}

/**
 * Turn bare RESOURCES URL lists into labeled Hebrew bullets.
 * Leaves already-labeled lines alone.
 */
export function enrichResourcesSection(bodyMd: string): string {
  return bodyMd.replace(
    /(`RESOURCES`)\s*\n([\s\S]*?)(?=\n### |\n---\s*$|$)/g,
    (_full, head: string, block: string) => {
      const lines = block.split("\n");
      const out: string[] = [
        "### כלים לשימוש בשלב",
        "",
        "קישורים מועילים לשלב הזה — לחצו ופתחו בטאב חדש:",
        "",
      ];
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed === "- —" || trimmed === "—") continue;
        // Bare URL line (or several ·-separated) → Hebrew label, never raw-only
        const urls = trimmed.match(/https?:\/\/[^\s)\]>"'·]+/gi);
        if (urls && urls.length > 0) {
          const rest = trimmed
            .replace(/^[-*]\s*/, "")
            .replace(/https?:\/\/[^\s)\]>"'·]+/gi, "")
            .replace(/[·|,]/g, "")
            .trim();
          if (!rest || rest.length < 3) {
            for (const raw of urls) {
              const url = raw.replace(/[.,;:!?)]+$/, "");
              const info = resourceInfoForUrl(url);
              if (info) {
                out.push(`- **${info.name}** — ${info.why}: ${url}`);
              } else {
                try {
                  const host = new URL(url).hostname.replace(/^www\./, "");
                  out.push(`- **${host}** — כלי לשלב הזה: ${url}`);
                } catch {
                  out.push(`- כלי לשלב הזה: ${url}`);
                }
              }
            }
            continue;
          }
        }
        // Already labeled but still has a URL — keep as-is
        out.push(line);
      }
      out.push("");
      return out.join("\n");
    },
  );
}
