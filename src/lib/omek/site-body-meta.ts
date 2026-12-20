import "server-only";
import { ACADEMY_COURSES } from "@/lib/sites-library";
import { hasSiteBody, isCopyableScript } from "@/lib/sites-bodies";

/**
 * Flags for /websites (server-side): which steps have a copyable script (2)
 * or only a short note (1). Sent to the browser instead of the texts.
 */
export function getSiteBodyMeta(): Record<string, 1 | 2> {
  const out: Record<string, 1 | 2> = {};
  for (const c of ACADEMY_COURSES) {
    for (const s of c.steps) {
      if (out[s.id]) continue;
      if (isCopyableScript(s.id)) out[s.id] = 2;
      else if (hasSiteBody(s.id)) out[s.id] = 1;
    }
  }
  return out;
}
