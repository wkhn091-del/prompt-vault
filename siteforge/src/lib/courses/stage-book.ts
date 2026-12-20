import fs from "fs";
import path from "path";
import type { CourseId } from "./types";

export type StageBook = {
  courseId: CourseId;
  stageId: string;
  title: string;
  markdown: string;
  /** Designed HTML book (Claude HTML) — preferred over markdown when set. */
  htmlUrl?: string;
};

function bookFile(courseId: CourseId, stageId: string): string {
  return path.join(
    process.cwd(),
    "content",
    "book",
    courseId,
    `${stageId}.md`,
  );
}

/** Map course stage id → ASCII html filename stem (st-34א → st-34a, st-B1 → st-b1). */
function stageIdToHtmlStem(stageId: string): string {
  return stageId
    .replace(/א$/u, "a")
    .replace(/ב$/u, "b")
    .replace(/ג$/u, "c")
    .replace(/^st-B/i, "st-b");
}

function bookHtmlDir(courseId: CourseId): string | null {
  if (courseId === "sites" || courseId === "agents") return courseId;
  return null;
}

/** Per-stage designed HTML under public/academy/book/{sites|agents}/st-*.html */
export function stageBookHtmlUrl(
  courseId: CourseId,
  stageId: string,
): string | null {
  const dir = bookHtmlDir(courseId);
  if (!dir) return null;
  const stem = stageIdToHtmlStem(stageId);
  const file = path.join(
    process.cwd(),
    "public",
    "academy",
    "book",
    dir,
    `${stem}.html`,
  );
  if (!fs.existsSync(file)) return null;
  return `/academy/book/${dir}/${stem}.html`;
}

export function loadStageBook(
  courseId: CourseId,
  stageId: string,
): StageBook | null {
  const htmlUrl = stageBookHtmlUrl(courseId, stageId);
  const file = bookFile(courseId, stageId);
  const hasMd = fs.existsSync(file);
  if (!htmlUrl && !hasMd) return null;

  const markdown = hasMd ? fs.readFileSync(file, "utf8") : "";
  const titleMatch = markdown.match(/^#\s+(.+)$/m);
  return {
    courseId,
    stageId,
    title: titleMatch?.[1]?.trim() || stageId,
    markdown,
    htmlUrl: htmlUrl ?? undefined,
  };
}

export type StageHtmlEmbed = {
  /** CSS from the designed book (no iframe). */
  styles: string;
  /** Article + quiz mount — inject into the page (natural scroll). */
  html: string;
};

/** Load designed HTML for inline embed (no iframe → no inner scrollbar). */
export function loadStageHtmlEmbed(
  courseId: CourseId,
  stageId: string,
  opts?: { /** Lesson page already has StageQuiz — drop duplicate HTML MCQ. */ stripQuiz?: boolean },
): StageHtmlEmbed | null {
  const dir = bookHtmlDir(courseId);
  if (!dir) return null;
  const stem = stageIdToHtmlStem(stageId);
  const file = path.join(
    process.cwd(),
    "public",
    "academy",
    "book",
    dir,
    `${stem}.html`,
  );
  if (!fs.existsSync(file)) return null;
  const raw = fs.readFileSync(file, "utf8");
  const styles = [...raw.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)]
    .map((m) => m[1])
    .join("\n");
  let article =
    raw.match(/<article\s+class="stage"[\s\S]*?<\/article>/i)?.[0] ?? "";
  if (!article) return null;
  if (opts?.stripQuiz) {
    article = article
      .replace(/<div\s+class="mcq-host"[\s\S]*?<\/div>/gi, "")
      .replace(/<div\s+class="mcq"[^>]*>[\s\S]*?<\/div>/gi, "");
    // Agents book: nested .quiz block — cut from quiz/heading to </article>
    const quizAt = article.search(
      /(?:<h3[^>]*>[\s\S]*?חידון[\s\S]*?<\/h3>\s*)?<div\s+class="quiz"/i,
    );
    if (quizAt >= 0) {
      const closeArt = article.lastIndexOf("</article>");
      article =
        article.slice(0, quizAt) +
        (closeArt >= 0 ? article.slice(closeArt) : "");
    }
  }
  const toast = `<div id="toast" class="toast" aria-live="polite"></div>`;
  return {
    styles: scopeStageBookCss(styles),
    html: `${article}\n${toast}`,
  };
}

/** Drop legacy markdown book blocks when the designed HTML book is shown. */
export function stripLegacyBookSections(bodyMd: string): string {
  return bodyMd
    // All ◆ book / glossary / explanation until mission or scripts
    .replace(/### ◆[\s\S]*?(?=\n### (?:▲|⧉|◎|🏅)|$)/g, "")
    .replace(/^`[^`\n]+`\s*\n+/m, "")
    .replace(/^\*\*מטרה:\*\*[^\n]*\n+/m, "")
    .replace(
      /\n*#### (?:מילון למתחילים|מה לומדים כאן|איך עושים ביד|לפני החידון)[\s\S]*?(?=\n### |\Z)/g,
      "\n",
    )
    .replace(/\n*\*\*למה השלב הזה קיים:\*\*[\s\S]*?(?=\n### |\Z)/g, "\n")
    .replace(/\n*\*\*במילים פשוטות:\*\*[^\n]*\n+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Scope designed-book CSS under .sf-html-book (no global body/html bleed). */
export function scopeStageBookCss(styles: string): string {
  const rewritten = styles
    .replace(/:root\s*\{/g, ":scope{")
    .replace(/\bhtml\s*\{/g, ":scope{")
    // body margin:0 would stick the column to the RTL start (right) — drop margin
    .replace(/\bbody\s*\{([^}]*)\}/gi, (_m, body) => {
      const cleaned = String(body)
        .replace(/\bmargin\s*:[^;]+;?/gi, "")
        .replace(/\bwidth\s*:[^;]+;?/gi, "")
        .replace(/\bmax-width\s*:[^;]+;?/gi, "")
        // drop solo-page phone column + body grid (rail lives in full HTML only)
        .replace(/\bdisplay\s*:\s*grid\b[^;]*;?/gi, "")
        .replace(/\bgrid-template-columns\s*:[^;]+;?/gi, "");
      return `:scope{${cleaned}}`;
    })
    // don't let book `main{}` / stage-solo caps target the app shell <main>
    .replace(/\bmain(?:\.stage-solo)?\s*\{[^}]*\}/gi, "")
    // phone-only stage padding must not win on wide desktops via leftover rules
    .replace(/main\.stage-solo\{[^}]*\}/gi, "");
  return `@scope (.sf-html-book) {\n${rewritten}\n}`;
}

export function listStageBookIds(courseId: CourseId): string[] {
  const ids = new Set<string>();
  const mdDir = path.join(process.cwd(), "content", "book", courseId);
  if (fs.existsSync(mdDir)) {
    for (const f of fs.readdirSync(mdDir)) {
      if (f.endsWith(".md")) ids.add(f.replace(/\.md$/, ""));
    }
  }
  if (courseId === "sites" || courseId === "agents") {
    const htmlDir = path.join(
      process.cwd(),
      "public",
      "academy",
      "book",
      courseId,
    );
    if (fs.existsSync(htmlDir)) {
      const stemToId: Record<string, string> = {
        "st-34a": "st-34א",
        "st-37a": "st-37א",
        "st-37b": "st-37ב",
        "st-37c": "st-37ג",
        "st-b1": "st-B1",
        "st-b2": "st-B2",
      };
      for (const f of fs.readdirSync(htmlDir)) {
        if (!f.endsWith(".html")) continue;
        const stem = f.replace(/\.html$/, "");
        ids.add(stemToId[stem] ?? stem);
      }
    }
  }
  return [...ids];
}

/** Pull the leading glossary block from book markdown for the lesson panel. */
export function extractGlossaryPreview(markdown: string): string {
  const m = markdown.match(
    /## מילון למתחילים[\s\S]*?(?=\n## לפני החידון|\n## ההסבר המלא|\n## (?!מילון)|\Z)/,
  );
  return (m?.[0] || "").trim();
}

/** Quiz-aligned teaching block from the stage book (shown above the quiz). */
export function extractQuizPrep(markdown: string): string {
  const m = markdown.match(
    /## לפני החידון[\s\S]*?(?=\n## ההסבר המלא|\n## (?!לפני)|\Z)/,
  );
  return (m?.[0] || "").trim();
}

/** Quiz panel: glossary only (no answer spoilers / duplicate prep). */
export function extractQuizPrepPanel(markdown: string): string {
  return extractGlossaryPreview(markdown);
}

/** Remove injected glossary from lesson body when the panel already shows it. */
export function stripGlossaryFromBody(bodyMd: string): string {
  return bodyMd
    .replace(
      /\n*#### מילון למתחילים[\s\S]*?(?=\n#{1,4} |\n\*\*למה|\n---|\Z)/,
      "\n",
    )
    .replace(
      /\n*#### לפני החידון[\s\S]*?(?=\n#{1,4} |\n\*\*למה|\n---|\Z)/,
      "\n",
    )
    .replace(/\n{3,}/g, "\n\n");
}
