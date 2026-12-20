import "server-only";
import { createHash, randomBytes } from "crypto";

/** Human-friendly code: OMEK-XXXX-XXXX (no 0/O/1/I). Stored only as a hash. */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateAccessCode(): string {
  const bytes = randomBytes(8);
  const chars = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]);
  return `OMEK-${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}`;
}

export function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export function hashCode(raw: string): string {
  return createHash("sha256").update(`omek-code:${normalizeCode(raw)}`).digest("hex");
}
