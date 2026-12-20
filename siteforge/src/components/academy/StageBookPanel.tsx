"use client";

import Link from "next/link";
import { StageProse } from "../StageProse";
import { PremiumLockIcon } from "./PremiumLockIcon";
import type { CourseId } from "../../lib/courses/types";
import { courseHref } from "../../lib/courses/adapter";

/** Book panel: glossary + link — only when this stage is unlocked on the path. */
export function StageBookPanel({
  courseId,
  stageSlug,
  stageTitle,
  glossaryMd,
  hasFullBook,
  unlocked = true,
}: {
  courseId: CourseId;
  stageSlug: string;
  stageTitle: string;
  glossaryMd: string;
  hasFullBook: boolean;
  unlocked?: boolean;
}) {
  const bookHref = `${courseHref(courseId)}/book/${stageSlug}`;

  if (!unlocked) {
    return (
      <section
        className="mb-6 overflow-hidden rounded-2xl border border-[#c4a574]/35 bg-[linear-gradient(160deg,rgba(36,26,14,0.98),rgba(10,8,7,0.99))] px-4 py-5 sm:px-5"
        dir="rtl"
      >
        <div className="flex items-start gap-3">
          <PremiumLockIcon size={20} />
          <div>
            <h2 className="text-[16px] font-extrabold text-[#ffe0a8]">
              ספר ההסבר נעול
            </h2>
            <p className="mt-1 text-[13px] text-[#b9a89b]">
              {stageTitle} — הספר נפתח רק כשמגיעים לשלב הזה במסלול (אחרי השלב
              הקודם).
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className="mb-6 overflow-hidden rounded-2xl border border-[#c4a574]/40 bg-[linear-gradient(160deg,rgba(36,26,14,0.98),rgba(10,8,7,0.99))] shadow-[0_0_28px_rgba(196,160,116,0.18)]"
      dir="rtl"
    >
      <div className="border-b border-[#c4a574]/25 px-4 py-3 sm:px-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#c4a574]">
          Book · Stage page
        </p>
        <h2 className="mt-1 bg-gradient-to-l from-[#ffe0a8] via-[#ffb35c] to-[#ff7a45] bg-clip-text text-[18px] font-extrabold text-transparent sm:text-[20px]">
          ספר ההסבר לשלב הזה
        </h2>
        <p className="mt-1 text-[13px] text-[#b9a89b]">
          {stageTitle} — הספר המעוצב (HTML) לשלב הזה. קודם קוראים, אחר כך
          המשימה והחידון.
        </p>
      </div>

      {glossaryMd ? (
        <div className="border-b border-[#c4a574]/15 px-4 py-4 sm:px-5">
          <StageProse text={glossaryMd} />
        </div>
      ) : (
        <p className="px-4 py-3 text-[13px] text-[#b9a89b] sm:px-5">
          פתחו את עמוד הספר המלא של השלב — שם כל ההסברים למתחילים.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
        {hasFullBook ? (
          <Link
            href={bookHref}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-gradient-to-l from-[#ffe0a8] via-[#ffb35c] to-[#ff7a45] px-5 text-[13px] font-extrabold text-[#1a0e08] shadow-[0_0_20px_rgba(255,179,92,0.35)]"
          >
            פתחו את עמוד הספר המלא לשלב ←
          </Link>
        ) : (
          <span className="text-[12px] text-[#8a7a6c]">
            עמוד הספר לשלב זה בהכנה
          </span>
        )}
        <p className="text-[12px] text-[#8a7a6c]">
          נפתח רק לשלב הנוכחי במסלול — לא לשלבים שעדיין נעולים.
        </p>
      </div>
    </section>
  );
}
