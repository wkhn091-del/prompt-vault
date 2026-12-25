import "server-only";
import { randomUUID } from "node:crypto";
import { spawn, execFile } from "node:child_process";
import { unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { GeminiContent, StreamResult } from "./gemini";
import { THOUGHT_CLOSE, THOUGHT_OPEN } from "./stream-protocol";

/**
 * Claude Code CLI as a provider, for local runs only. Never on Vercel, and
 * only when the request itself came to localhost. The CLI runs outside the
 * repo with no tools, MCP servers or skills; our system prompt replaces its
 * own (from a temp file) and the conversation goes on stdin.
 */

const IDLE_MS = 120_000;
let detected: { at: number; ok: boolean } | null = null;

function isLocalHost(req: Request): boolean {
  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").toLowerCase();
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
}

/** Is the CLI installed? Cached for 5 minutes. */
async function cliInstalled(): Promise<boolean> {
  if (detected && Date.now() - detected.at < 5 * 60_000) return detected.ok;
  const ok = await new Promise<boolean>((resolve) => {
    execFile(process.platform === "win32" ? "where" : "which", ["claude"], { timeout: 3000, windowsHide: true }, (err, out) =>
      resolve(!err && Boolean(String(out).trim())),
    );
  });
  detected = { at: Date.now(), ok };
  return ok;
}

export async function localClaudeAvailable(req: Request): Promise<boolean> {
  if (process.env.VERCEL || process.env.OMEK_DISABLE_LOCAL_CLAUDE) return false;
  if (!isLocalHost(req)) return false;
  return cliInstalled();
}

function transcript(contents: GeminiContent[]): string {
  const turns = contents
    .map((c) => `<${c.role === "model" ? "assistant" : "user"}>\n${c.parts.map((p) => p.text).join("")}\n</${c.role === "model" ? "assistant" : "user"}>`)
    .join("\n\n");
  return `The conversation so far (answer the last user turn, as the assistant):\n\n${turns}`;
}

type CliEvent = {
  type?: string;
  event?: { type?: string; delta?: { type?: string; text?: string; thinking?: string } };
  message?: { content?: { type?: string; text?: string }[] };
  error?: string;
  is_error?: boolean;
  result?: string;
};

/**
 * Streams one reply from `claude -p` in the shared wire format. Resolves only
 * once the CLI produced real output, so its errors (usage limits, login) come
 * back as a failed result instead of being shown as an answer.
 */
export async function streamLocalClaude(opts: {
  system: string;
  contents: GeminiContent[];
  signal?: AbortSignal;
}): Promise<StreamResult> {
  const model = "claude-code";
  const fail = (reason: "unavailable" | "quota"): StreamResult => ({ ok: false, reason, attempts: [{ model, status: 0 }] });

  const sysFile = join(tmpdir(), `omek-claude-${randomUUID()}.txt`);
  try {
    await writeFile(sysFile, opts.system, "utf8");
  } catch {
    return fail("unavailable");
  }
  const cleanup = () => void unlink(sysFile).catch(() => undefined);

  // With shell: true (needed for claude.cmd on Windows) arguments are joined into one command line.
  const win = process.platform === "win32";
  const args = [
    "-p",
    "--output-format",
    "stream-json",
    "--verbose",
    "--include-partial-messages",
    "--tools",
    win ? '""' : "",
    "--strict-mcp-config",
    "--disable-slash-commands",
    "--system-prompt-file",
    win ? `"${sysFile}"` : sysFile,
  ];
  let child: ReturnType<typeof spawn>;
  try {
    child = spawn("claude", args, { cwd: tmpdir(), shell: win, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
  } catch {
    cleanup();
    return fail("unavailable");
  }
  const kill = () => {
    if (!child.killed) child.kill();
  };
  opts.signal?.addEventListener("abort", kill, { once: true });
  child.stdin!.on("error", () => undefined);
  child.stdin!.end(transcript(opts.contents));

  const enc = new TextEncoder();
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  let closed = false;
  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
    cancel() {
      kill();
    },
  });
  const close = () => {
    if (closed) return;
    closed = true;
    try {
      controller.close();
    } catch {
      /* already closed */
    }
  };

  return new Promise<StreamResult>((resolve) => {
    let settled = false;
    let sawText = false;
    let fallbackText = "";
    let buf = "";
    let timer: ReturnType<typeof setTimeout> | undefined;

    const settle = (r: StreamResult) => {
      if (settled) return;
      settled = true;
      resolve(r);
    };
    const emit = (s: string) => {
      if (closed) return;
      controller.enqueue(enc.encode(s));
    };
    const bump = () => {
      clearTimeout(timer);
      timer = setTimeout(kill, IDLE_MS);
    };
    bump();

    child.stdout!.on("data", (chunk: Buffer) => {
      bump();
      buf += chunk.toString("utf8");
      let idx: number;
      while ((idx = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (!line) continue;
        let ev: CliEvent;
        try {
          ev = JSON.parse(line);
        } catch {
          continue;
        }
        if (ev.type === "stream_event" && ev.event?.type === "content_block_delta") {
          const d = ev.event.delta;
          if (d?.type === "text_delta" && d.text) {
            sawText = true;
            emit(d.text);
            settle({ ok: true, model, stream, attempts: [{ model, status: 200 }] });
          } else if (d?.type === "thinking_delta" && d.thinking) {
            emit(`${THOUGHT_OPEN}${d.thinking}${THOUGHT_CLOSE}`);
          }
        } else if (ev.type === "assistant" && !ev.error) {
          fallbackText += (ev.message?.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join("");
        } else if (ev.type === "result") {
          if (!sawText && (ev.is_error || !fallbackText)) {
            const msg = `${ev.result ?? ""}`.toLowerCase();
            settle(fail(/limit|quota|credit|usage/.test(msg) ? "quota" : "unavailable"));
            kill();
          } else if (!sawText) {
            emit(fallbackText);
            settle({ ok: true, model, stream, attempts: [{ model, status: 200 }] });
          }
        }
      }
    });

    const done = () => {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", kill);
      cleanup();
      settle(fail("unavailable"));
      close();
    };
    child.on("close", done);
    child.on("error", done);
  });
}
