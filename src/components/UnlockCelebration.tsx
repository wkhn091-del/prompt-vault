"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { GoldCoin } from "./GoldCoin";

type UnlockCelebrationProps = {
  title: string;
  coinsLeft?: number;
  visible: boolean;
  onDone: () => void;
};

type Particle = {
  id: number;
  x: number;
  delay: number;
  duration: number;
  size: number;
  drift: number;
  spin: number;
};

/**
 * Full-screen premium unlock burst — gold rain + stamp.
 * Plays once then calls onDone (parent clears state).
 */
export function UnlockCelebration({
  title,
  coinsLeft,
  visible,
  onDone,
}: UnlockCelebrationProps) {
  const [show, setShow] = useState(false);

  const particles = useMemo<Particle[]>(() => {
    if (!visible) return [];
    return Array.from({ length: 28 }, (_, i) => ({
      id: i,
      x: 4 + ((i * 37) % 92),
      delay: (i % 10) * 0.04,
      duration: 1.35 + (i % 7) * 0.12,
      size: 14 + (i % 5) * 4,
      drift: -40 + (i % 9) * 10,
      spin: 180 + (i % 6) * 90,
    }));
  }, [visible]);

  useEffect(() => {
    if (!visible) {
      setShow(false);
      return;
    }
    setShow(true);
    const t = window.setTimeout(() => {
      setShow(false);
      onDone();
    }, 2400);
    return () => window.clearTimeout(t);
  }, [visible, onDone]);

  if (!show) return null;

  return (
    <div
      className="unlock-celeb pointer-events-none fixed inset-0 z-[200] flex items-center justify-center overflow-hidden"
      role="status"
      aria-live="polite"
    >
      <div className="unlock-celeb-flash absolute inset-0" aria-hidden />
      <div className="unlock-celeb-ring absolute left-1/2 top-1/2 size-[min(70vw,420px)] -translate-x-1/2 -translate-y-1/2 rounded-full" aria-hidden />

      {particles.map((p) => (
        <span
          key={p.id}
          className="unlock-celeb-coin absolute top-[-8%] left-0"
          style={
            {
              left: `${p.x}%`,
              "--u-delay": `${p.delay}s`,
              "--u-dur": `${p.duration}s`,
              "--u-drift": `${p.drift}px`,
              "--u-spin": `${p.spin}deg`,
            } as CSSProperties
          }
        >
          <GoldCoin size={p.size} />
        </span>
      ))}

      <div className="unlock-celeb-card relative z-10 mx-4 flex max-w-[min(92vw,380px)] flex-col items-center gap-3 rounded-[28px] border border-[#c4a574]/45 bg-[linear-gradient(160deg,#1a1410_0%,#0a0806_70%)] px-8 py-9 text-center shadow-[0_0_0_1px_rgba(255,224,168,0.08),0_40px_100px_-20px_rgba(0,0,0,0.85),0_0_80px_rgba(196,165,116,0.25)]">
        <div className="unlock-celeb-stamp absolute -right-3 -top-3 rotate-[12deg] rounded-full border-2 border-[#ffe0a8] bg-[#1a1410] px-3 py-1 font-mono text-[11px] font-black uppercase tracking-[0.2em] text-[#ffe0a8] shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
          Unlocked
        </div>
        <GoldCoin size={56} />
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.28em] text-[#c4a574]/80">
          Premium unlock
        </p>
        <h2 className="text-[22px] font-bold tracking-[-0.03em] text-white sm:text-[26px]">
          {title}
        </h2>
        {typeof coinsLeft === "number" && (
          <p className="inline-flex items-center gap-1.5 rounded-full border border-[#c4a574]/35 bg-black/40 px-3 py-1 font-mono text-[13px] font-semibold text-[#ffe0a8]">
            {coinsLeft}
            <GoldCoin size={16} />
            left
          </p>
        )}
      </div>
    </div>
  );
}
