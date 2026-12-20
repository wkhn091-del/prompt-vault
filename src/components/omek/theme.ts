/**
 * Omek OS skin — one warm language, taken from the /websites academy:
 * near-black warm background, orange → amber gradient for active/primary,
 * warm orange small labels, rounded dark cards with thin warm borders.
 * Gold (#d4af7a) is reserved for locks only.
 */
export type OsAccent = "library" | "forge" | "studio" | "upgrade" | "admin";

type AccentSkin = {
  orb: string;
  card: string;
  text: string;
  textSoft: string;
  border: string;
  borderSoft: string;
  bgSoft: string;
  solid: string;
  ring: string;
  glow: string;
  label: string;
};

const WARM: Omit<AccentSkin, "label"> = {
  orb: "academy-orb",
  card: "academy-card os-card",
  text: "text-[#ffb08a]",
  textSoft: "text-[#ff9a6c]/85",
  border: "border-[#ff7a45]/40",
  borderSoft: "border-[#ff7a45]/12",
  bgSoft: "bg-[#ff7a45]/[0.08]",
  solid:
    "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] shadow-[0_10px_30px_-12px_rgba(255,122,69,0.75)] hover:brightness-110",
  ring: "focus:border-[#ff7a45]/50 focus:shadow-[0_0_0_3px_rgba(255,122,69,0.12)]",
  glow: "shadow-[0_0_28px_-6px_rgba(255,122,69,0.45)]",
};

/** Static class strings only (Tailwind can't see interpolated classes). */
export const ACCENTS: Record<OsAccent, AccentSkin> = {
  library: { ...WARM, label: "ספרייה" },
  forge: { ...WARM, label: "המפעל" },
  studio: { ...WARM, label: "סטודיו" },
  upgrade: { ...WARM, label: "מסלולים" },
  admin: { ...WARM, label: "ניהול" },
};

/** Gold, for locks and plan badges only. */
export const LOCK = {
  text: "text-[#f0d9a8]",
  textSoft: "text-[#d4af7a]/80",
  border: "border-[#d4af7a]/35",
  bgSoft: "bg-[#d4af7a]/[0.08]",
};
