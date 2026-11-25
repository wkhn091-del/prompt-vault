"use client";

import Link from "next/link";
import type { CourseId } from "../../lib/courses/types";
import { examHref, stageHref, certificateHref } from "../../lib/courses/adapter";
import type { MapPayload } from "./CourseMap";

const ICON: Record<string, string> = {
  sprout:
    '<path d="M0 34 V-2" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M0 4 C-4 -18 -22 -26 -36 -22 C-34 -6 -20 6 0 4Z" stroke-width="0"/><path d="M0 -6 C4 -28 22 -36 36 -32 C34 -14 20 -4 0 -6Z" stroke-width="0"/>',
  toolbox:
    '<rect x="-34" y="-12" width="68" height="40" rx="7" stroke-width="0"/><path d="M-14 -12 V-24 H14 V-12" fill="none" stroke-width="6" stroke-linejoin="round"/><rect x="-34" y="2" width="68" height="5" fill="#0c0a09" stroke-width="0"/><rect x="-6" y="-2" width="12" height="13" rx="3" fill="#0c0a09" stroke-width="0"/>',
  page: '<path d="M-24 -34 H10 L26 -18 V34 H-24Z" fill="none" stroke-width="6" stroke-linejoin="round"/><path d="M10 -34 V-18 H26" fill="none" stroke-width="5"/><path d="M-14 -6 H16 M-14 6 H16 M-14 18 H6" stroke-width="5" stroke-linecap="round"/>',
  target:
    '<circle r="32" fill="none" stroke-width="6"/><circle r="18" fill="none" stroke-width="6"/><circle r="6" stroke-width="0"/>',
  rocket:
    '<path d="M0 -36 C16 -22 18 -4 12 12 H-12 C-18 -4 -16 -22 0 -36Z" stroke-width="0"/><circle cx="0" cy="-12" r="6" fill="#0c0a09"/><path d="M-12 4 L-24 18 L-10 16 M12 4 L24 18 L10 16" stroke-width="5" fill="none" stroke-linejoin="round"/><path d="M-5 20 L0 32 L5 20" stroke-width="5" fill="none"/>',
  search:
    '<circle cx="-6" cy="-6" r="22" fill="none" stroke-width="7"/><path d="M10 10 L30 30" stroke-width="9" stroke-linecap="round"/>',
  shield:
    '<path d="M0 -36 L30 -24 V2 C30 20 16 30 0 36 C-16 30 -30 20 -30 2 V-24Z" fill="none" stroke-width="6" stroke-linejoin="round"/><path d="M-13 0 L-3 10 L15 -10" fill="none" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
  briefcase:
    '<rect x="-34" y="-16" width="68" height="46" rx="7" stroke-width="0"/><path d="M-12 -16 V-28 H12 V-16" fill="none" stroke-width="6"/><rect x="-34" y="0" width="68" height="4" fill="#0c0a09" stroke-width="0"/>',
  star: '<path d="M0 -34 L9 -11 L34 -10 L14 5 L21 30 L0 16 L-21 30 L-14 5 L-34 -10 L-9 -11Z" stroke-width="0"/>',
  trophy:
    '<path d="M-20 -30 H20 V-6 C20 8 10 16 0 16 C-10 16 -20 8 -20 -6Z" stroke-width="0"/><path d="M-20 -24 H-32 C-32 -8 -24 -4 -18 -4 M20 -24 H32 C32 -8 24 -4 18 -4" fill="none" stroke-width="5"/><path d="M0 16 V26 M-16 32 H16" stroke-width="7" stroke-linecap="round"/>',
};

const TIER = [
  ["#6e2f17", "#b8532a", "#ff9a6c"],
  ["#a84a24", "#e07a45", "#ffb08a"],
  ["#ff7a45", "#ff9a6c", "#ffe0a8"],
  ["#ffb35c", "#ffd08a", "#fff4dc"],
  ["#ffe0a8", "#fff4dc", "#ffffff"],
] as const;

const W = 358;
const XL = 52;
const XR = W - 52;
const CX = W / 2;
const PITCH = 108;
const R = 26;
const RCUR = 30;

function hexPts(r: number) {
  return Array.from({ length: 6 }, (_, k) => {
    const a = (Math.PI / 180) * (60 * k + 30);
    return `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}

function pathD(pts: [number, number][]) {
  if (!pts.length) return "";
  let d = `M${pts[0]![0]},${pts[0]![1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]!;
    const [x1, y1] = pts[i]!;
    const dy = y1 - y0;
    d += ` C${x0},${y0 + dy * 0.48} ${x1},${y1 - dy * 0.48} ${x1},${y1}`;
  }
  return d;
}

function wrapMobileLabel(label: string) {
  const words = String(label).split(" ");
  const lines = [""];
  for (const w of words) {
    if ((lines[lines.length - 1] + " " + w).trim().length > 14 && lines.length < 2)
      lines.push(w);
    else lines[lines.length - 1] = (lines[lines.length - 1] + " " + w).trim();
  }
  if (lines[1] && lines[1].length > 18) lines[1] = lines[1].slice(0, 17) + "…";
  return lines;
}

function RtlText({
  children,
  x,
  y,
  fill,
  fontSize,
  fontWeight,
  textAnchor = "middle",
  fontFamily,
  letterSpacing,
}: {
  children: string;
  x: number;
  y: number;
  fill: string;
  fontSize: number;
  fontWeight?: number | string;
  textAnchor?: "start" | "middle" | "end";
  fontFamily?: string;
  letterSpacing?: string;
}) {
  return (
    <text
      x={x}
      y={y}
      fill={fill}
      fontSize={fontSize}
      fontWeight={fontWeight}
      textAnchor={textAnchor}
      dominantBaseline="central"
      fontFamily={fontFamily ?? "Heebo,sans-serif"}
      letterSpacing={letterSpacing}
      direction="rtl"
      style={{ direction: "rtl" }}
    >
      {"\u202B"}
      {children}
      {"\u202C"}
    </text>
  );
}

function SvgDefs({ uid }: { uid: string }) {
  return (
    <defs>
      <linearGradient id={`${uid}-gDone`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#ffe0a8" />
        <stop offset=".45" stopColor="#ff9a6c" />
        <stop offset="1" stopColor="#ff7a45" />
      </linearGradient>
      <radialGradient id={`${uid}-gCur`} cx=".5" cy=".35" r=".7">
        <stop offset="0" stopColor="#ffd08a" />
        <stop offset="1" stopColor="#ffb35c" />
      </radialGradient>
      <radialGradient id={`${uid}-gLock`} cx=".5" cy=".3" r=".8">
        <stop offset="0" stopColor="#211a15" />
        <stop offset="1" stopColor="#110e0c" />
      </radialGradient>
      <filter id={`${uid}-glow`} x="-80%" y="-80%" width="260%" height="260%">
        <feGaussianBlur stdDeviation="8" />
      </filter>
      <linearGradient id={`${uid}-gCert`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff4dc" />
        <stop offset=".5" stopColor="#ffd08a" />
        <stop offset="1" stopColor="#ff7a45" />
      </linearGradient>
    </defs>
  );
}

type StageNode = {
  kind: "stage";
  s: MapPayload["modules"][0]["stages"][0];
  x: number;
  y: number;
};
type MedalNode = {
  kind: "medal";
  m: MapPayload["modules"][0];
  x: number;
  y: number;
};

export function CourseMapMobile({
  courseId,
  map,
  examPassed,
  examUnlocked,
  completedIds,
  slugById,
  allowAllLinks = false,
}: {
  courseId: CourseId;
  map: MapPayload;
  examPassed?: boolean;
  examUnlocked: boolean;
  completedIds: string[];
  slugById: Record<string, string>;
  allowAllLinks?: boolean;
}) {
  const order = map.modules.flatMap((m) => m.stages.map((s) => s.id));
  const doneSet = new Set(completedIds);
  const firstOpen = order.find((oid) => !doneSet.has(oid));
  const currentId =
    map.current && !doneSet.has(map.current) ? map.current : (firstOpen ?? map.current);

  const stateOf = (id: string): "done" | "cur" | "lock" => {
    if (doneSet.has(id)) return "done";
    if (id === currentId) return "cur";
    return "lock";
  };
  const isClickable = (id: string) => {
    if (allowAllLinks || examUnlocked) return true;
    if (doneSet.has(id) || id === currentId) return true;
    const i = order.indexOf(id);
    if (i <= 0) return true;
    return doneSet.has(order[i - 1]!);
  };
  const modDone = (m: MapPayload["modules"][0]) =>
    m.stages.every((s) => doneSet.has(s.id));

  return (
    <div className="course-map-mobile mt-4" dir="rtl">
      {map.modules.map((m) => {
        const nodes: (StageNode | MedalNode)[] = [];
        let y = RCUR + 36;
        m.stages.forEach((s, i) => {
          const onRight = i % 2 === 0;
          const x = onRight ? XR : XL;
          if (i) y += PITCH;
          if (s.gate || s.id === currentId) y += 8;
          nodes.push({ kind: "stage", s, x, y });
        });
        y += PITCH + 8;
        nodes.push({ kind: "medal", m, x: CX, y });
        const H = y + 84;
        const pts = nodes.map((n) => [n.x, n.y] as [number, number]);
        const uid = `mm-${courseId}-${m.id}`;
        const earned = modDone(m);
        const donePts: [number, number][] = [];
        for (const n of nodes) {
          if (n.kind === "stage" && stateOf(n.s.id) !== "lock")
            donePts.push([n.x, n.y]);
          else if (n.kind === "medal" && earned && donePts.length)
            donePts.push([n.x, n.y]);
          else break;
        }
        const week = m.week ? ` · ${m.week}` : "";
        const [ta, tb, tc] = TIER[m.medal.tier] ?? TIER[0]!;

        return (
          <section key={m.id} className="relative">
            <div className="sticky top-0 z-[5] my-4 rounded-[14px] border border-[#2a211b] border-e-[3px] border-e-[#ff7a45] bg-[linear-gradient(180deg,#1c1512_0%,#16120f_100%)] px-3 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,.45)]">
              <p className="text-[11px] font-bold tracking-[0.04em] text-[#ff7a45]">
                {m.id} · {m.stages.length} שלבים{week} · מדליה: {m.medal.name}
              </p>
              <h2 className="mt-0.5 text-[16px] font-extrabold leading-snug text-[#f5ede6]">
                {m.title}
              </h2>
            </div>

            <svg
              className="mx-auto block w-full max-w-[358px] overflow-visible"
              viewBox={`0 0 ${W} ${H}`}
              aria-label={`מודול ${m.id}`}
            >
              <SvgDefs uid={uid} />
              <path
                d={pathD(pts)}
                fill="none"
                stroke="#2a211b"
                strokeWidth={10}
                strokeLinecap="round"
              />
              <path
                d={pathD(pts)}
                fill="none"
                stroke="#3a2e26"
                strokeWidth={2.2}
                strokeDasharray="2 9"
                strokeLinecap="round"
              />
              {donePts.length > 1 && (
                <path
                  d={pathD(donePts)}
                  fill="none"
                  stroke={`url(#${uid}-gDone)`}
                  strokeWidth={5.5}
                  strokeLinecap="round"
                />
              )}

              {nodes.map((n) => {
                if (n.kind === "medal") {
                  const icon = ICON[n.m.medal.icon] ?? ICON.star;
                  return (
                    <g
                      key={`medal-${n.m.id}`}
                      transform={`translate(${n.x},${n.y})`}
                      opacity={earned ? 1 : 0.38}
                    >
                      <defs>
                        <linearGradient
                          id={`${uid}-md`}
                          x1="0"
                          y1="0"
                          x2="1"
                          y2="1"
                        >
                          <stop offset="0" stopColor={tc} />
                          <stop offset=".5" stopColor={tb} />
                          <stop offset="1" stopColor={ta} />
                        </linearGradient>
                      </defs>
                      <polygon
                        points={hexPts(40)}
                        fill={`url(#${uid}-md)`}
                      />
                      <circle
                        r={28}
                        fill="#0c0a09"
                        stroke={tc}
                        strokeOpacity={0.5}
                      />
                      <g
                        transform="translate(0 -2) scale(0.5)"
                        fill={`url(#${uid}-md)`}
                        stroke={`url(#${uid}-md)`}
                        dangerouslySetInnerHTML={{ __html: icon! }}
                      />
                      <RtlText
                        x={0}
                        y={56}
                        fill={earned ? "#ffe0a8" : "#6f6259"}
                        fontSize={12}
                        fontWeight={700}
                      >
                        {n.m.medal.name}
                      </RtlText>
                      <text
                        x={0}
                        y={72}
                        fill={earned ? "#ff7a45" : "#4a3d34"}
                        fontSize={9}
                        fontWeight={700}
                        textAnchor="middle"
                        fontFamily='"JetBrains Mono",monospace'
                        letterSpacing="0.16em"
                      >
                        {earned ? "MEDAL ✓" : "MEDAL"}
                      </text>
                    </g>
                  );
                }

                const st = stateOf(n.s.id);
                const rad = st === "cur" ? RCUR : R;
                const unlocked = isClickable(n.s.id);
                const slug = slugById[n.s.id] ?? n.s.id;
                const href = unlocked ? stageHref(courseId, slug) : null;
                const onRight = n.x > CX;
                const lines = wrapMobileLabel(n.s.label);
                const lx = onRight ? n.x - rad - 12 : n.x + rad + 12;
                const anchor = onRight ? "start" : "end";

                const stageVisual = (
                  <g>
                    {st === "cur" && (
                      <>
                        <circle
                          cx={n.x}
                          cy={n.y}
                          r={rad + 16}
                          fill="#ffb35c"
                          opacity={0.32}
                          filter={`url(#${uid}-glow)`}
                        />
                        <circle
                          cx={n.x}
                          cy={n.y}
                          r={rad + 10}
                          fill="none"
                          stroke="#ffb35c"
                          strokeOpacity={0.5}
                          strokeWidth={1.6}
                          strokeDasharray="3 5"
                        />
                      </>
                    )}
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={rad}
                      fill={
                        st === "done"
                          ? `url(#${uid}-gDone)`
                          : st === "cur"
                            ? `url(#${uid}-gCur)`
                            : `url(#${uid}-gLock)`
                      }
                      stroke={st === "lock" ? "#3a2e26" : "none"}
                      strokeWidth={1.8}
                    />
                    {st === "done" && (
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r={rad - 5.5}
                        fill="none"
                        stroke="#070605"
                        strokeOpacity={0.25}
                        strokeWidth={1.8}
                      />
                    )}
                    <RtlText
                      x={n.x}
                      y={n.y}
                      fill={st === "lock" ? "#6f6259" : "#1a0f08"}
                      fontSize={String(n.s.n).length > 2 ? 15 : 18}
                      fontWeight={900}
                    >
                      {String(n.s.n)}
                    </RtlText>
                    {st === "done" && (
                      <g>
                        <circle
                          cx={n.x + rad * 0.72}
                          cy={n.y - rad * 0.72}
                          r={9}
                          fill="#070605"
                          stroke="#ff7a45"
                          strokeWidth={1.6}
                        />
                        <path
                          d={`M${n.x + rad * 0.72 - 4} ${n.y - rad * 0.72} L${n.x + rad * 0.72 - 0.5} ${n.y - rad * 0.72 + 3.5} L${n.x + rad * 0.72 + 4.5} ${n.y - rad * 0.72 - 3.5}`}
                          fill="none"
                          stroke="#ffe0a8"
                          strokeWidth={2}
                          strokeLinecap="round"
                        />
                      </g>
                    )}
                    {st === "lock" && (
                      <g>
                        <circle
                          cx={n.x + rad * 0.72}
                          cy={n.y - rad * 0.72}
                          r={9}
                          fill="#16120f"
                          stroke="#3a2e26"
                        />
                        <rect
                          x={n.x + rad * 0.72 - 4}
                          y={n.y - rad * 0.72 - 1}
                          width={8}
                          height={6.5}
                          rx={1.5}
                          fill="#6f6259"
                        />
                        <path
                          d={`M${n.x + rad * 0.72 - 2.4} ${n.y - rad * 0.72 - 1} V${n.y - rad * 0.72 - 3.4} A2.4 2.4 0 0 1 ${n.x + rad * 0.72 + 2.4} ${n.y - rad * 0.72 - 3.4} V${n.y - rad * 0.72 - 1}`}
                          fill="none"
                          stroke="#6f6259"
                          strokeWidth={1.6}
                        />
                      </g>
                    )}
                    {lines.map((l, i) => (
                      <RtlText
                        key={i}
                        x={lx}
                        y={n.y - 6 + i * 15}
                        fill={
                          st === "cur"
                            ? "#ffb35c"
                            : st === "done"
                              ? "#f5ede6"
                              : "#8a7b70"
                        }
                        fontSize={12.5}
                        fontWeight={st === "cur" ? 700 : 500}
                        textAnchor={anchor}
                      >
                        {l}
                      </RtlText>
                    ))}
                    {st === "cur" && (
                      <g>
                        <rect
                          x={n.x - 31}
                          y={n.y - rad - 38}
                          width={62}
                          height={20}
                          rx={10}
                          fill="#ffb35c"
                        />
                        <RtlText
                          x={n.x}
                          y={n.y - rad - 28}
                          fill="#1a0f08"
                          fontSize={11}
                          fontWeight={800}
                        >
                          אתה כאן
                        </RtlText>
                        <path
                          d={`M${n.x - 5} ${n.y - rad - 18} L${n.x} ${n.y - rad - 12} L${n.x + 5} ${n.y - rad - 18}Z`}
                          fill="#ffb35c"
                        />
                      </g>
                    )}
                    {n.s.gate && (
                      <g>
                        <rect
                          x={n.x - Math.max(48, n.s.gate.length * 3.6)}
                          y={n.y - rad - (st === "cur" ? 57 : 35)}
                          width={Math.max(96, n.s.gate.length * 7.2)}
                          height={18}
                          rx={7}
                          fill="#241a0e"
                          stroke="#ffe0a8"
                          strokeWidth={1.2}
                        />
                        <RtlText
                          x={n.x}
                          y={n.y - rad - (st === "cur" ? 48 : 26)}
                          fill="#ffe0a8"
                          fontSize={10}
                          fontWeight={800}
                        >
                          {n.s.gate}
                        </RtlText>
                      </g>
                    )}
                    {(n.s.bonus || []).map((b, bi) => {
                      const dir = onRight ? -1 : 1;
                      const bx = n.x + dir * (rad + 22 + bi * 36);
                      const by = n.y + rad + 8;
                      return (
                        <g key={b.id}>
                          <line
                            x1={n.x + dir * rad * 0.4}
                            y1={n.y + rad * 0.55}
                            x2={bx}
                            y2={by}
                            stroke="#ffb35c"
                            strokeWidth={1.4}
                            strokeDasharray="3 3"
                          />
                          <circle
                            cx={bx}
                            cy={by}
                            r={16}
                            fill="#241a0e"
                            stroke="#ffb35c"
                            strokeWidth={1.6}
                            strokeDasharray="4 3"
                          />
                          <text
                            x={bx}
                            y={by}
                            fill="#ffb35c"
                            fontSize={10}
                            fontWeight={700}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontFamily='"JetBrains Mono",monospace'
                          >
                            {b.id}
                          </text>
                        </g>
                      );
                    })}
                    {/* invisible hit target ≥44px */}
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={Math.max(rad, 22)}
                      fill="transparent"
                    />
                  </g>
                );

                return href ? (
                  <a key={n.s.id} href={href} style={{ cursor: "pointer" }}>
                    {stageVisual}
                  </a>
                ) : (
                  <g key={n.s.id} style={{ cursor: "not-allowed" }} opacity={0.95}>
                    <title>נעול</title>
                    {stageVisual}
                  </g>
                );
              })}
            </svg>
          </section>
        );
      })}

      {map.final && (
        <div className="mt-2">
          <div className="my-4 rounded-[14px] border border-[rgba(255,224,168,.35)] border-e-[3px] border-e-[#ffe0a8] bg-[linear-gradient(180deg,#241a0e_0%,#16120f_100%)] px-3 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,.45)]">
            <p className="text-[11px] font-bold tracking-[0.04em] text-[#ffe0a8]">
              FINAL · {map.final.questions} שאלות · ציון עובר {map.final.pass}% ·
              אפשר לנסות שוב
            </p>
            <h2 className="mt-0.5 text-[16px] font-extrabold text-[#f5ede6]">
              מבחן סיום ותעודה
            </h2>
          </div>

          <svg
            className="mx-auto block w-full max-w-[358px] overflow-visible"
            viewBox={`0 0 ${W} 280`}
            aria-label="מבחן סיום ותעודה"
          >
            <SvgDefs uid={`mm-${courseId}-final`} />
            {(() => {
              const exam = { x: XR, y: 70 };
              const cert = { x: XL, y: 200 };
              const pts: [number, number][] = [
                [exam.x, exam.y],
                [cert.x, cert.y],
              ];
              const unlocked = examUnlocked;
              const op = unlocked ? 1 : 0.55;
              const uid = `mm-${courseId}-final`;
              return (
                <>
                  <path
                    d={pathD(pts)}
                    fill="none"
                    stroke="#2a211b"
                    strokeWidth={10}
                    strokeLinecap="round"
                  />
                  <path
                    d={pathD(pts)}
                    fill="none"
                    stroke="#3a2e26"
                    strokeWidth={2.2}
                    strokeDasharray="2 9"
                    strokeLinecap="round"
                  />
                  <g
                    transform={`translate(${exam.x},${exam.y})`}
                    opacity={op}
                  >
                    <circle
                      r={50}
                      fill="#ffe0a8"
                      opacity={0.1}
                      filter={`url(#${uid}-glow)`}
                    />
                    <circle
                      r={40}
                      fill={`url(#${uid}-gLock)`}
                      stroke="#ffe0a8"
                      strokeWidth={2.4}
                    />
                    <circle
                      r={46}
                      fill="none"
                      stroke="#ffe0a8"
                      strokeOpacity={0.45}
                      strokeWidth={1.3}
                      strokeDasharray="3 5"
                    />
                    <g transform="translate(0,-4)">
                      <rect
                        x={-14}
                        y={-17}
                        width={28}
                        height={34}
                        rx={4}
                        fill="none"
                        stroke="#ffe0a8"
                        strokeWidth={2.4}
                      />
                      {[-7, 2, 11].map((yy) => (
                        <g key={yy}>
                          <path
                            d={`M-8 ${yy} l3 3 l5 -6`}
                            fill="none"
                            stroke="#ff7a45"
                            strokeWidth={2.2}
                            strokeLinecap="round"
                          />
                          <line
                            x1={2}
                            y1={yy + 1}
                            x2={9}
                            y2={yy + 1}
                            stroke="#ffe0a8"
                            strokeWidth={2}
                            strokeLinecap="round"
                          />
                        </g>
                      ))}
                    </g>
                  </g>
                  <RtlText
                    x={exam.x - 52}
                    y={exam.y - 8}
                    fill="#f5ede6"
                    fontSize={14}
                    fontWeight={800}
                    textAnchor="start"
                  >
                    מבחן סיום
                  </RtlText>
                  <RtlText
                    x={exam.x - 52}
                    y={exam.y + 12}
                    fill="#8a7b70"
                    fontSize={11}
                    textAnchor="start"
                  >
                    {`${map.final.questions} שאלות · 80% לעבור`}
                  </RtlText>
                  {!unlocked && (
                    <g>
                      <circle
                        cx={exam.x + 28}
                        cy={exam.y - 28}
                        r={11}
                        fill="#16120f"
                        stroke="#3a2e26"
                      />
                      <rect
                        x={exam.x + 28 - 4.5}
                        y={exam.y - 28}
                        width={9}
                        height={7}
                        rx={1.6}
                        fill="#b9a89b"
                      />
                    </g>
                  )}
                  {unlocked ? (
                    <a href={examHref(courseId)}>
                      <circle
                        cx={exam.x}
                        cy={exam.y}
                        r={44}
                        fill="transparent"
                      />
                    </a>
                  ) : null}

                  <g
                    transform={`translate(${cert.x},${cert.y})`}
                    opacity={op}
                  >
                    <circle
                      r={62}
                      fill="#ffb35c"
                      opacity={0.14}
                      filter={`url(#${uid}-glow)`}
                    />
                    <polygon
                      points={hexPts(50)}
                      fill={`url(#${uid}-gCert)`}
                    />
                    <circle
                      r={38}
                      fill="#0c0a09"
                      stroke="#fff4dc"
                      strokeOpacity={0.6}
                    />
                    <g
                      transform="translate(0 -3) scale(0.62)"
                      fill={`url(#${uid}-gCert)`}
                      stroke={`url(#${uid}-gCert)`}
                      dangerouslySetInnerHTML={{ __html: ICON.trophy! }}
                    />
                  </g>
                  <RtlText
                    x={cert.x + 58}
                    y={cert.y - 8}
                    fill="#ffe0a8"
                    fontSize={16}
                    fontWeight={900}
                    textAnchor="end"
                  >
                    תעודה
                  </RtlText>
                  <RtlText
                    x={cert.x + 58}
                    y={cert.y + 14}
                    fill="#8a7b70"
                    fontSize={11}
                    textAnchor="end"
                  >
                    PDF · שם + מזהה ייחודי
                  </RtlText>
                  {examPassed ? (
                    <a href={certificateHref(courseId)}>
                      <circle
                        cx={cert.x}
                        cy={cert.y}
                        r={52}
                        fill="transparent"
                      />
                    </a>
                  ) : null}
                </>
              );
            })()}
          </svg>
        </div>
      )}

      {map.bonusList.length > 0 && (
        <div className="mt-4 flex flex-col gap-2">
          {map.bonusList.map((b) => {
            const open =
              allowAllLinks ||
              !b.unlocksAfterId ||
              doneSet.has(b.unlocksAfterId);
            const slug = slugById[b.stageId];
            const href = open && slug ? stageHref(courseId, slug) : null;
            const body = (
              <div className="flex items-center gap-2.5 rounded-[14px] border border-dashed border-[rgba(255,179,92,.45)] bg-[#16120f] px-3 py-2.5">
                <code className="grid size-10 shrink-0 place-items-center rounded-full border-[1.5px] border-dashed border-[#ffb35c] font-mono text-[12px] font-bold text-[#ffb35c]">
                  {b.id}
                </code>
                <div className="min-w-0">
                  <b className="block text-[13.5px] font-bold leading-snug text-[#f5ede6]">
                    {b.title}
                  </b>
                  <small className="mt-0.5 block text-[11px] text-[#6f6259]">
                    נפתח אחרי שלב {b.after} · לא חובה
                  </small>
                </div>
              </div>
            );
            return href ? (
              <Link key={b.id} href={href}>
                {body}
              </Link>
            ) : (
              <div key={b.id} className="opacity-70">
                {body}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
