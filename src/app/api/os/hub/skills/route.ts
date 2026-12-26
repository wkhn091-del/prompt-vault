import { z } from "zod";
import { loadSkillForDelivery } from "@/lib/omek/factory/store";
import { listOwnedSkills, listPublishedSkills } from "@/lib/omek/factory/store";
import { hubError, hubGate, hubJson, readJson } from "@/lib/omek/hub/route";
import { createServiceClient } from "@/lib/supabase";
import { tierAllows } from "@/lib/omek/taxonomy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Skills the signed-in user can attach to Omek AI: their own, plus published ones their plan unlocks. */
export async function GET(req: Request) {
  const gate = await hubGate(req, "skills", 30);
  if (gate instanceof Response) return gate;
  const db = createServiceClient();
  const [owned, published] = await Promise.all([listOwnedSkills(db, gate.userId).catch(() => []), listPublishedSkills().catch(() => [])]);
  const mine = owned.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary ?? "", mine: true }));
  const library = published
    .filter((s) => tierAllows(gate.viewer.tier, s.access))
    .slice(0, 40)
    .map((s) => ({ slug: s.slug, title: s.title, summary: s.summary ?? "", mine: false }));
  return hubJson({ skills: [...mine, ...library] });
}

const body = z.object({ slugs: z.array(z.string().min(1).max(80)).max(6) });

/** Returns the skill texts to inject into the chat instructions. Locked or foreign skills are skipped. */
export async function POST(req: Request) {
  const gate = await hubGate(req, "skills", 30);
  if (gate instanceof Response) return gate;
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return hubError(400, "bad_input", "בקשה לא תקינה");
  const db = createServiceClient();
  const parts: string[] = [];
  for (const slug of parsed.data.slugs) {
    const loaded = await loadSkillForDelivery(db, slug, { allowUnpublished: gate.viewer.tier === "admin", userId: gate.userId });
    if (!loaded) continue;
    if (!loaded.skill.owner_id && !tierAllows(gate.viewer.tier, loaded.skill.access)) continue;
    parts.push(`SKILL ${loaded.skill.title}:\n${loaded.skillMd.slice(0, 6000)}`);
  }
  return hubJson({ brief: parts.join("\n\n").slice(0, 12_000) });
}
