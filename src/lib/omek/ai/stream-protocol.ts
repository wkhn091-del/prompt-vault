/**
 * The chat routes stream plain text. Thought summaries travel in the same
 * stream, each chunk wrapped in these control characters, so the client can
 * show them apart from the answer.
 */
export const THOUGHT_OPEN = "\u0002";
export const THOUGHT_CLOSE = "\u0003";

/** Splits a raw stream into the visible answer and the thinking text. */
export function splitThoughts(raw: string): { answer: string; thoughts: string; thinking: boolean } {
  let answer = "";
  let thoughts = "";
  let i = 0;
  let thinking = false;
  while (i < raw.length) {
    const open = raw.indexOf(THOUGHT_OPEN, i);
    if (open < 0) {
      answer += raw.slice(i);
      break;
    }
    answer += raw.slice(i, open);
    const close = raw.indexOf(THOUGHT_CLOSE, open + 1);
    if (close < 0) {
      thoughts += raw.slice(open + 1);
      thinking = true;
      break;
    }
    thoughts += raw.slice(open + 1, close);
    i = close + 1;
  }
  return { answer, thoughts, thinking };
}
