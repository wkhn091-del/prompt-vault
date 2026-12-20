"use client";

import { useEffect, useMemo, useState, type MouseEvent } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Film,
  Lock,
  Search,
} from "lucide-react";
import {
  ACADEMY_COURSES,
  getAcademyFormatCards,
  isFormatPackCourse,
  isHomeFlattenedPack,
  type AcademyCourse,
  type AcademyFormatCard,
  type SiteItem,
} from "@/lib/sites-library";
import { MixedBidiText } from "@/lib/mixed-bidi-text";
import { packAccess, siteStepAssetId } from "@/lib/omek/access-policy";
import { TIER_LABELS, tierAllows } from "@/lib/omek/taxonomy";
import type { AccessTier } from "@/lib/omek/types";
import { AdminTierSwitch } from "./omek/AdminTierSwitch";
import { copyPlainText, copyProtectedAsset } from "./omek/protected-copy";
import { UnlockModal } from "./omek/UnlockModal";
import { useOsViewer } from "./omek/useOsViewer";
import { ModeSwitcher } from "./ModeSwitcher";
import { SiteHeader } from "./SiteHeader";

function stepCoverSrc(item: SiteItem): string | null {
  return item.cover ?? null;
}

function isDriveAsset(item: SiteItem): boolean {
  return item.kind === "pdf" || item.kind === "zip" || item.kind === "folder";
}

/**
 * Body flags computed on the server (page.tsx): 2 = copyable script,
 * 1 = has a short note, missing = no body. The texts themselves never ship
 * to the browser — copy pulls them from /api/os/asset/[id] for allowed plans.
 */
export type SiteBodyMeta = Record<string, 1 | 2>;

type CopyCtx = {
  meta: SiteBodyMeta;
  /** Required plan for this step's pack, and whether the viewer is below it. */
  required: AccessTier;
  locked: boolean;
  onLocked: (tier: AccessTier) => void;
};

function summaryText(item: SiteItem): string {
  return `# ${item.title}\n\n${item.summary}`;
}

/** Copy one step: protected script from the server, Drive link, or the public summary. */
async function copyStep(
  item: SiteItem,
  courseId: string,
  ctx: CopyCtx,
): Promise<"ok" | "locked" | "fail"> {
  const flag = ctx.meta[item.id];
  const assetLink = isDriveAsset(item) && item.href ? item.href : null;
  if (flag === 2) {
    if (ctx.locked) return "locked";
    const res = await copyProtectedAsset(siteStepAssetId(courseId, item.id));
    if (res.ok) return "ok";
    return res.reason === "locked" ? "locked" : "fail";
  }
  const ok = await copyPlainText(assetLink ?? summaryText(item));
  return ok ? "ok" : "fail";
}

function FormatReader({
  item,
  courseId,
  ctx,
  onClose,
  onCopied,
}: {
  item: SiteItem;
  courseId: string;
  ctx: CopyCtx;
  onClose: () => void;
  onCopied: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const canCopyScript = ctx.meta[item.id] === 2;
  const assetLink = isDriveAsset(item) && item.href ? item.href : null;

  async function copy() {
    setCopyFailed(false);
    const res = await copyStep(item, courseId, ctx);
    if (res === "locked") return ctx.onLocked(ctx.required);
    if (res === "fail") {
      setCopyFailed(true);
      setTimeout(() => setCopyFailed(false), 2500);
      return;
    }
    setCopied(true);
    onCopied();
    setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      onClick={onClose}
    >
      <div
        className="flex max-h-[92svh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#ff7a45]/25 bg-[#0c0a09] shadow-[0_-20px_80px_rgba(0,0,0,0.65)] sm:rounded-3xl"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 border-b border-white/[0.08] px-4 py-3.5 sm:px-5">
          <div className="min-w-0 flex-1 text-right">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#ff7a45]/60 [direction:ltr] [text-align:right]">
              {assetLink && !canCopyScript
                ? "קובץ / תיקייה · העתקת קישור"
                : canCopyScript
                  ? `פורמט מוגן · ${TIER_LABELS[ctx.required]}`
                  : "בתוך האתר"}
            </p>
            <h2 className="mt-1 text-[17px] font-extrabold leading-snug text-white [font-family:var(--font-heebo),sans-serif] sm:text-[19px]">
              <MixedBidiText text={item.title} />
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-white/[0.12] text-white/55 hover:text-white"
            aria-label="סגור"
          >
            ×
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          <p className="whitespace-pre-wrap break-words text-[14px] leading-relaxed text-white/75 [font-family:var(--font-heebo),ui-sans-serif,sans-serif]">
            <MixedBidiText text={item.summary} />
          </p>
          {canCopyScript && (
            <div
              className={`mt-4 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-[13px] leading-relaxed [font-family:var(--font-heebo),sans-serif] ${
                ctx.locked
                  ? "border-[#d4af7a]/30 bg-[#d4af7a]/[0.07] text-[#f0d9a8]/85"
                  : "border-[#ff7a45]/20 bg-[#ff7a45]/[0.06] text-[#ffb08a]/90"
              }`}
            >
              <Lock className="mt-0.5 size-4 shrink-0" />
              {ctx.locked
                ? `הפורמט המלא נפתח במסלול ${TIER_LABELS[ctx.required]}.`
                : "הטקסט המלא של הפורמט נשמר בשרת ומועתק ישר ללוח בלחיצה, בלי להיות מוצג כאן."}
            </div>
          )}
          {assetLink && !canCopyScript && (
            <p className="mt-4 break-all text-[12px] text-white/45 [direction:ltr] [text-align:right]">{assetLink}</p>
          )}
        </div>
        <div className="border-t border-white/[0.08] p-3 sm:p-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => void copy()}
              className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full px-4 text-[14px] font-bold ${
                canCopyScript && ctx.locked
                  ? "border border-[#d4af7a]/40 bg-[#d4af7a]/10 text-[#f0d9a8]"
                  : "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08]"
              }`}
            >
              {canCopyScript && ctx.locked ? (
                <Lock className="size-4" />
              ) : copied ? (
                <Check className="size-4" />
              ) : (
                <Copy className="size-4" />
              )}
              {canCopyScript && ctx.locked
                ? `נפתח ב־${TIER_LABELS[ctx.required]}`
                : copied
                  ? "הועתק"
                  : copyFailed
                    ? "ההעתקה נכשלה, נסו שוב"
                    : assetLink && !canCopyScript
                      ? "העתק קישור"
                      : canCopyScript
                        ? "העתק פורמט"
                        : "העתק תקציר"}
            </button>
            {assetLink ? (
              <a
                href={assetLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-[#ff7a45]/35 bg-white/[0.04] px-4 text-[14px] font-bold text-[#ffb08a]"
              >
                <ArrowUpRight className="size-4" />
                פתח ב-Drive
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function StepRow({
  item,
  index,
  courseId,
  ctx,
  onCopied,
  onOpen,
}: {
  item: SiteItem;
  index: number;
  courseId: string;
  ctx: CopyCtx;
  onCopied: () => void;
  onOpen: (item: SiteItem) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [coverBroken, setCoverBroken] = useState(false);
  const hasBody = Boolean(ctx.meta[item.id]);
  const canCopyScript = ctx.meta[item.id] === 2;
  const assetLink = isDriveAsset(item) && item.href ? item.href : null;
  const coverSrc = stepCoverSrc(item);
  const lockedScript = canCopyScript && ctx.locked;

  async function copy(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setCopyFailed(false);
    // Notes without a script open the reader (summary + links).
    if (!canCopyScript && !assetLink) {
      onOpen(item);
      return;
    }
    const res = await copyStep(item, courseId, ctx);
    if (res === "locked") {
      ctx.onLocked(ctx.required);
      return;
    }
    if (res === "fail") {
      setCopyFailed(true);
      setTimeout(() => setCopyFailed(false), 2200);
      return;
    }
    setCopied(true);
    onCopied();
    setTimeout(() => setCopied(false), 1600);
  }

  return (
    <li className="relative flex gap-3 sm:gap-4">
      <div className="flex w-8 shrink-0 flex-col items-center sm:w-10">
        <span className="flex size-7 items-center justify-center rounded-full border border-[#ff7a45]/35 bg-[#ff7a45]/10 font-mono text-[10px] font-bold text-[#ffb08a] sm:size-8 sm:text-[11px]">
          {String(index).padStart(2, "0")}
        </span>
        <span
          className="mt-1 w-px flex-1 bg-gradient-to-b from-[#ff7a45]/35 to-transparent"
          aria-hidden
        />
      </div>

      <div className="mb-2.5 min-w-0 flex-1 rounded-2xl border border-white/[0.08] bg-gradient-to-b from-[#16120f] to-[#0c0a09] px-3.5 py-3 sm:px-4 sm:py-3.5">
        <button
          type="button"
          onClick={() => onOpen(item)}
          className="flex w-full items-start gap-2.5 text-right sm:gap-3"
          dir="rtl"
        >
          <div className="min-w-0 flex-1">
            {item.kind && (
              <span className="mb-1 inline-block rounded-full border border-[#ff7a45]/25 bg-[#ff7a45]/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-[#ffb08a] [direction:ltr]">
                {canCopyScript ? "פורמט" : item.kind}
              </span>
            )}
            <h3 className="text-[14px] font-bold leading-snug text-white break-words [font-family:var(--font-heebo),sans-serif] sm:text-[15px]">
              <MixedBidiText text={item.title} />
            </h3>
            <p className="mt-1 text-[12px] leading-relaxed text-white/45 break-words [font-family:var(--font-heebo),sans-serif]">
              <MixedBidiText text={item.summary} />
            </p>
          </div>
          {coverSrc && !coverBroken && (
            <span className="relative block w-[4.5rem] shrink-0 overflow-hidden rounded-lg border border-white/[0.1] bg-black/40 sm:w-[6.25rem]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={coverSrc}
                alt=""
                width={1600}
                height={900}
                loading="lazy"
                decoding="async"
                onError={() => setCoverBroken(true)}
                className="aspect-video w-full object-cover"
              />
            </span>
          )}
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#ff7a45]/25 text-[#ff9a6c]">
            <ArrowUpRight className="size-3.5" />
          </span>
        </button>
        <button
          type="button"
          onClick={(e) => void copy(e)}
          className={`mt-2.5 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full px-3 py-2 text-[12px] font-bold sm:w-auto sm:min-h-0 sm:py-1.5 sm:text-[11px] ${
            lockedScript
              ? "border border-[#d4af7a]/40 bg-[#d4af7a]/10 text-[#f0d9a8]"
              : "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08]"
          }`}
        >
          {lockedScript ? <Lock className="size-3.5" /> : copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {lockedScript
            ? `נפתח ב־${TIER_LABELS[ctx.required]}`
            : copied
            ? "הועתק"
            : copyFailed
              ? "לא הועתק — נסה שוב"
              : canCopyScript
                ? "העתק פורמט"
                : assetLink
                  ? "העתק קישור"
                  : hasBody
                    ? "פתח הערה"
                    : "העתק תקציר"}
        </button>
      </div>
    </li>
  );
}

function CourseCard({
  course,
  onOpen,
}: {
  course: AcademyCourse;
  onOpen: () => void;
}) {
  const asPack = isFormatPackCourse(course);
  return (
    <button
      type="button"
      onClick={onOpen}
      dir="rtl"
      className="academy-card group flex w-full max-w-full min-w-0 flex-col rounded-2xl border border-white/[0.1] bg-gradient-to-b from-[#16120f] to-[#0c0a09] px-3.5 py-3 text-right transition hover:border-[#ff7a45]/40 sm:rounded-[22px] sm:px-5 sm:py-4"
    >
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="shrink-0 text-[11px] text-[#ff7a45]/70">
          {asPack
            ? navPackGroup(course) === "method"
              ? "מהשיטה"
              : navPackGroup(course) === "skills"
                ? "סקילים"
                : navPackGroup(course) === "games"
                  ? "משחקים"
                  : "מאגר"
            : "מסלול"}
        </span>
        <span className="shrink-0 text-[10px] text-white/35">
          {course.steps.length} {asPack ? "פריטים" : "שלבים"}
        </span>
      </div>
      <h3 className="mt-1.5 min-w-0 w-full text-[16px] font-extrabold leading-snug tracking-tight text-white [font-family:var(--font-heebo),sans-serif] sm:text-[19px]">
        <MixedBidiText text={navCourseLabel(course)} />
      </h3>
      <p className="mt-1 min-w-0 w-full line-clamp-2 text-[12px] leading-relaxed text-white/50 [font-family:var(--font-heebo),sans-serif] sm:text-[13px]">
        <MixedBidiText text={course.blurb} />
      </p>
      <span className="mt-2.5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#ff9a6c]">
        {asPack ? "פתח חבילה" : "כניסה לקורס"}
        <ArrowUpRight className="size-3.5 rotate-180" />
      </span>
    </button>
  );
}

function FormatCard({
  item,
  onOpen,
}: {
  item: AcademyFormatCard;
  onOpen: () => void;
}) {
  const cover = stepCoverSrc(item);
  return (
    <button
      type="button"
      onClick={onOpen}
      dir="rtl"
      className="academy-card group flex w-full max-w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-gradient-to-b from-[#16120f] to-[#0c0a09] text-right transition hover:border-[#ff7a45]/40 sm:rounded-[22px]"
    >
      {cover ? (
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#120e0c]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cover}
            alt=""
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0c0a09] via-transparent to-transparent opacity-80" />
        </div>
      ) : null}
      <div className="flex flex-1 flex-col px-3.5 py-3 sm:px-5 sm:py-4">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <span className="truncate font-mono text-[10px] uppercase tracking-[0.12em] text-white/35">
            <MixedBidiText text={item.courseTitle} />
          </span>
          <span className="shrink-0 font-mono text-[11px] text-[#ff7a45]/70 [direction:ltr]">
            {item.courseNumber}
          </span>
        </div>
        <h3 className="mt-1.5 min-w-0 w-full text-right text-[16px] font-extrabold leading-snug tracking-tight text-white [font-family:var(--font-heebo),sans-serif] sm:text-[19px]">
          <MixedBidiText text={item.title} />
        </h3>
        <p className="mt-1 min-w-0 w-full line-clamp-3 text-[12px] leading-relaxed text-white/50 [font-family:var(--font-heebo),sans-serif] sm:text-[13px]">
          <MixedBidiText text={item.summary} />
        </p>
        <span className="mt-2.5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#ff9a6c]">
          פתח פורמט
          <ArrowUpRight className="size-3.5 rotate-180" />
        </span>
      </div>
    </button>
  );
}

const ALL_FORMAT_CARDS = getAcademyFormatCards();
const CURRICULUM_COURSES = ACADEMY_COURSES.filter((c) => !isFormatPackCourse(c));
const PACK_COURSES = ACADEMY_COURSES.filter(isFormatPackCourse);
/** Packs opened from Packs shelf only (not flattened on home). */
const SHELF_PACK_COURSES = PACK_COURSES.filter((c) => !isHomeFlattenedPack(c));

type NavPackGroup = "method" | "archive" | "skills" | "games";

function navPackGroup(course: AcademyCourse): NavPackGroup {
  if (course.id === "formats-38" || course.id.startsWith("method-")) {
    return "method";
  }
  if (course.id.startsWith("pack-skills-")) return "skills";
  if (course.id.startsWith("pack-games-")) return "games";
  return "archive";
}

/** Shorter sidebar label — section header already says the family. */
function navCourseLabel(course: AcademyCourse): string {
  const group = isFormatPackCourse(course) ? navPackGroup(course) : null;
  let t = course.title;
  if (group === "method") {
    t = t.replace(/^מהשיטה\s*[·\-–—]\s*/u, "");
  } else if (group === "archive") {
    t = t.replace(/^מאגר\s*[·\-–—]\s*/u, "");
  } else if (group === "skills") {
    t = t
      .replace(/^מאגר\s*[·\-–—]\s*/u, "")
      .replace(/^סקילים\s+/u, "");
  } else if (group === "games") {
    t = t
      .replace(/^מאגר\s*[·\-–—]\s*/u, "")
      .replace(/^משחקים\s*[·\-–—]\s*/u, "");
  }
  return t.trim() || course.title;
}

const METHOD_PACK_COURSES = PACK_COURSES.filter(
  (c) => navPackGroup(c) === "method",
);
const ARCHIVE_PACK_COURSES = PACK_COURSES.filter(
  (c) => navPackGroup(c) === "archive",
);
const SKILL_PACK_COURSES = PACK_COURSES.filter(
  (c) => navPackGroup(c) === "skills",
);
const GAME_PACK_COURSES = PACK_COURSES.filter(
  (c) => navPackGroup(c) === "games",
);

type NavSection = {
  key: string;
  label: string;
  hint: string;
  courses: AcademyCourse[];
  /** Include «כל הפורמטים» only on the first section */
  showAllFormats?: boolean;
};

export function SitesLibraryApp({ bodyMeta = {} }: { bodyMeta?: SiteBodyMeta }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState(false);
  const [reading, setReadingState] = useState<{ item: SiteItem; courseId: string } | null>(null);
  const [unlockTier, setUnlockTier] = useState<AccessTier | null>(null);
  const viewer = useOsViewer();

  /** Copy context for a step in a given pack (plan gate + server-side bodies). */
  function ctxFor(courseId: string): CopyCtx {
    const required = packAccess(courseId);
    return {
      meta: bodyMeta,
      required,
      // Until the plan is known, don't show locks; the server still enforces on copy.
      locked: viewer.ready ? !tierAllows(viewer.tier, required) : false,
      onLocked: (t) => setUnlockTier(t),
    };
  }

  function setReading(item: SiteItem | null, courseId?: string) {
    if (!item) return setReadingState(null);
    const cid =
      courseId ??
      (item as Partial<AcademyFormatCard>).courseId ??
      ACADEMY_COURSES.find((c) => c.steps.some((st) => st.id === item.id))?.id ??
      "";
    setReadingState({ item, courseId: cid });
  }

  // Deep-link from SiteForge: /websites?q=scriptId&step=scriptId
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const q = params.get("q")?.trim();
    const stepId = params.get("step")?.trim();
    // Apply after mount (one tick) so the URL state doesn't render synchronously in the effect.
    const id = window.setTimeout(() => {
      if (q) setQuery(q);
      if (!stepId) return;
      const course = ACADEMY_COURSES.find((c) =>
        c.steps.some((s) => s.id === stepId),
      );
      if (course) {
        setActiveId(course.id);
        const step = course.steps.find((s) => s.id === stepId) ?? null;
        if (step) setReadingState({ item: step, courseId: course.id });
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const activeCourse = useMemo(
    () => ACADEMY_COURSES.find((c) => c.id === activeId) ?? null,
    [activeId],
  );
  const activeIsPack = activeCourse ? isFormatPackCourse(activeCourse) : false;

  function courseMatchesQuery(c: AcademyCourse, q: string): boolean {
    if (!q) return true;
    return (
      c.title.toLowerCase().includes(q) ||
      navCourseLabel(c).toLowerCase().includes(q) ||
      c.blurb.toLowerCase().includes(q) ||
      c.steps.some(
        (s) =>
          s.id.toLowerCase().includes(q) ||
          s.title.toLowerCase().includes(q) ||
          s.summary.toLowerCase().includes(q),
      )
    );
  }

  const indexCurriculum = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CURRICULUM_COURSES.filter((c) => courseMatchesQuery(c, q));
  }, [query]);

  const indexFormats = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL_FORMAT_CARDS;
    return ALL_FORMAT_CARDS.filter(
      (f) =>
        f.id.toLowerCase().includes(q) ||
        f.title.toLowerCase().includes(q) ||
        f.summary.toLowerCase().includes(q) ||
        f.courseTitle.toLowerCase().includes(q),
    );
  }, [query]);

  const indexShelfPacks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SHELF_PACK_COURSES.filter((c) => courseMatchesQuery(c, q));
  }, [query]);

  const indexMethodPacks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return METHOD_PACK_COURSES.filter((c) => courseMatchesQuery(c, q));
  }, [query]);

  const indexArchivePacks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ARCHIVE_PACK_COURSES.filter((c) => courseMatchesQuery(c, q));
  }, [query]);

  const indexSkillPacks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SKILL_PACK_COURSES.filter((c) => courseMatchesQuery(c, q));
  }, [query]);

  const indexGamePacks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GAME_PACK_COURSES.filter((c) => courseMatchesQuery(c, q));
  }, [query]);

  const navSections = useMemo((): NavSection[] => {
    const sections: NavSection[] = [
      {
        key: "path",
        label: "מסלול",
        hint: "שיעורים לפי סדר",
        courses: indexCurriculum,
        showAllFormats: true,
      },
      {
        key: "method",
        label: "מהשיטה",
        hint: "פורמטים להעתקה",
        courses: indexMethodPacks,
      },
      {
        key: "archive",
        label: "מאגרים",
        hint: "סקריפטים לפי נושא",
        courses: indexArchivePacks,
      },
      {
        key: "games",
        label: "משחקים",
        hint: "Unity · Unreal · Quest",
        courses: indexGamePacks,
      },
      {
        key: "skills",
        label: "סקילים",
        hint: "הוראות לסוכן",
        courses: indexSkillPacks,
      },
    ];
    return sections.filter((s) => s.showAllFormats || s.courses.length > 0);
  }, [
    indexCurriculum,
    indexMethodPacks,
    indexArchivePacks,
    indexGamePacks,
    indexSkillPacks,
  ]);

  const filteredSteps = useMemo(() => {
    if (!activeCourse) return [];
    const q = query.trim().toLowerCase();
    if (!q) return activeCourse.steps;
    return activeCourse.steps.filter(
      (s) =>
        s.id.toLowerCase().includes(q) ||
        s.title.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q),
    );
  }, [activeCourse, query]);

  const filteredPackFormats = useMemo((): AcademyFormatCard[] => {
    if (!activeCourse || !activeIsPack) return [];
    const q = query.trim().toLowerCase();
    return activeCourse.steps
      .filter(
        (s) =>
          !q ||
          s.title.toLowerCase().includes(q) ||
          s.summary.toLowerCase().includes(q),
      )
      .map((step) => ({
        ...step,
        courseId: activeCourse.id,
        courseNumber: activeCourse.number,
        courseTitle: activeCourse.title,
      }));
  }, [activeCourse, activeIsPack, query]);

  function showToast() {
    setToast(true);
    setTimeout(() => setToast(false), 1600);
  }

  return (
    <div className="relative min-h-svh overflow-x-clip bg-[#070605] text-white">
      <div className="pointer-events-none fixed inset-0 z-0 academy-orb" aria-hidden />
      <div className="pointer-events-none fixed inset-0 z-0 academy-mesh" aria-hidden />
      <div className="pointer-events-none fixed inset-0 z-0 academy-grain" aria-hidden />
      <div className="pointer-events-none fixed inset-0 z-0 academy-vignette" aria-hidden />

      <SiteHeader active="websites" />

      <div className="relative z-10 border-b border-[#ff7a45]/12 bg-black/35 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1400px] items-center gap-3 px-3 py-2 sm:px-6 lg:px-8">
          <ModeSwitcher active="websites" />
          <p className="ms-auto hidden items-center gap-2 text-[12px] text-[#ff9a6c]/70 sm:flex">
            <Film className="size-3.5" />
            Academy · {ALL_FORMAT_CARDS.length} formats
          </p>
        </div>
      </div>

      <div className="relative z-10 mx-auto grid w-full min-w-0 max-w-[1400px] gap-0 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="min-w-0 w-full max-w-full overflow-hidden border-b border-white/[0.06] lg:sticky lg:top-[72px] lg:max-h-[calc(100svh-72px)] lg:overflow-y-auto lg:border-b-0 lg:border-r lg:border-[#ff7a45]/12">
          <div className="min-w-0 px-3 py-4 sm:px-6 lg:px-4 lg:py-6" dir="rtl">
            {navSections.map((section, sectionIdx) => (
              <div
                key={section.key}
                className={sectionIdx === 0 ? undefined : "mt-5"}
              >
                <div className="mb-2.5">
                  <p className="text-[11px] font-semibold tracking-[0.04em] text-[#ff9a6c]/90">
                    {section.label}
                  </p>
                  <p className="mt-0.5 text-[10px] text-white/35">{section.hint}</p>
                </div>
                <div className="chip-rail scrollbar-none">
                  {section.showAllFormats ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveId(null);
                        setQuery("");
                      }}
                      className={`min-h-[40px] rounded-xl px-3 py-2 text-[13px] font-semibold transition lg:w-full lg:text-right ${
                        activeId === null
                          ? "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08]"
                          : "bg-white/[0.04] text-white/60 hover:bg-white/[0.06] hover:text-white"
                      }`}
                    >
                      כל הפורמטים
                    </button>
                  ) : null}
                  {section.courses.map((c, i) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setActiveId(c.id);
                        setQuery("");
                      }}
                      className={`min-h-[40px] rounded-xl px-3 py-2 text-[13px] font-medium transition lg:w-full lg:text-right ${
                        activeId === c.id
                          ? "bg-[#ff7a45]/15 text-[#ffb08a] ring-1 ring-[#ff7a45]/35"
                          : "bg-white/[0.03] text-white/55 hover:bg-white/[0.06] hover:text-white/85"
                      }`}
                    >
                      <span
                        className="font-mono text-[10px] text-[#ff7a45]/55"
                        dir="ltr"
                      >
                        {String(i + 1).padStart(2, "0")}
                      </span>{" "}
                      <span
                        className="[font-family:var(--font-heebo),sans-serif]"
                        dir="rtl"
                      >
                        <MixedBidiText text={navCourseLabel(c)} />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </aside>

        <main className="relative mobile-dock-clear mobile-pad-x w-full min-w-0 max-w-full overflow-x-clip pt-5 sm:px-6 sm:pt-8 lg:px-10 lg:pt-10">
          <div
            className="pointer-events-none absolute inset-x-3 top-2 bottom-4 -z-10 academy-stage sm:inset-x-4 lg:inset-x-6"
            aria-hidden
          />
          {!activeCourse ? (
            <>
              <div className="mb-5 min-w-0" dir="rtl">
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#ff9a6c]/75 [direction:ltr] [text-align:right] sm:text-[11px]">
                  One card · one format
                </p>
                <h1 className="lib-hero-title mt-2 font-extrabold">
                  <span className="bg-gradient-to-l from-[#ff7a45] via-[#ffb35c] to-[#ffe0a8] bg-clip-text text-transparent">
                    Academy
                  </span>
                </h1>
                <p className="mt-2 max-w-lg text-[13px] leading-relaxed text-white/45 [font-family:var(--font-heebo),sans-serif] sm:text-[14px]">
                  כל פורמט בכרטיס משלו · פתח · העתק · בלי קישורי Drive.
                </p>
              </div>

              <div className="relative mb-5 min-w-0">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#ff7a45]/50" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="חיפוש פורמט…"
                  className="w-full rounded-2xl border border-[#ff7a45]/25 bg-black/55 py-3 pl-10 pr-3.5 text-[16px] text-white outline-none placeholder:text-white/30 focus:border-[#ff7a45]/50 sm:text-[14px]"
                  dir="rtl"
                />
              </div>

              {indexCurriculum.length > 0 && (
                <section className="mb-8" dir="rtl">
                  <p className="mb-1 text-[11px] font-semibold text-[#ff9a6c]/90">
                    מסלול
                  </p>
                  <p className="mb-3 text-[10px] text-white/35">שיעורים לפי סדר</p>
                  <div className="grid w-full min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
                    {indexCurriculum.map((course) => (
                      <CourseCard
                        key={course.id}
                        course={course}
                        onOpen={() => setActiveId(course.id)}
                      />
                    ))}
                  </div>
                </section>
              )}

              {indexFormats.length > 0 && (
                <section className="mb-8" dir="rtl">
                  <p className="mb-1 text-[11px] font-semibold text-[#ff9a6c]/90">
                    פורמטים מהשיטה
                  </p>
                  <p className="mb-3 text-[10px] text-white/35">
                    {indexFormats.length} כרטיסים להעתקה
                  </p>
                  <div className="grid w-full min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
                    {indexFormats.map((item) => (
                      <FormatCard
                        key={item.id}
                        item={item}
                        onOpen={() => setReading(item)}
                      />
                    ))}
                  </div>
                </section>
              )}

              {indexShelfPacks.length > 0 && (
                <section dir="rtl">
                  <p className="mb-1 text-[11px] font-semibold text-[#ff9a6c]/90">
                    מאגרים · משחקים · סקילים
                  </p>
                  <p className="mb-3 text-[10px] text-white/35">
                    פתח חבילה · {indexShelfPacks.length}
                  </p>
                  <div className="grid w-full min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
                    {indexShelfPacks.map((course) => (
                      <CourseCard
                        key={course.id}
                        course={course}
                        onOpen={() => setActiveId(course.id)}
                      />
                    ))}
                  </div>
                </section>
              )}

              {indexCurriculum.length === 0 &&
                indexFormats.length === 0 &&
                indexShelfPacks.length === 0 && (
                <p className="py-16 text-center text-white/40" dir="rtl">
                  לא נמצא — נסה חיפוש אחר
                </p>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setActiveId(null);
                  setQuery("");
                }}
                className="mb-4 inline-flex min-h-[40px] items-center gap-2 text-[13px] font-semibold text-white/55 transition hover:text-[#ffb08a]"
              >
                <ArrowLeft className="size-3.5" />
                כל הפורמטים
              </button>

              <div className="mb-5 min-w-0" dir="rtl">
                <p className="text-[11px] text-[#ff7a45]/70">
                  {activeIsPack
                    ? navPackGroup(activeCourse) === "method"
                      ? "מהשיטה"
                      : navPackGroup(activeCourse) === "skills"
                        ? "סקילים"
                        : navPackGroup(activeCourse) === "games"
                          ? "משחקים"
                          : "מאגר"
                    : "מסלול"}
                </p>
                <h1 className="mt-1.5 text-[clamp(1.6rem,7vw,2.8rem)] font-extrabold leading-tight tracking-tight text-white break-words [font-family:var(--font-heebo),sans-serif]">
                  <MixedBidiText text={navCourseLabel(activeCourse)} />
                </h1>
                <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-white/45 break-words [font-family:var(--font-heebo),sans-serif] sm:text-[14px]">
                  <MixedBidiText text={activeCourse.blurb} />
                </p>
              </div>

              <div className="relative mb-4 min-w-0">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#ff7a45]/50" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={activeIsPack ? "סנן פורמט…" : "סנן שלב…"}
                  className="w-full rounded-2xl border border-[#ff7a45]/25 bg-black/55 py-3 pl-10 pr-3.5 text-[16px] text-white outline-none placeholder:text-white/30 focus:border-[#ff7a45]/50 sm:text-[14px]"
                  dir="rtl"
                />
              </div>

              {activeIsPack ? (
                <>
                  <div className="grid w-full min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
                    {filteredPackFormats.map((item) => (
                      <FormatCard
                        key={item.id}
                        item={item}
                        onOpen={() => setReading(item)}
                      />
                    ))}
                  </div>
                  {filteredPackFormats.length === 0 && (
                    <p className="py-12 text-center text-white/40" dir="rtl">
                      אין פורמטים שמתאימים לחיפוש
                    </p>
                  )}
                </>
              ) : (
                <>
                  <ol className="w-full min-w-0 max-w-3xl list-none p-0">
                    {filteredSteps.map((step, i) => (
                      <StepRow
                        key={step.id}
                        item={step}
                        index={i}
                        courseId={activeCourse.id}
                        ctx={ctxFor(activeCourse.id)}
                        onCopied={showToast}
                        onOpen={(it) => setReading(it, activeCourse.id)}
                      />
                    ))}
                  </ol>
                  {filteredSteps.length === 0 && (
                    <p className="py-12 text-center text-white/40" dir="rtl">
                      אין שלבים שמתאימים לחיפוש
                    </p>
                  )}
                </>
              )}
            </>
          )}
        </main>
      </div>

      {toast && (
        <div className="animate-toast-in fixed bottom-[5.5rem] left-1/2 z-50 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-5 py-2.5 text-[13px] font-bold text-[#1a0e08] md:bottom-6">
          הועתק
        </div>
      )}

      {reading && (
        <FormatReader
          item={reading.item}
          courseId={reading.courseId}
          ctx={ctxFor(reading.courseId)}
          onClose={() => setReading(null)}
          onCopied={showToast}
        />
      )}

      <UnlockModal open={unlockTier !== null} onClose={() => setUnlockTier(null)} tier={unlockTier ?? "pro"} />
      <AdminTierSwitch />
    </div>
  );
}
