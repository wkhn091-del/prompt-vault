import type { ReactNode } from "react";

/**
 * Isolate Latin / ASCII product-name runs so Hebrew RTL titles don't scramble
 * English words, numbers next to them, or parentheses (e.g. "Claude Code",
 * "DeepSeek (dsh-superagent)").
 */
const LTR_RUN =
  /[A-Za-z0-9](?:[A-Za-z0-9._+\-/²]*|(?:,\s*|\s+)(?=[A-Za-z0-9]))*(?:\s*\([A-Za-z0-9._+\-/\s]+\))?/g;

export function MixedBidiText({ text }: { text: string }): ReactNode {
  const nodes: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  LTR_RUN.lastIndex = 0;
  while ((match = LTR_RUN.exec(text)) !== null) {
    if (match.index > last) {
      nodes.push(text.slice(last, match.index));
    }
    nodes.push(
      <bdi key={`${match.index}-${match[0]}`} dir="ltr">
        {match[0]}
      </bdi>,
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) {
    nodes.push(text.slice(last));
  }
  return nodes.length > 0 ? nodes : text;
}
