import { NextResponse } from "next/server";
import { z } from "zod";
import { NO_STORE } from "@/lib/omek/auth";
import { refundTaste } from "@/lib/omek/ai/quota";
import { openAiSession } from "@/lib/omek/ai/session";
import { generateBrandKit } from "@/lib/omek/brand/generate";
import { brandKitSchema } from "@/lib/omek/brand/kit";
import { getBrandKit } from "@/lib/omek/brand/store";
import { checkSafety } from "@/lib/omek/factory/safety";
import { extractSiteDna, type SiteDna } from "@/lib/omek/factory/site-dna";
import { filesFromGithub, filesFromUrl } from "@/lib/omek/factory/site-sources";
import { factoryReady } from "@/lib/omek/factory/store";
import { MAX_KINDS, MAX_STEPS, runBuildStep, runLaunchStep, runVideoStep } from "@/lib/omek/max/pipeline";
import { getViewer } from "@/lib/omek/tiers";
import { createServiceClient } from "@/lib/supabase";
import { rateLimitAsync as rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const bodySchema = z.object({
  step: z.enum(MAX_STEPS),
  brief: z.object({
    business: z.string().trim().min(8).max(1500),
    audience: z.string().trim().max(300).optional(),
    goal: z.string().trim().max(300).optional(),
    kind: z.enum(MAX_KINDS),
    url: z.string().trim().url().max(500).optional(),
  }),
  brandId: z.string().uuid().nullish(),
  brand: brandKitSchema.optional(),
  titles: z.object({ build: z.string().max(140).optional(), video: z.string().max(140).optional() }).optional(),
});

function err(status: number, code: string, message: string) {
  return NextResponse.json({ error: code, message }, { status, headers: NO_STORE });
}

const AI_ERR: Record<string, string> = {
  bad_key: "מפתח ה-Gemini לא תקין.",
  quota: "המכסה של מפתח ה-Gemini נגמרה לעכשיו. נסו שוב בעוד דקה.",
  too_short: "ה-AI החזיר תשובה קצרה מדי. אפשר להריץ את השלב שוב.",
  blocked: "הבקשה נחסמה.",
  unavailable: "ה-AI לא זמין כרגע. נסו שוב בעוד כמה דקות.",
};

/**
 * Max (Pro): runs one step of the pipeline per request.
 * brand → the user's kit, or a new one drafted from the brief (and their site).
 * build / video → a skill each, held to the 10 standard. launch → a Hebrew launch plan.
 */
export async function POST(req: Request) {
  const viewer = await getViewer(req);
  if (!viewer.signedIn || !viewer.user) return err(401, "signin", "צריך להתחבר כדי להריץ את Max");
  if (viewer.tier !== "pro" && viewer.tier !== "admin") return err(403, "pro_only", "Max פתוח במסלול פרו.");
  const userId = viewer.user.id;
  const burst = await rateLimit(`os-max:${userId}`, 8, 60_000);
  if (!burst.ok) return err(429, "slow_down", "רגע, יותר מדי בקשות בדקה.");

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err(400, "invalid", "חסר תיאור של העסק (לפחות משפט אחד).");
  const { step, brief, brandId, brand, titles } = parsed.data;

  const verdict = checkSafety(`${brief.business}\n${brief.audience ?? ""}\n${brief.goal ?? ""}`);
  if (!verdict.ok) return err(422, "blocked", `הבקשה נחסמה: ${verdict.label}`);

  if (step === "brand" && brandId && factoryReady()) {
    const own = await getBrandKit(createServiceClient(), userId, brandId).catch(() => null);
    if (own) return NextResponse.json({ brand: own, source: "saved" }, { headers: NO_STORE });
  }
  if (step !== "brand" && !brand) return err(400, "invalid", "חסרה ערכת מותג. מריצים את Max מההתחלה.");

  const session = await openAiSession(userId, viewer.tier);
  if (!session.ok) return err(session.status, session.code, session.message);
  const refund = async () => {
    if (session.source === "taste") await refundTaste(userId);
  };

  if (step === "brand") {
    let site: SiteDna | undefined;
    if (brief.url) {
      try {
        const gh = brief.url.match(/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)/i)?.[1];
        const files = gh ? await filesFromGithub(gh.replace(/\.git$/, ""), req.signal) : await filesFromUrl(brief.url, req.signal);
        if (files.length) site = extractSiteDna(gh ?? new URL(brief.url).hostname, files);
      } catch {
        /* the brief alone is enough */
      }
    }
    const res = await generateBrandKit({ key: session.key, chain: session.chain, description: [brief.business, brief.audience, brief.goal].filter(Boolean).join("\n"), site, signal: req.signal });
    if (!res.ok) {
      await refund();
      return err(503, res.reason, AI_ERR[res.reason] ?? AI_ERR.unavailable);
    }
    return NextResponse.json({ brand: res.kit, source: site ? "site" : "ai" }, { headers: NO_STORE });
  }

  const out =
    step === "build"
      ? await runBuildStep(session, brief, brand!, req.signal)
      : step === "video"
        ? await runVideoStep(session, brief, brand!, titles?.build || brief.business.slice(0, 60), req.signal)
        : await runLaunchStep(session, brief, brand!, { build: titles?.build || "האתר", video: titles?.video || "סרטון ההשקה" }, req.signal);
  if ("error" in out) {
    await refund();
    return err(503, out.error, AI_ERR[out.error] ?? AI_ERR.unavailable);
  }
  const safe = checkSafety(out.markdown);
  if (!safe.ok) return err(422, "blocked", `התוצאה נחסמה: ${safe.label}`);
  return NextResponse.json({ output: out }, { headers: NO_STORE });
}
