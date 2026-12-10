"use client";

import type { ReactNode } from "react";

/**
 * Instant app entry — no blocking splash curtain on open.
 */
export function AppEnter({ children }: { children: ReactNode }) {
  return <div className="app-enter-root">{children}</div>;
}
