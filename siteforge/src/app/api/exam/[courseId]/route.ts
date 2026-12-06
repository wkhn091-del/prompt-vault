import { NextResponse } from "next/server";
import { listCourseIds, loadExam } from "../../../../lib/courses/load";
import {
  gradeExam,
  prepareExamAttempt,
} from "../../../../lib/courses/exam-server";
import type { CourseId } from "../../../../lib/courses/types";
import { auditLog } from "../../../../lib/audit-log";
import { clientIp, rateLimit } from "../../../../lib/rate-limit";

function parseAnswers(raw: unknown): Record<string, string> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof k !== "string" || k.length > 80) return null;
    if (typeof v !== "string" || v.length > 500) return null;
    out[k] = v;
  }
  return out;
}

export async function GET(
  req: Request,
  ctx: { params: Promise<{ courseId: string }> },
) {
  const ip = clientIp(req);
  const limited = rateLimit(`sf-exam-get:${ip}`, 40, 60_000);
  if (!limited.ok) {
    auditLog("rate_limited", { route: "exam.get", ip });
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { courseId: raw } = await ctx.params;
  if (!listCourseIds().includes(raw as CourseId)) {
    auditLog("exam.denied", { reason: "not_found", courseId: raw, ip });
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  const courseId = raw as CourseId;
  const exam = loadExam(courseId);
  const attempt = prepareExamAttempt(exam);
  auditLog("exam.get", { courseId, ip });
  return NextResponse.json(attempt);
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ courseId: string }> },
) {
  const ip = clientIp(req);
  const limited = rateLimit(`sf-exam-post:${ip}`, 20, 60_000);
  if (!limited.ok) {
    auditLog("rate_limited", { route: "exam.post", ip });
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { courseId: raw } = await ctx.params;
  if (!listCourseIds().includes(raw as CourseId)) {
    auditLog("exam.denied", { reason: "not_found", courseId: raw, ip });
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  const courseId = raw as CourseId;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid input." }, { status: 400 });
  }
  const rec = body as Record<string, unknown>;
  const attemptToken =
    typeof rec.attemptToken === "string" ? rec.attemptToken.trim() : "";
  const name = typeof rec.name === "string" ? rec.name.trim().slice(0, 120) : "";
  const answers = parseAnswers(rec.answers);
  if (!attemptToken || attemptToken.length > 500 || !answers) {
    return NextResponse.json({ error: "Invalid input." }, { status: 400 });
  }

  try {
    const exam = loadExam(courseId);
    const result = gradeExam(
      courseId,
      attemptToken,
      answers,
      name,
      exam,
    );
    auditLog("exam.submit", { courseId, ip });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Attempt expired." }, { status: 400 });
  }
}
