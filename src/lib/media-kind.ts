import type { MediaType } from "@/lib/types";

/** True only for real video — never because the URL is `/api/.../media`. */
export function isVideoMedia(
  mediaUrl?: string | null,
  mediaType?: MediaType | null,
): boolean {
  if (mediaType === "video") return true;
  if (mediaType === "image" || mediaType === "live_preview") return false;
  if (!mediaUrl) return false;
  return /\.(mp4|webm|mov)(\?|#|$)/i.test(mediaUrl);
}
