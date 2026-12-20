import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "../../../components/Shell";
import {
  encodeMaterialsPath,
  materialsFileLabel,
  parseMaterialsPdfSrc,
} from "../../../lib/courses/materials";

export const metadata = {
  title: "PDF — SiteForge Academy",
  robots: { index: false, follow: false },
};

async function PdfInner({
  searchParams,
}: {
  searchParams: Promise<{ src?: string }>;
}) {
  const { src: raw } = await searchParams;
  const src = parseMaterialsPdfSrc(raw);
  if (!src) notFound();

  const encoded = encodeMaterialsPath(src);
  const title = materialsFileLabel(src);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] text-[#c4a574]/80">
            חומר לימוד · PDF באתר
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-[#f5ede6] sm:text-3xl">
            {title}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/academy"
            className="rounded-full border border-[#ffb35c]/40 bg-[#241a0e] px-4 py-2 text-[12px] font-bold text-[#ffe0a8]"
          >
            חזרה לאקדמיה
          </Link>
          <a
            href={encoded}
            download
            className="rounded-full border border-[#c4a574]/30 px-4 py-2 text-[12px] font-bold text-[#c4b8a8]"
          >
            הורדת PDF
          </a>
        </div>
      </div>

      <article className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#c4a574]/25 bg-[#0c0a09]/90">
        <object
          data={`${encoded}#view=FitH`}
          type="application/pdf"
          className="h-[min(78vh,900px)] w-full rounded-2xl bg-[#111]"
          aria-label={title}
        >
          <div className="flex h-[min(60vh,640px)] flex-col items-center justify-center gap-4 px-6 text-center">
            <p className="text-[15px] text-[#b9a89b]">
              הדפדפן לא מציג את ה-PDF בתוך העמוד.
            </p>
            <a
              href={encoded}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[48px] items-center rounded-full bg-gradient-to-l from-[#ffe0a8] via-[#ffb35c] to-[#ff7a45] px-7 text-[14px] font-extrabold text-[#1a0e08]"
            >
              פתחו את ה-PDF בלשונית ←
            </a>
          </div>
        </object>
      </article>
    </>
  );
}

export default function AcademyPdfPage({
  searchParams,
}: {
  searchParams: Promise<{ src?: string }>;
}) {
  return (
    <Shell active="academy">
      <main
        className="mobile-pad-x mx-auto flex min-h-[70vh] max-w-[960px] flex-col px-4 pb-24 pt-8 sm:px-6"
        dir="rtl"
      >
        <Suspense
          fallback={
            <div className="py-16 text-center text-[#b9a89b]">טוען PDF…</div>
          }
        >
          <PdfInner searchParams={searchParams} />
        </Suspense>
      </main>
    </Shell>
  );
}
