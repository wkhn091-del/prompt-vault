"use client";

import { FileX2 } from "lucide-react";

/** Covers a live kit iframe until it paints, or explains a missing file. */
export function KitFrameOverlay({
  state,
  posterUrl,
}: {
  state: "loading" | "missing" | "ready";
  posterUrl?: string | null;
}) {
  if (state === "missing") {
    return (
      <div className="absolute inset-0 z-[2] flex flex-col items-center justify-center gap-2 bg-[#141416] px-4 text-center">
        <FileX2 className="size-6 text-white/35" aria-hidden />
        <p className="text-[12px] font-medium text-white/50">The demo file was not found</p>
      </div>
    );
  }
  return (
    <div
      className={`pointer-events-none absolute inset-0 z-[2] bg-[#141416] transition-opacity duration-500 ${
        state === "ready" ? "opacity-0" : "opacity-100"
      }`}
      aria-hidden={state === "ready"}
      role={state === "ready" ? undefined : "status"}
      aria-label={state === "ready" ? undefined : "Loading demo"}
    >
      {posterUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={posterUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          draggable={false}
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      )}
      <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 backdrop-blur-md">
        <span className="size-1.5 animate-pulse rounded-full bg-white/80" />
        <span className="text-[11px] font-medium text-white/75">Loading live demo…</span>
      </div>
    </div>
  );
}
