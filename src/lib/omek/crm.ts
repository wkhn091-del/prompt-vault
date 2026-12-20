import "server-only";
import { createServiceClient, hasSupabaseEnv } from "@/lib/supabase";
import type { BusinessDetails } from "./forge-tools";

/**
 * Read-only bridge to the studio CRM leads (admin only).
 * Table name comes from OMEK_CRM_TABLE (default "leads"). Columns are matched
 * loosely so the existing CRM schema needs no change. SELECT only — never writes.
 */
export type CrmLead = BusinessDetails & {
  id: string;
  status?: string;
  createdAt?: string;
};

const NAME_KEYS = ["business_name", "company", "name", "full_name", "title"];
const FIELD_KEYS = ["field", "industry", "category", "niche", "business_type"];
const CITY_KEYS = ["city", "location", "area", "address"];
const PHONE_KEYS = ["phone", "whatsapp", "mobile", "tel"];
const SERVICE_KEYS = ["services", "service", "products"];
const USP_KEYS = ["usp", "notes", "description", "about"];
const STATUS_KEYS = ["status", "stage", "pipeline_stage"];

function first(row: Record<string, unknown>, keys: string[]): string | undefined {
  for (const k of keys) {
    const val = row[k];
    if (typeof val === "string" && val.trim()) return val.trim().slice(0, 200);
    if (typeof val === "number") return String(val);
  }
  return undefined;
}

function services(row: Record<string, unknown>): string[] | undefined {
  for (const k of SERVICE_KEYS) {
    const val = row[k];
    if (Array.isArray(val)) return val.filter((x): x is string => typeof x === "string").slice(0, 8);
    if (typeof val === "string" && val.trim()) return val.split(/[,،\n]/).map((s) => s.trim()).filter(Boolean).slice(0, 8);
  }
  return undefined;
}

export type CrmResult = { ok: true; leads: CrmLead[]; table: string } | { ok: false; reason: string; table: string };

export async function readCrmLeads(limit = 40): Promise<CrmResult> {
  const table = (process.env.OMEK_CRM_TABLE || "leads").replace(/[^a-z0-9_]/gi, "");
  if (!hasSupabaseEnv() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { ok: false, reason: "Supabase לא מוגדר בסביבה הזו", table };
  }
  try {
    const db = createServiceClient();
    const { data, error } = await db.from(table).select("*").limit(Math.min(100, limit));
    if (error) return { ok: false, reason: `לא נמצאה טבלת לידים בשם ${table}`, table };
    const leads = ((data ?? []) as Record<string, unknown>[]).map((row, i) => ({
      id: String(row.id ?? i),
      name: first(row, NAME_KEYS),
      field: first(row, FIELD_KEYS),
      city: first(row, CITY_KEYS),
      phone: first(row, PHONE_KEYS),
      services: services(row),
      usp: first(row, USP_KEYS),
      status: first(row, STATUS_KEYS),
      createdAt: first(row, ["created_at", "createdAt"]),
    }));
    leads.sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")));
    return { ok: true, leads, table };
  } catch {
    return { ok: false, reason: "החיבור ל־CRM נכשל", table };
  }
}
