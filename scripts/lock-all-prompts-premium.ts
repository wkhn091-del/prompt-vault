/**
 * Mark every Vault prompt as premium (Academy coins).
 *   npx tsx --env-file=.env.local scripts/lock-all-prompts-premium.ts
 */

import { createClient } from "@supabase/supabase-js";
import { LIVE_SITE_COIN_PRICE } from "../src/lib/kit-shop-constants";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )!.trim();
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase
    .from("prompts")
    .update({ is_premium: true, price: LIVE_SITE_COIN_PRICE })
    .neq("id", "00000000-0000-0000-0000-000000000000")
    .select("id, slug, is_premium, price");

  if (error) throw error;
  console.log(
    `Locked ${data?.length ?? 0} prompts @ ${LIVE_SITE_COIN_PRICE} coins`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
