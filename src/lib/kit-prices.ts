import { ANIMATION_KITS } from "@/lib/animation-kits";
import { BG_COIN_PRICE, LIVE_SITE_COIN_PRICE } from "@/lib/kit-shop-constants";

/** Canonical server/client prices — never trust a price sent from UI. */
export function priceForKitId(kitId: string): number | null {
  const id = kitId.trim();
  if (!id) return null;

  if (id.startsWith("live:")) {
    return LIVE_SITE_COIN_PRICE;
  }
  if (id.startsWith("bg:")) {
    return BG_COIN_PRICE;
  }

  const kit = ANIMATION_KITS.find((k) => k.id === id);
  if (!kit) return null;
  const n = kit.coinPrice;
  return typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 100;
}

export function isKnownKitId(kitId: string): boolean {
  return priceForKitId(kitId) !== null;
}
