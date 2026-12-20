import { NextResponse } from "next/server";

/** Liveness only — no versions, env, or internals. */
export async function GET() {
  return new NextResponse("OK", {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
