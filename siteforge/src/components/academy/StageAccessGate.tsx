"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { PremiumLockIcon } from "./PremiumLockIcon";
import { loadCourseProgress } from "../../lib/courses/progress";
import { courseHref } from "../../lib/courses/adapter";
import type { CourseId } from "../../lib/courses/types";
import { useAuth } from "../auth/AuthProvider";

export type StageAccessGateInfo = {
  stageId: string;
  coreIds: string[];
  isBonus: boolean;
  unlocksAfter?: string;
};

/** True when the student may open this stage's lesson + book. */
export function computeStageOpen(
  gate: StageAccessGateInfo,
  completed: string[],
  current: string,
  unlockAll: boolean,
): boolean {
  if (unlockAll) return true;
  if (gate.isBonus) {
    return gate.unlocksAfter
      ? completed.includes(gate.unlocksAfter) || gate.unlocksAfter === current
      : true;
  }
  const idx = gate.coreIds.indexOf(gate.stageId);
  if (idx <= 0) return true;
  return (
    completed.includes(gate.coreIds[idx - 1]!) || gate.stageId === current
  );
}

/**
 * Client gate: stage book / lesson content only for the current path
 * (previous stage done, or this is the active stage). Admin unlockAll bypasses.
 */
export function StageAccessGate({
  courseId,
  gate,
  children,
  lockedTitle = "הספר נעול",
  lockedBody = "הספר נפתח שלב אחרי שלב. סיימו את השלב הקודם במפה — ואז החלק הזה ייפתח.",
}: {
  courseId: CourseId;
  gate: StageAccessGateInfo;
  children: ReactNode;
  lockedTitle?: string;
  lockedBody?: string;
}) {
  const { unlockAll } = useAuth();
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const p = loadCourseProgress(courseId);
    setOpen(computeStageOpen(gate, p.completed, p.current, unlockAll));
    setReady(true);
  }, [courseId, gate, unlockAll]);

  if (!ready) {
    return (
      <div className="py-16 text-center text-[#b9a89b]" dir="rtl">
        טוען…
      </div>
    );
  }

  if (!open) {
    return (
      <div
        className="mx-auto max-w-lg rounded-2xl border border-[#c4a574]/40 bg-[linear-gradient(135deg,rgba(36,26,14,0.95),rgba(12,10,9,0.98))] px-6 py-10 text-center shadow-[0_0_28px_rgba(196,160,116,0.2)]"
        dir="rtl"
      >
        <div className="mb-4 flex justify-center">
          <PremiumLockIcon size={28} />
        </div>
        <h2 className="text-xl font-extrabold text-[#ffe0a8]">{lockedTitle}</h2>
        <p className="mt-3 text-[14px] leading-relaxed text-[#b9a89b]">
          {lockedBody}
        </p>
        <Link
          href={courseHref(courseId)}
          className="mt-6 inline-flex min-h-[48px] items-center rounded-full bg-gradient-to-l from-[#ffe0a8] via-[#ffb35c] to-[#ff7a45] px-7 text-[14px] font-extrabold text-[#1a0e08]"
        >
          חזרה למפה ←
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
