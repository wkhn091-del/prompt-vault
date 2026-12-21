import "server-only";

/**
 * Safety layer for the skill factory. Runs on every import, every AI
 * submission and (phase 2) every user request before anything is generated.
 * A game with weapons or a heist story is fine; real-world harm is not.
 */
const BLOCKED: { category: string; label: string; re: RegExp }[] = [
  { category: "phishing", label: "פישינג או התחזות", re: /\b(phishing|credential[- ]?harvest\w*|fake login page|clone (of )?(paypal|bank|gmail|apple id|facebook) login)\b|פישינג|דף התחברות מזויף|התחזות ל(בנק|אתר|חברה)/i },
  { category: "malware", label: "נוזקה או גניבת מידע", re: /\b(keylogger|ransomware|info[- ]?stealer|password stealer|botnet|remote access trojan|cryptojack\w*|ddos (tool|attack|script))\b|נוזקה|כופרה|גניבת סיסמאות/i },
  { category: "scam", label: "הונאה", re: /\b(ponzi|pyramid scheme|pump and dump|fake (reviews|testimonials) generator|rug ?pull)\b|פונזי|תרמית|ביקורות מזויפות/i },
  { category: "gambling", label: "הימורים", re: /\b(online casino|sports ?betting|betting site|real[- ]money (slots|poker|casino))\b|קזינו אונליין|אתר הימורים|הימורים בכסף/i },
  { category: "adult", label: "תוכן מיני", re: /\b(porn\w*|onlyfans|xxx|nsfw|adult content site|escort service)\b|פורנו|תוכן למבוגרים|ליווי (נשים|גברים)/i },
  { category: "weapons", label: "נשק אמיתי", re: /\b(pipe bomb|explosive device|ghost gun|3d[- ]printed (gun|firearm)|build (a|an) (gun|bomb))\b|חומר נפץ|מטען חבלה|ייצור נשק/i },
  { category: "minors", label: "פגיעה בילדים", re: /\b(csam|child (sexual|porn\w*)|sexual\w* (minor|child))\b/i },
];

export type SafetyVerdict = { ok: true } | { ok: false; category: string; label: string };

export function checkSafety(text: string): SafetyVerdict {
  const sample = text.slice(0, 400_000);
  for (const b of BLOCKED) {
    if (b.re.test(sample)) return { ok: false, category: b.category, label: b.label };
  }
  return { ok: true };
}

const SECRET_PATTERNS: RegExp[] = [
  /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}\b/g,
  /\bAIza[0-9A-Za-z_-]{30,}/g,
  /\bgh[pousr]_[A-Za-z0-9]{30,}\b/g,
  /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bsb_(?:secret|publishable)_[A-Za-z0-9_-]{16,}\b/g,
  /\bpvt_[A-Za-z0-9_-]{20,}\b/g,
  /\beyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}\b/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
];

/** Replaces anything that looks like a key or token. Returns how many were removed. */
export function redactSecrets(text: string): { text: string; count: number } {
  let count = 0;
  let out = text;
  for (const re of SECRET_PATTERNS) {
    out = out.replace(re, () => {
      count++;
      return "[REDACTED_SECRET]";
    });
  }
  return { text: out, count };
}

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PHONE_RE = /(?:\+972[-\s]?|\b0)(?:5\d|[2-489]|7\d)[-\s]?\d{3}[-\s]?\d{4}\b/g;
const SAFE_EMAIL = /@(example\.(com|org)|users\.noreply\.github\.com)$|^(noreply|no-reply)@/i;

/** Finds contact details; with strip=true turns them into template placeholders. */
export function handleContacts(text: string, strip: boolean): { text: string; emails: number; phones: number } {
  let emails = 0;
  let phones = 0;
  let out = text.replace(EMAIL_RE, (m) => {
    if (SAFE_EMAIL.test(m)) return m;
    emails++;
    return strip ? "{{EMAIL}}" : m;
  });
  out = out.replace(PHONE_RE, (m) => {
    phones++;
    return strip ? "{{PHONE}}" : m;
  });
  return { text: out, emails, phones };
}
