import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

/**
 * AES-256-GCM for users' own API keys. The secret lives only in the
 * OMEK_KEY_ENCRYPTION_SECRET env var (any long random string).
 */
function secretKey(): Buffer | null {
  const raw = process.env.OMEK_KEY_ENCRYPTION_SECRET?.trim();
  if (!raw || raw.length < 24) return null;
  return createHash("sha256").update(`omek-ai-keys:${raw}`).digest();
}

export function canEncrypt(): boolean {
  return secretKey() !== null;
}

export function encryptSecret(plain: string): string {
  const key = secretKey();
  if (!key) throw new Error("encryption-not-configured");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${Buffer.concat([iv, tag, ct]).toString("base64")}`;
}

export function decryptSecret(stored: string): string | null {
  const key = secretKey();
  if (!key || !stored.startsWith("v1:")) return null;
  try {
    const buf = Buffer.from(stored.slice(3), "base64");
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const ct = buf.subarray(28);
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Short one-way fingerprint, to tell keys apart without storing them in the clear. */
export function fingerprint(plain: string): string {
  return createHash("sha256").update(`omek-ai-fp:${plain}`).digest("hex").slice(0, 16);
}
