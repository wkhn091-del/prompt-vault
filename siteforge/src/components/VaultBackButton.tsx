import { ArrowUpLeft } from "lucide-react";
import { VAULT_URL } from "../lib/vault-url";

/** Premium CTA back to Prompt Vault (the companion site). */
export function VaultBackButton({
  className = "",
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <a
      href={VAULT_URL}
      className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-gradient-to-l from-[#ffe0a8] via-[#ffb35c] to-[#ff7a45] px-3.5 text-[12px] font-extrabold text-[#1a0e08] shadow-[0_0_24px_rgba(255,179,92,0.4),0_8px_24px_rgba(0,0,0,0.35)] transition hover:brightness-110 sm:min-h-[42px] sm:gap-2 sm:px-4 sm:text-[13px] ${className}`}
    >
      <ArrowUpLeft className="size-3.5 shrink-0 sm:size-4" strokeWidth={2.5} />
      {compact ? (
        <span>Prompt Vault</span>
      ) : (
        <>
          <span className="whitespace-nowrap max-[380px]:hidden">
            חזרה לאתר השני
          </span>
          <span className="hidden whitespace-nowrap max-[380px]:inline">
            Prompt Vault
          </span>
        </>
      )}
    </a>
  );
}
