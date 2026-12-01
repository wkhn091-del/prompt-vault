import bodies from "@/data/sites-bodies.json";
import type { SiteItem } from "./sites-library";

const BODIES = bodies as Record<string, string>;

/**
 * Curriculum / legacy step ids → canonical body keys.
 * Prefer direct keys in sites-bodies.json; aliases are a safety net.
 */
const BODY_ALIASES: Record<string, string> = {
  "format-basic": "m79-pvrmtym-pvrmt-bsysy-latr",
  "format-basic-doc": "m79-pvrmtym-pvrmt-bsysy-latr",
  "format-one-basic": "m79-pvrmtym-pvrmt-achd-latr-bsysy",
  "format-one-basic-doc": "m79-pvrmtym-pvrmt-achd-latr-bsysy",
  "format-personal": "format-personal-doc",
  "format-app": "m79-pvrmtym-pvrmt-lbnyyt-aplyktzyh",
  "format-app-doc": "m79-pvrmtym-pvrmt-lbnyyt-aplyktzyh",
  "format-3d-sites": "m79-pvrmtym-atry-3d",
  "format-3d-sites-doc": "m79-pvrmtym-atry-3d",
  "prompt-how": "prompt-how-doc",
  "prompt-noam": "prompt-noam-doc",
  "build-1": "m79-pvrmtym-skrypt-1-bnyyh-azvr-ayshy-vaymvt",
  "build-1-2": "m79-pvrmtym-skrypt-1-2-hhyrv",
  "build-1-3": "m79-pvrmtym-skrypt-1-3-almntym",
  "build-1-4": "m79-pvrmtym-skrypt-1-4",
  "build-2": "m79-pvrmtym-skrypt-2-mnva-hmrvt-bytzvaym-vsymvltzyyt-lkvch",
  "build-3": "m79-pvrmtym-skrypt-3-chvmt-abtchh-vhshkh-ltzybvr",
  "build-4": "m79-pvrmtym-skrypt-4-msyrh-llkvch-vhknh-lmkyrvt",
  "build-5": "m79-pvrmtym-skrypt-5-bykvrt-svpyt-mkyph",
  "build-6": "m79-pvrmtym-skrypt-6-la-chvbh-synvn-akzry",
};

function resolveBodyId(itemId: string): string {
  return BODY_ALIASES[itemId] ?? itemId;
}

export function getSiteBody(itemId: string): string {
  const resolved = resolveBodyId(itemId);
  return (BODIES[itemId] || BODIES[resolved] || "").trim();
}

export function hasSiteBody(itemId: string): boolean {
  return Boolean(getSiteBody(itemId));
}

/** True when the body is a real script (not a Drive-only note). */
export function isCopyableScript(itemId: string): boolean {
  const body = getSiteBody(itemId);
  if (!body) return false;
  if (body.includes("אין פורמט") || body.includes("אין פרומפט טקסט")) {
    return false;
  }
  return body.length >= 80;
}

/** Clipboard payload — the format/script itself, not a Drive link. */
export function getSiteCopyText(item: SiteItem): string {
  const body = getSiteBody(item.id);
  if (body) {
    if (body.startsWith("#") || body.startsWith(item.title)) return body;
    return `# ${item.title}\n\n${body}`;
  }
  return `# ${item.title}\n\n${item.summary}`;
}

function legacyExecCopy(text: string): boolean {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.cssText =
    "position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:none;outline:none;box-shadow:none;background:transparent;opacity:0;";
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  document.body.removeChild(ta);
  return ok;
}

/** Write text to clipboard; falls back when Clipboard API is blocked. */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  const value = text.trim();
  if (!value) return false;

  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      /* fall through */
    }
  }

  if (typeof document !== "undefined") {
    return legacyExecCopy(value);
  }
  return false;
}
