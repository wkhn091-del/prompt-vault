import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { brandKitSchema, type BrandKit, type BrandKitRow } from "./kit";

type Row = { id: string; name: string; data: unknown; updated_at: string };

function toRow(r: Row): BrandKitRow | null {
  const parsed = brandKitSchema.safeParse(r.data);
  return parsed.success ? { id: r.id, name: r.name, kit: parsed.data, updated_at: r.updated_at } : null;
}

export async function listBrandKits(db: SupabaseClient, ownerId: string): Promise<BrandKitRow[]> {
  const { data, error } = await db.from("omek_brand_kits").select("id, name, data, updated_at").eq("owner_id", ownerId).order("updated_at", { ascending: false }).limit(100);
  if (error) throw new Error("brand_list");
  return ((data || []) as Row[]).map(toRow).filter((x): x is BrandKitRow => x !== null);
}

/** One kit, only if it belongs to this user. */
export async function getBrandKit(db: SupabaseClient, ownerId: string, id: string): Promise<BrandKit | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db.from("omek_brand_kits").select("id, name, data, updated_at").eq("id", id).eq("owner_id", ownerId).maybeSingle();
  return data ? (toRow(data as Row)?.kit ?? null) : null;
}

export async function saveBrandKit(db: SupabaseClient, ownerId: string, kit: BrandKit, id?: string): Promise<{ id: string } | { error: string }> {
  const now = new Date().toISOString();
  if (id) {
    const { data, error } = await db.from("omek_brand_kits").update({ name: kit.name, data: kit, updated_at: now }).eq("id", id).eq("owner_id", ownerId).select("id").maybeSingle();
    if (error || !data) return { error: "not_found" };
    return { id: (data as { id: string }).id };
  }
  const { data, error } = await db.from("omek_brand_kits").insert({ owner_id: ownerId, name: kit.name, data: kit }).select("id").single();
  if (error || !data) return { error: "insert" };
  return { id: (data as { id: string }).id };
}

export async function deleteBrandKit(db: SupabaseClient, ownerId: string, id: string): Promise<boolean> {
  const { error } = await db.from("omek_brand_kits").delete().eq("id", id).eq("owner_id", ownerId);
  return !error;
}

export async function countBrandKits(db: SupabaseClient, ownerId: string): Promise<number> {
  const { count } = await db.from("omek_brand_kits").select("id", { count: "exact", head: true }).eq("owner_id", ownerId);
  return count ?? 0;
}
