import { connection, NextResponse } from "next/server";
import { readOmekTier } from "../../../lib/omek-tier";

/** Omek OS plan of the current student (shared user_tiers with Prompt Vault). */
export async function GET(req: Request) {
  // Per-student data: never prerender (Cache Components would otherwise cache it).
  await connection();
  const { user, tier, expiresAt } = await readOmekTier(req);
  return NextResponse.json(
    { signedIn: Boolean(user), tier, expiresAt },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
