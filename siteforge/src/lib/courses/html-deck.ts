import type { CourseId } from "./types";

/** Static HTML map+lesson decks under /academy/{id}/course/ */
export const HTML_DECK_COURSES = [
  "claude",
  "chatgpt",
  "claude-code",
  "gemini",
] as const satisfies readonly CourseId[];

export type HtmlDeckCourseId = (typeof HTML_DECK_COURSES)[number];

export function isHtmlDeckCourse(id: string): id is HtmlDeckCourseId {
  return (HTML_DECK_COURSES as readonly string[]).includes(id);
}

export const HTML_DECK_FIRST_STAGE: Record<HtmlDeckCourseId, string> = {
  claude: "CLA-001",
  chatgpt: "GPT-001",
  "claude-code": "CC-001",
  gemini: "GEM-001",
};
