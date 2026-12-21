import { NextResponse } from "next/server";
import { z } from "zod";
import { NO_STORE } from "@/lib/omek/auth";
import { refundTaste } from "@/lib/omek/ai/quota";
import { openAiSession } from "@/lib/omek/ai/session";
import { generateBrandKit } from "@/lib/omek/brand/generate";
import { extractSiteDna, type SiteDna } from "@/lib/omek/factory/site-dna";
import { filesFromGithub, filesFromUrl } from "@/lib/omek/factory/site-sources";
import { getViewer } from "@/lib/omek/tiers";
import { rateLimitAsync as rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const bodySchema = z
  .object({
    description: z.string().trim().max(1200).optional(),
    url: z.string().trim().url().max(500).optional(),
  })
  .refine((b) => Boolean(b.description || b.url), "צריך תיאור קצר או קישור לאתר");

function err(status: number, code: string, message: string) {
  return NextResponse.json({ error: code, message }, { status, headers: NO_STORE });
}

/** Drafts a brand kit with the AI from a description, a live site or a GitHub repo. Not saved until the user saves it. */
export async function POST(req: Request) {
  const viewer = await getViewer(req);
  if (!viewer.signedIn || !viewer.user) return err(401, "signin", "צריך להתחבר כדי ליצור ערכת מותג");
  const userId = viewer.user.id;
  const burst = await rateLimit(`os-brand-gen:${userId}`, 6, 60_000);
  if (!burst.ok) return err(429, "slow_down", "רגע, יותר מדי בקשות בדקה.");
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err(400, "invalid", parsed.error.issues[0]?.message || "נתונים לא תקינים");
  const { description, url } = parsed.data;

  let site: SiteDna | undefined;
  if (url) {
    try {
      const gh = url.match(/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)/i)?.[1];
      const files = gh ? await filesFromGithub(gh.replace(/\.git$/, ""), req.signal) : await filesFromUrl(url, req.signal);
      if (files.length) site = extractSiteDna(gh ?? new URL(url).hostname, files);
    } catch (e) {
      if (!description) return err(422, "site", e instanceof Error ? e.message : "לא הצלחתי לקרוא את האתר");
    }
  }

  const session = await openAiSession(userId, viewer.tier);
  if (!session.ok) return err(session.status, session.code, session.message);
  const res = await generateBrandKit({ key: session.key, chain: session.chain, description, site, signal: req.signal });
  if (!res.ok) {
    if (session.source === "taste") await refundTaste(userId);
    return err(503, res.reason, res.reason === "quota" ? "המכסה של מפתח ה-Gemini נגמרה לעכשיו. נסו שוב בעוד דקה." : res.reason === "bad_key" ? "מפתח ה-Gemini לא תקין." : "ה-AI לא זמין כרגע. נסו שוב.");
  }
  return NextResponse.json({ kit: res.kit, fromSite: site?.name ?? null }, { headers: NO_STORE });
}
