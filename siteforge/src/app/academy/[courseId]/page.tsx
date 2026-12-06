import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { Shell } from "../../../components/Shell";
import { CourseMapClient } from "../../../components/academy/CourseMapClient";
import { loadCourse, listCourseIds } from "../../../lib/courses/load";
import { courseMapServerData } from "../../../lib/courses/summary";
import { coreStages } from "../../../lib/courses/adapter";
import type { CourseId } from "../../../lib/courses/types";
import { isHtmlDeckCourse } from "../../../lib/courses/html-deck";

export const metadata = {
  robots: { index: false, follow: false },
};

export function generateStaticParams() {
  return listCourseIds().map((courseId) => ({ courseId }));
}

async function MapInner({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId: raw } = await params;
  if (!listCourseIds().includes(raw as CourseId)) notFound();
  const courseId = raw as CourseId;

  // HTML decks (Claude / ChatGPT / Claude Code / Gemini): full-page open — not iframe
  // (X-Frame-Options: DENY on academy responses).
  if (isHtmlDeckCourse(courseId)) {
    redirect(`/academy/${courseId}/course/index.html`);
  }

  const course = loadCourse(courseId);
  const current = coreStages(course)[0]?.id ?? "st-1";
  const data = courseMapServerData(course, current);
  return <CourseMapClient data={data} />;
}

export default function CourseMapPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  return (
    <Shell active="academy">
      <main className="mobile-pad-x mx-auto max-w-[1440px] px-4 pb-20 pt-8 sm:px-6 lg:px-8">
        <Suspense
          fallback={
            <div className="py-20 text-center text-[#b9a89b]" dir="rtl">
              טוען מפה…
            </div>
          }
        >
          <MapInner params={params} />
        </Suspense>
      </main>
    </Shell>
  );
}
