import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Private bucket for videos the studio uploads to learn from (created by the factory migration). */
export const VIDEO_BUCKET = "omek-videos";
export const VIDEO_MAX_BYTES = 500 * 1024 * 1024;
export const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"] as const;

const BASE = "https://generativelanguage.googleapis.com";

/** A public YouTube watch/short/share link, normalised; null for anything else. */
export function youtubeUrl(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^www\.|^m\./, "");
  let id: string | null = null;
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0] || null;
  else if (host === "youtube.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v");
    else {
      const m = u.pathname.match(/^\/(shorts|embed|live)\/([\w-]{6,20})/);
      id = m?.[2] ?? null;
    }
  }
  if (!id || !/^[\w-]{6,20}$/.test(id)) return null;
  return `https://www.youtube.com/watch?v=${id}`;
}

/** Path inside the bucket for one admin upload: <userId>/<time>-<safe name>. */
export function videoPath(userId: string, name: string): string {
  const ext = (name.match(/\.(mp4|mov|webm)$/i)?.[1] ?? "mp4").toLowerCase();
  const base = name.replace(/\.[a-z0-9]+$/i, "").replace(/[^\w-]+/g, "-").replace(/-+/g, "-").slice(0, 40) || "video";
  return `${userId}/${Date.now()}-${base}.${ext}`;
}

export async function signedVideoUpload(db: SupabaseClient, userId: string, name: string) {
  const path = videoPath(userId, name);
  const { data, error } = await db.storage.from(VIDEO_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { ok: false as const, error: "האחסון לסרטונים עוד לא הוגדר (צריך להריץ את המיגרציה של המפעל)." };
  return { ok: true as const, path: data.path, signedUrl: data.signedUrl };
}

export type GeminiFile = { name: string; uri: string; mimeType: string };

/**
 * Moves an uploaded video from the private bucket into the Gemini Files API
 * (resumable upload), waits until it is ready, and removes it from the bucket.
 * The Gemini copy expires on its own after 48 hours; we also delete it after use.
 */
export async function videoToGemini(
  db: SupabaseClient,
  key: string,
  path: string,
  signal?: AbortSignal,
): Promise<{ ok: true; file: GeminiFile } | { ok: false; error: string }> {
  if (!path || path.includes("..")) return { ok: false, error: "נתיב לא תקין" };
  const { data: blob, error } = await db.storage.from(VIDEO_BUCKET).download(path);
  if (error || !blob) return { ok: false, error: "הסרטון לא נמצא באחסון. נסו להעלות שוב." };
  if (blob.size > VIDEO_MAX_BYTES) return { ok: false, error: "הסרטון גדול מדי (עד 500MB)." };
  const mime = (VIDEO_TYPES as readonly string[]).includes(blob.type) ? blob.type : path.endsWith(".mov") ? "video/quicktime" : path.endsWith(".webm") ? "video/webm" : "video/mp4";

  try {
    const start = await fetch(`${BASE}/upload/v1beta/files`, {
      method: "POST",
      headers: {
        "x-goog-api-key": key,
        "X-Goog-Upload-Protocol": "resumable",
        "X-Goog-Upload-Command": "start",
        "X-Goog-Upload-Header-Content-Length": String(blob.size),
        "X-Goog-Upload-Header-Content-Type": mime,
        "content-type": "application/json",
      },
      body: JSON.stringify({ file: { display_name: path.split("/").pop() } }),
      signal,
    });
    const uploadUrl = start.headers.get("x-goog-upload-url");
    if (!start.ok || !uploadUrl) return { ok: false, error: start.status === 400 || start.status === 403 ? "מפתח ה-Gemini לא מאפשר העלאת קבצים." : "לא הצלחתי להעביר את הסרטון ל-Gemini." };

    const up = await fetch(uploadUrl, {
      method: "POST",
      headers: { "X-Goog-Upload-Offset": "0", "X-Goog-Upload-Command": "upload, finalize", "content-length": String(blob.size) },
      body: blob,
      signal,
    });
    const body = (await up.json().catch(() => ({}))) as { file?: { name?: string; uri?: string; state?: string; mimeType?: string } };
    if (!up.ok || !body.file?.name || !body.file.uri) return { ok: false, error: "ההעלאה ל-Gemini נכשלה." };

    // Videos are processed before they can be used: poll until ACTIVE (up to ~3 minutes).
    let state = body.file.state ?? "PROCESSING";
    for (let i = 0; state === "PROCESSING" && i < 60; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      if (signal?.aborted) return { ok: false, error: "בוטל" };
      const s = await fetch(`${BASE}/v1beta/${body.file.name}`, { headers: { "x-goog-api-key": key }, signal });
      const j = (await s.json().catch(() => ({}))) as { state?: string };
      state = j.state ?? state;
    }
    if (state !== "ACTIVE") return { ok: false, error: "Gemini לא סיים לעבד את הסרטון. נסו סרטון קצר יותר." };
    return { ok: true, file: { name: body.file.name, uri: body.file.uri, mimeType: body.file.mimeType || mime } };
  } catch {
    return { ok: false, error: "לא הצלחתי להעביר את הסרטון ל-Gemini." };
  } finally {
    await db.storage.from(VIDEO_BUCKET).remove([path]).catch(() => undefined);
  }
}

export async function deleteGeminiFile(key: string, name: string) {
  await fetch(`${BASE}/v1beta/${name}`, { method: "DELETE", headers: { "x-goog-api-key": key } }).catch(() => undefined);
}
