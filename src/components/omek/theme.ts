/** Omek OS accents — the same palettes Prompt Vault already uses per area. */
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

/** Static class strings only (Tailwind can't see interpolated classes). */
export const ACCENTS: Record<OsAccent, AccentSkin> = {
  library: {
    orb: "dashboard-orb",
    card: "dashboard-card",
    text: "text-[#38e5ff]",
    textSoft: "text-[#38e5ff]/60",
    border: "border-[#38e5ff]/40",
    borderSoft: "border-[#38e5ff]/15",
    bgSoft: "bg-[#38e5ff]/10",
    solid: "bg-[#38e5ff] text-black hover:bg-[#7af0ff]",
    ring: "focus:border-[#38e5ff]/45 focus:shadow-[0_0_0_3px_rgba(56,229,255,0.12)]",
    glow: "shadow-[0_0_24px_rgba(56,229,255,0.25)]",
    label: "Unified vault",
  },
  forge: {
    orb: "arsenal-orb",
    card: "arsenal-card",
    text: "text-[#c8f542]",
    textSoft: "text-[#c8f542]/60",
    border: "border-[#c8f542]/40",
    borderSoft: "border-[#c8f542]/15",
    bgSoft: "bg-[#c8f542]/10",
    solid: "bg-[#c8f542] text-black hover:bg-[#d6ff6a]",
    ring: "focus:border-[#c8f542]/45 focus:shadow-[0_0_0_3px_rgba(200,245,66,0.12)]",
    glow: "shadow-[0_0_24px_rgba(200,245,66,0.25)]",
    label: "Prompt architect",
  },
  studio: {
    orb: "academy-orb",
    card: "academy-card",
    text: "text-[#ff7a45]",
    textSoft: "text-[#ff7a45]/60",
    border: "border-[#ff7a45]/40",
    borderSoft: "border-[#ff7a45]/15",
    bgSoft: "bg-[#ff7a45]/10",
    solid: "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] hover:brightness-110",
    ring: "focus:border-[#ff7a45]/45 focus:shadow-[0_0_0_3px_rgba(255,122,69,0.12)]",
    glow: "shadow-[0_0_24px_rgba(255,122,69,0.25)]",
    label: "Demo & sales factory",
  },
  upgrade: {
    orb: "academy-orb",
    card: "academy-card",
    text: "text-[#f0d9a8]",
    textSoft: "text-[#d4af7a]/70",
    border: "border-[#d4af7a]/45",
    borderSoft: "border-[#d4af7a]/18",
    bgSoft: "bg-[#d4af7a]/10",
    solid: "bg-gradient-to-b from-[#f0d9a8] to-[#d4af7a] text-[#1a140c] hover:brightness-105",
    ring: "focus:border-[#d4af7a]/50 focus:shadow-[0_0_0_3px_rgba(212,175,122,0.14)]",
    glow: "shadow-[0_12px_32px_-14px_rgba(212,175,122,0.9)]",
    label: "Omek OS",
  },
  admin: {
    orb: "dashboard-orb",
    card: "dashboard-card",
    text: "text-white",
    textSoft: "text-white/55",
    border: "border-white/30",
    borderSoft: "border-white/[0.1]",
    bgSoft: "bg-white/[0.06]",
    solid: "bg-white text-black hover:bg-white/85",
    ring: "focus:border-white/35 focus:shadow-[0_0_0_3px_rgba(255,255,255,0.08)]",
    glow: "shadow-[0_0_24px_rgba(255,255,255,0.12)]",
    label: "Vault admin",
  },
};
