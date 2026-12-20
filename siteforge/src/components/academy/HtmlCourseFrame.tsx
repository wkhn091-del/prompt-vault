"use client";

type HtmlCourseFrameProps = {
  title: string;
  src: string;
};

/** Full-bleed iframe for HTML slide courses (Claude map + lessons). */
export function HtmlCourseFrame({ title, src }: HtmlCourseFrameProps) {
  return (
    <div className="flex flex-col gap-4" dir="rtl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[#ffb08a]/80">
            קורס HTML
          </p>
          <h1 className="mt-1 text-[28px] font-extrabold tracking-tight text-white sm:text-[34px]">
            {title}
          </h1>
          <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-white/55">
            מפת הדרך והמצגות נטענות מהקורס הבנוי. לחצו על שיעור במפה — השקפים
            והצילומים נפתחים באותו חלון.
          </p>
        </div>
        <a
          href={src}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center justify-center rounded-full bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-4 py-2.5 text-[13px] font-bold text-[#1a0e08] transition hover:brightness-110"
        >
          פתיחה במסך מלא
        </a>
      </div>
      <div className="overflow-hidden rounded-[22px] border border-[#ff7a45]/18 bg-[#0c0a08] shadow-[0_24px_80px_-30px_rgba(0,0,0,0.85)]">
        <iframe
          title={title}
          src={src}
          className="block h-[min(78vh,920px)] w-full bg-[#070605]"
        />
      </div>
    </div>
  );
}
