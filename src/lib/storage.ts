import { createHash } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

const EXT_FROM_TYPE: Record<string, string> = {
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/avif": ".avif",
};

const ALLOWED_MIME = new Set(Object.keys(EXT_FROM_TYPE));
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const MAX_VIDEO_BYTES = 80 * 1024 * 1024;

function extensionFromUrl(url: string): string {
  const clean = url.split("?")[0]?.split("#")[0] ?? url;
  const match = clean.match(/\.(mp4|webm|mov|png|jpe?g|webp|gif|avif)$/i);
  if (!match) return "";
  const ext = match[1].toLowerCase();
  return ext === "jpeg" ? ".jpg" : `.${ext}`;
}

export type UploadedMedia = {
  publicUrl: string;
  mediaType: "video" | "image";
  path: string;
};

/**
 * Fetch remote media on the server and upload into the Supabase `previews` bucket.
 */
export async function mirrorToSupabase(
  supabase: SupabaseClient,
  remoteUrl: string,
): Promise<UploadedMedia | null> {
  try {
    const res = await fetch(remoteUrl, {
      signal: AbortSignal.timeout(60_000),
      headers: { "User-Agent": "PromptVault/1.0" },
    });
    if (!res.ok) return null;

    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.byteLength === 0) return null;

    const headerType =
      res.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
    const urlExt = extensionFromUrl(remoteUrl);
    const contentType =
      (ALLOWED_MIME.has(headerType) && headerType) ||
      (urlExt === ".mp4"
        ? "video/mp4"
        : urlExt === ".webm"
          ? "video/webm"
          : urlExt === ".mov"
            ? "video/quicktime"
            : urlExt === ".png"
              ? "image/png"
              : urlExt === ".jpg"
                ? "image/jpeg"
                : urlExt === ".webp"
                  ? "image/webp"
                  : urlExt === ".gif"
                    ? "image/gif"
                    : urlExt === ".avif"
                      ? "image/avif"
                      : "");
    if (!contentType || !ALLOWED_MIME.has(contentType)) {
      return null;
    }

    const ext = EXT_FROM_TYPE[contentType]!;
    const mediaType: "video" | "image" = contentType.startsWith("video/")
      ? "video"
      : "image";
    const maxBytes = mediaType === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (buffer.byteLength > maxBytes) return null;

    const hash = createHash("sha1").update(remoteUrl).digest("hex").slice(0, 20);
    const path = `${hash}${ext}`;

    const { error } = await supabase.storage.from("previews").upload(path, buffer, {
      contentType,
      upsert: true,
      cacheControl: "31536000",
    });

    if (error) {
      console.error("Supabase storage upload failed:", error.message);
      return null;
    }

    const { data } = supabase.storage.from("previews").getPublicUrl(path);
    return {
      publicUrl: data.publicUrl,
      mediaType,
      path,
    };
  } catch (err) {
    console.error("mirrorToSupabase error:", err);
    return null;
  }
}

/**
 * Prefer a short-lived signed URL for `previews` objects so the permanent
 * public path is not echoed after unlock. Falls back to the original URL
 * (external hosts / sign failure) so media never breaks for students.
 */
export async function resolveAccessMediaUrl(
  supabase: SupabaseClient,
  mediaUrl: string,
  expiresInSec = 120,
): Promise<{ url: string; signed: boolean }> {
  try {
    const m = mediaUrl.match(
      /\/storage\/v1\/object\/public\/previews\/([^?#]+)/i,
    );
    if (!m?.[1]) {
      return { url: mediaUrl, signed: false };
    }
    const path = decodeURIComponent(m[1]);
    const { data, error } = await supabase.storage
      .from("previews")
      .createSignedUrl(path, expiresInSec);
    if (error || !data?.signedUrl) {
      return { url: mediaUrl, signed: false };
    }
    return { url: data.signedUrl, signed: true };
  } catch {
    return { url: mediaUrl, signed: false };
  }
}
