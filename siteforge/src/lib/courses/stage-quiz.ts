import { enrichResourcesSection } from "./resource-labels";

export type StageQuizChoice = { letter: string; text: string };
export type StageQuizQuestion = {
  id: string;
  prompt: string;
  choices: StageQuizChoice[];
};

/** Course material hosted off-site (Drive / Docs / Slides) — keep students on this site. */
export function isBlockedExternalUrl(href: string): boolean {
  // Site-relative paths (e.g. /academy/materials/…) are our own files, never blocked.
  if (href.startsWith("/") && !href.startsWith("//")) return false;
  try {
    const u = new URL(href);
    const host = u.hostname.toLowerCase();
    return (
      host === "drive.google.com" ||
      host === "docs.google.com" ||
      host.endsWith(".googleusercontent.com")
    );
  } catch {
    return true;
  }
}

/**
 * Remove Drive/Docs/Slides URLs from lesson body.
 * Explanations and scripts must live on this site (ScriptCards + body_md).
 */
export function stripOffsiteCourseMaterial(bodyMd: string): string {
  let t = bodyMd;
  // Internal sync markers — never show to students
  t = t.replace(/<!--\s*\/?BOOK_CHAPTER\s*-->/gi, "");
  t = t.replace(/<<<\/?BOOK_CHAPTER>>>/gi, "");
  t = t.replace(/<<<END_BOOK_CHAPTER>>>/gi, "");
  t = t.replace(/<!--\s*\/?IMPORTED_GUIDE:[^>]*-->/gi, "");
  t = t.replace(/<<<END_BOOK_CHAPTER>>>|<<<BOOK_CHAPTER>>>/gi, "");
  t = t.replace(/<!--[\s\S]*?-->/g, "");
  // Internal labels — keep content, hide machine tags
  t = t.replace(/^`BOOK · FROM DESIGNED v2\.3`\s*$/gm, "");
  t = t.replace(/^`LEARN · FROM SOURCE v2\.1`\s*$/gm, "");
  t = t.replace(/^`LEARN[^\n]*`\s*$/gm, "");
  t = t.replace(/<<<END_BOOK_CHAPTER>>>|<<<BOOK_CHAPTER>>>/gi, "");
  // Mission / medal machine labels → plain Hebrew for beginners
  t = t.replace(
    /^`DO · (\d+) STEPS`\s*$/gm,
    "**מה לעשות עכשיו — $1 צעדים.** סמנו וי אחרי כל צעד.",
  );
  t = t.replace(
    /^`DO · (\d+) STEP`\s*$/gm,
    "**מה לעשות עכשיו — $1 צעד.** סמנו וי כשסיימתם.",
  );
  t = t.replace(
    />\s*\*\*✓\s*DONE_WHEN:\*\*\s*\*\*([^*]+)\*\*/g,
    "#### מתי זה נחשב גמור?\n$1",
  );
  t = t.replace(
    />\s*\*\*✓\s*DONE_WHEN:\*\*\s*([^\n]+)/g,
    "#### מתי זה נחשב גמור?\n$1",
  );
  t = t.replace(/^`MEDAL ·[^`]+`\s*$/gm, "");
  t = t.replace(/^`GATE ·[^`]+`\s*$/gm, "");
  // Exactly ## (not ### / ####) — medal / gate titles only
  t = t.replace(
    /^## (?!#)[🌱🚦🧰🎖️🏅⭐]*\s*(.+?)\s*$/gm,
    (_m, title: string) => `#### ${String(title).replace(/\*+/g, "").trim()}`,
  );
  // Safety: undo accidental ##→#### corruption of ###/#### headings
  t = t.replace(/^#### ## /gm, "#### ");
  t = t.replace(/^#### # /gm, "### ");
  t = t.replace(/\*\*מדליית המודול:\*\*/g, "**שם המדליה:**");
  t = t.replace(/\*\*התגמול \(מפת הפתיחות\):\*\*/g, "**מה זה פותח לכם:**");
  t = t.replace(
    /^### ▲ משימה — מסמנים כל צעד\s*$/gm,
    "### ▲ משימה — מה לעשות עכשיו",
  );
  t = t.replace(/^`RESOURCES · למה כל קישור`\s*$/gm, "");
  // Keep beginner plain-language lines — never strip teaching prose.
  t = t.replace(
    /בקורס של SiteForge הספר והסקריפטים הם אותו דבר:[^\n]*/g,
    "",
  );
  // Machine stage header only (not educational content)
  t = t.replace(/^`M\d+ · STAGE[^\n]*`\s*$/gm, "");
  t = t.replace(
    /\[([^\]]*)\]\((https?:\/\/(?:drive|docs)\.google\.com[^)]*)\)/gi,
    "$1",
  );
  t = t.replace(/https?:\/\/(?:drive|docs)\.google\.com[^\s)\]>"']+/gi, "");
  t = t.replace(/^[ \t]*🎞[ \t]*\*\*המצגת של[^*]*\*\*[ \t]*:?[ \t]*$/gm, "");
  t = t.replace(/^[ \t]*⧉\s*SCRIPT\s*·[^\n]*העתק הכל[^\n]*$/gim, "");
  t = t.replace(/^[ \t]*⧉\s*הטקסט המלא[^\n]*$/gim, "");
  // Old "already in the book" cross-refs — cryptic script slugs; content is on-site ScriptCards
  t = t.replace(
    /^[ \t]*⧉?\s*\*?\*?כבר מופיעים בספר במלואם:?\*?\*?[^\n]*$/gim,
    "",
  );
  t = t.replace(
    /⧉?\s*\*\*כבר מופיעים בספר במלואם:\*\*\s*[^\n]*/gi,
    "",
  );
  // Editorial notes — not for students
  t = t.replace(/\s*[—\-–]\s*\*\*חדש\*\*\s*⚑?\s*\(פער אמיתי:[^)]*\)/g, "");
  t = t.replace(/\s*\*\*חדש\*\*\s*⚑?\s*\(פער אמיתי:[^)]*\)/g, "");
  t = t.replace(/\s*\(פער אמיתי:[^)]*\)/g, "");
  t = t.replace(/^###\s*⧉\s*השלמה חדשה\s*[—\-–]\s*פער אמיתי\s*$/gm, "");
  t = t.replace(/\s*—\s*\*\*חדש\*\*\s*⚑/g, "");
  t = t.replace(/«טיוטה\s*[—\-–]\s*לאישור»\s*/g, "");
  t = t.replace(/מקור:\s*Drive של אבישי/gi, "מקור: באתר");
  t = t.replace(/מקור:\s*Drive[^·\n]*/gi, "מקור: באתר");
  t = t.replace(/מקור:\s*האקדמיה\s*\/\s*Prompt Vault/gi, "מקור: באתר");
  t = t.replace(/אין צורך בדרייב\.?/g, "");
  // Drop empty leftover Drive-only bullets / sections
  t = t.replace(/^[ \t]*[-*]\s*$/gm, "");
  t = t.replace(
    /^[ \t]*[-*]\s*(?:עם\s+)?(?:📁\s*)?\*\*[^*]+\*\*\s*:?\s*$/gm,
    "",
  );
  t = t.replace(/\s*·?\s*עם\s+📁\s*\*\*[^*]+\*\*\s*:?\s*$/gm, "");
  t = t.replace(/[ \t]+·[ \t]*(?=\n|$)/g, "");
  t = t.replace(/\n{3,}/g, "\n\n");
  return t.trim();
}

/** Strip quiz section from body so it isn't rendered twice as static text. */
export function stripQuizFromBody(bodyMd: string): string {
  return enrichResourcesSection(stripOffsiteCourseMaterial(bodyMd))
    .replace(/###\s*◎\s*חידון[\s\S]*?(?=\n---\s*$|$)/, "")
    .replace(/\n---\s*$/, "")
    .trim();
}

export function sanitizeScriptNote(note?: string): string | undefined {
  if (!note) return undefined;
  return note
    .replace(/מקור:\s*Drive של אבישי/gi, "מקור: באתר")
    .replace(/מקור:\s*Drive[^·\n]*/gi, "מקור: באתר")
    .replace(/מקור:\s*האקדמיה\s*\/\s*Prompt Vault/gi, "מקור: באתר")
    .replace(/\s·\s*$/, "")
    .trim();
}
