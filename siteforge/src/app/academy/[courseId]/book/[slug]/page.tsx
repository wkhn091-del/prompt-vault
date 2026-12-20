import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "../../../../../components/Shell";
import { StageProse } from "../../../../../components/StageProse";
import { StageAccessGate } from "../../../../../components/academy/StageAccessGate";
import { StageHtmlBook } from "../../../../../components/academy/StageHtmlBook";
import {
  coreStages,
  courseHref,
  getStage,
  stageHref,
} from "../../../../../lib/courses/adapter";
import { loadCourse, listCourseIds } from "../../../../../lib/courses/load";
import {
  listStageBookIds,
  loadStageBook,
  loadStageHtmlEmbed,
} from "../../../../../lib/courses/stage-book";
import type { CourseId } from "../../../../../lib/courses/types";

export const metadata = {
  robots: { index: false, follow: false },
};

export function generateStaticParams() {
  const params: { courseId: string; slug: string }[] = [];
  for (const courseId of listCourseIds()) {
    const course = loadCourse(courseId);
    const bookIds = new Set(listStageBookIds(courseId));
    for (const s of course.stages) {
      if (bookIds.has(s.id)) {
        params.push({ courseId, slug: s.slug });
      }
    }
  }
  return params;
}

export default async function StageBookPage({
  params,
}: {
  params: Promise<{ courseId: string; slug: string }>;
}) {
  const { courseId: raw, slug } = await params;
  if (!listCourseIds().includes(raw as CourseId)) notFound();
  const courseId = raw as CourseId;
  const course = loadCourse(courseId);
  const stage = getStage(course, slug);
  if (!stage) notFound();

  const book = loadStageBook(courseId, stage.id);
  if (!book) notFound();
  const htmlBook = loadStageHtmlEmbed(courseId, stage.id);

  return (
    <Shell active="academy">
      <main
        className={
          htmlBook
            ? "w-full pb-24 pt-6"
            : "mobile-pad-x mx-auto max-w-[820px] px-4 pb-24 pt-8 sm:px-6"
        }
        dir="rtl"
      >
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] text-[#c4a574]/80">
              ספר ההסבר · {course.title} · שלב {stage.n}
            </p>
            {!htmlBook && (
              <h1 className="mt-1 text-2xl font-extrabold text-[#f5ede6] sm:text-3xl">
                {stage.title}
              </h1>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={stageHref(courseId, stage.slug)}
              className="rounded-full border border-[#ffb35c]/40 bg-[#241a0e] px-4 py-2 text-[12px] font-bold text-[#ffe0a8]"
            >
              חזרה לשיעור
            </Link>
            <Link
              href={courseHref(courseId)}
              className="rounded-full border border-[#c4a574]/30 px-4 py-2 text-[12px] font-bold text-[#c4b8a8]"
            >
              מפה
            </Link>
          </div>
        </div>

        <StageAccessGate
          courseId={courseId}
          gate={{
            stageId: stage.id,
            coreIds: coreStages(course).map((s) => s.id),
            isBonus: Boolean(stage.bonus),
            unlocksAfter: stage.unlocks_after,
          }}
          lockedTitle="ספר ההסבר נעול"
          lockedBody="הספר נפתח שלב אחרי שלב. סיימו את השלב הקודם במפה — ואז ייפתח כאן ההסבר המלא של השלב."
        >
          {htmlBook ? (
            <StageHtmlBook styles={htmlBook.styles} html={htmlBook.html} />
          ) : (
            <article className="rounded-2xl border border-[#c4a574]/25 bg-[#0c0a09]/90 px-4 py-5 sm:px-6 sm:py-6">
              <StageProse text={book.markdown} />
            </article>
          )}

          <div className="mt-8 text-center">
            <Link
              href={stageHref(courseId, stage.slug)}
              className="inline-flex min-h-[48px] items-center rounded-full bg-gradient-to-l from-[#ffe0a8] via-[#ffb35c] to-[#ff7a45] px-7 text-[14px] font-extrabold text-[#1a0e08]"
            >
              חזרה לשיעור — משימה וחידון ←
            </Link>
          </div>
        </StageAccessGate>
      </main>
    </Shell>
  );
}
