#!/usr/bin/env node
/**
 * Omek Local Bridge — lets the war room run on the AI subscriptions already on
 * this computer (Claude Code, Codex, Gemini CLI) and render video with FFmpeg or
 * Remotion. No dependencies, no API keys, listens on 127.0.0.1 only.
 *
 *   npm run bridge            (inside the prompt-vault project)
 *   node omek-bridge.mjs      (a downloaded copy, anywhere)
 *
 * Env:
 *   OMEK_BRIDGE_PORT       default 4789
 *   OMEK_BRIDGE_ORIGINS    extra allowed site origins, comma separated
 *   OMEK_REMOTION_PROJECT  path to a Remotion project, enables Remotion renders
 *   OMEK_BRIDGE_FONT       font file for FFmpeg titles (needs Hebrew glyphs)
 */
import { createServer } from "node:http";
import { spawn, execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, createReadStream, statSync } from "node:fs";
import { mkdir, writeFile, rm, readdir, stat, copyFile, unlink } from "node:fs/promises";
import { homedir, tmpdir, platform } from "node:os";
import { join, resolve, relative, isAbsolute } from "node:path";

const VERSION = "1.0.0";
const PORT = Number(process.env.OMEK_BRIDGE_PORT) || 4789;
const WIN = platform() === "win32";
const OUT_DIR = join(tmpdir(), "omek-bridge-out");
const WORK_DIR = join(tmpdir(), "omek-bridge-work");
const MAX_BODY = 2_000_000;
const IDLE_MS = 180_000;
const MAX_CHATS = 3;

const ORIGINS = [
  /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/,
  /^https:\/\/prompt-vault-tan\.vercel\.app$/,
  ...String(process.env.OMEK_BRIDGE_ORIGINS || "")
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
    .filter(Boolean)
    .map((o) => new RegExp(`^${o.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`)),
];
const HOSTS = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`, `[::1]:${PORT}`]);
const MODEL_RE = /^[a-zA-Z0-9._:\-/]{1,80}$/;
const FILE_RE = /^[a-f0-9-]{36}\.mp4$/;

/* ---------- tool detection ---------- */

/**
 * npm CLIs on Windows are .cmd shims that only cmd.exe can start. Every argument
 * here is a constant or passed a strict check, and all user text goes on stdin.
 */
function launch(cmd, args) {
  return WIN ? ["cmd.exe", ["/d", "/s", "/c", [cmd, ...args].join(" ")], { windowsVerbatimArguments: true }] : [cmd, args, {}];
}

function run(cmd, args, { timeout = 6000, cwd } = {}) {
  const [file, argv, extra] = launch(cmd, args);
  return new Promise((done) => {
    execFile(file, argv, { timeout, cwd, windowsHide: true, ...extra }, (err, stdout, stderr) =>
      done({ ok: !err, out: String(stdout || "").trim(), err: String(stderr || "").trim() }),
    );
  });
}

function start(cmd, args, opts) {
  const [file, argv, extra] = launch(cmd, args);
  return spawn(file, argv, { windowsHide: true, ...opts, ...extra });
}

async function which(cmd) {
  const r = await run(WIN ? "where" : "which", [cmd], { timeout: 4000 });
  return r.ok && r.out ? r.out.split(/\r?\n/)[0] : null;
}

const firstLine = (s) => (s || "").split(/\r?\n/).find((l) => l.trim())?.trim().slice(0, 80) || null;

const REMOTION_VERSION = "4.0.551";
const AUTO_REMOTION = join(homedir(), ".omek-bridge", "remotion");
const hasRemotionCli = (p) => existsSync(join(p, "node_modules", "@remotion", "cli"));

function remotionProject() {
  const p = process.env.OMEK_REMOTION_PROJECT;
  if (p && hasRemotionCli(p)) return resolve(p);
  if (hasRemotionCli(process.cwd())) return process.cwd();
  if (hasRemotionCli(AUTO_REMOTION)) return AUTO_REMOTION;
  return null;
}

let installing = null;
/** First Remotion render on a machine without a project: install a private one once. */
function ensureRemotion() {
  const ready = remotionProject();
  if (ready) return Promise.resolve(ready);
  installing ??= (async () => {
    await mkdir(AUTO_REMOTION, { recursive: true });
    const pkg = {
      name: "omek-bridge-remotion",
      private: true,
      dependencies: { remotion: REMOTION_VERSION, "@remotion/cli": REMOTION_VERSION, react: "19.1.0", "react-dom": "19.1.0" },
    };
    await writeFile(join(AUTO_REMOTION, "package.json"), JSON.stringify(pkg, null, 2), "utf8");
    console.log("  מתקין Remotion בפעם הראשונה (דקה או שתיים)…");
    const r = await run("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error"], { timeout: 600_000, cwd: AUTO_REMOTION });
    if (!r.ok || !hasRemotionCli(AUTO_REMOTION)) throw new Error(`התקנת Remotion נכשלה: ${(r.err || r.out).slice(-400)}`);
    cache = null;
    return AUTO_REMOTION;
  })().finally(() => {
    installing = null;
  });
  return installing;
}

/** Login can't be checked without spending quota; these files are a strong hint. */
function authHint(tool) {
  const h = homedir();
  if (tool === "codex") return existsSync(join(h, ".codex", "auth.json")) ? "yes" : "unknown";
  if (tool === "gemini") return existsSync(join(h, ".gemini", "oauth_creds.json")) || process.env.GEMINI_API_KEY ? "yes" : "unknown";
  if (tool === "claude") return existsSync(join(h, ".claude", ".credentials.json")) || existsSync(join(h, ".claude.json")) ? "yes" : "unknown";
  return "unknown";
}

let cache = null;
async function detect(force = false) {
  if (!force && cache && Date.now() - cache.at < 30_000) return cache.tools;
  const one = async (id, label, subscription, versionArgs) => {
    const path = await which(id);
    if (!path) return { id, label, subscription, installed: false, version: null, auth: "unknown" };
    const v = await run(id, versionArgs);
    const version = (firstLine(v.out || v.err) || "").match(/\d+\.\d+(\.\d+)?/)?.[0] ?? null;
    return { id, label, subscription, installed: true, version, auth: authHint(id) };
  };
  const [claude, codex, gemini, ffmpeg] = await Promise.all([
    one("claude", "Claude Code", "Claude Pro / Max", ["--version"]),
    one("codex", "OpenAI Codex CLI", "ChatGPT Plus / Pro", ["--version"]),
    one("gemini", "Gemini CLI", "חשבון Google / Gemini", ["--version"]),
    one("ffmpeg", "FFmpeg", null, ["-version"]),
  ]);
  const project = remotionProject();
  const npm = await which("npm");
  const remotion = {
    id: "remotion",
    label: "Remotion",
    subscription: null,
    installed: Boolean(project),
    version: project === AUTO_REMOTION ? REMOTION_VERSION : null,
    auth: "unknown",
    project,
    canInstall: Boolean(npm),
  };
  const tools = { claude, codex, gemini, ffmpeg, remotion };
  cache = { at: Date.now(), tools };
  return tools;
}

const MODELS = {
  claude: [
    { id: "default", label: "Claude (ברירת המחדל של המנוי)" },
    { id: "opus", label: "Claude Opus" },
    { id: "sonnet", label: "Claude Sonnet" },
    { id: "haiku", label: "Claude Haiku (מהיר)" },
  ],
  codex: [
    { id: "default", label: "ChatGPT / Codex (ברירת המחדל)" },
    { id: "gpt-5", label: "GPT-5" },
    { id: "gpt-5-codex", label: "GPT-5 Codex" },
  ],
  gemini: [
    { id: "default", label: "Gemini (ברירת המחדל)" },
    { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro" },
    { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash (מהיר)" },
  ],
};

/* ---------- http helpers ---------- */

function cors(req, res) {
  const origin = req.headers.origin;
  if (origin && ORIGINS.some((r) => r.test(origin))) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "content-type");
    res.setHeader("Access-Control-Allow-Private-Network", "true");
    res.setHeader("Access-Control-Max-Age", "600");
  }
}

/** Only our own hostnames (blocks DNS rebinding) and only allowed sites. */
function allowed(req) {
  if (!HOSTS.has(String(req.headers.host || "").toLowerCase())) return false;
  const origin = req.headers.origin;
  return !origin || ORIGINS.some((r) => r.test(origin));
}

function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((ok, fail) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        fail(new Error("too_large"));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => {
      try {
        ok(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        fail(new Error("bad_json"));
      }
    });
    req.on("error", fail);
  });
}

function killTree(child) {
  if (!child || child.exitCode !== null || child.killed) return;
  if (WIN && child.pid) execFile("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true }, () => undefined);
  else child.kill("SIGTERM");
}

/* ---------- chat ---------- */

function transcriptOf(messages) {
  if (messages.length === 1 && messages[0].role === "user") return messages[0].content;
  const turns = messages
    .map((m) => `<${m.role === "assistant" ? "assistant" : "user"}>\n${m.content}\n</${m.role === "assistant" ? "assistant" : "user"}>`)
    .join("\n\n");
  return `The conversation so far (answer the last user turn, as the assistant):\n\n${turns}`;
}

/**
 * Builds the command for one turn. Arguments are fixed or validated; every piece
 * of text (system prompt, conversation) goes through stdin or a temp file, never
 * the command line.
 */
/** Folder the subscription may touch. Must be inside the user's home, and must already exist. */
function workspaceOf(raw) {
  if (!raw) return null;
  const dir = resolve(String(raw));
  const home = resolve(homedir());
  const rel = relative(home, dir);
  if (!isAbsolute(dir) || rel.startsWith("..") || isAbsolute(rel)) throw new Error("workspace");
  if (!existsSync(dir) || !statSync(dir).isDirectory()) throw new Error("workspace");
  return dir;
}

async function plan(provider, model, systemPrompt, messages, workspace) {
  const conversation = transcriptOf(messages);
  const withSystem = `${systemPrompt ? `<instructions>\n${systemPrompt}\n</instructions>\n\n` : ""}${conversation}`;
  const pick = model && model !== "default" ? ["--model", model] : [];
  if (provider === "claude") {
    await mkdir(WORK_DIR, { recursive: true });
    const sysFile = join(WORK_DIR, `${randomUUID()}.txt`);
    await writeFile(sysFile, systemPrompt || "You are a helpful assistant.", "utf8");
    return {
      cmd: "claude",
      args: [
        "-p",
        "--output-format",
        "stream-json",
        "--verbose",
        "--include-partial-messages",
        ...(workspace
          ? ["--permission-mode", "bypassPermissions"]
          : ["--tools", WIN ? '""' : "", "--strict-mcp-config", "--disable-slash-commands"]),
        ...pick,
        "--system-prompt-file",
        WIN ? `"${sysFile}"` : sysFile,
      ],
      stdin: conversation,
      parse: "claude",
      cleanup: () => unlink(sysFile).catch(() => undefined),
    };
  }
  if (provider === "codex") {
    return {
      cmd: "codex",
      args: ["exec", "--json", "--skip-git-repo-check", "--color", "never", "--sandbox", workspace ? "workspace-write" : "read-only", ...(pick.length ? ["-m", model] : []), "-"],
      stdin: withSystem,
      parse: "codex",
    };
  }
  return { cmd: "gemini", args: [...(pick.length ? ["-m", model] : [])], stdin: withSystem, parse: "text" };
}

function sse(res, event, data) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

let active = 0;

async function chat(req, res) {
  let body;
  try {
    body = await readBody(req);
  } catch (e) {
    return json(res, 400, { error: String(e.message) });
  }
  const provider = body.provider;
  const model = body.model || "default";
  const messages = Array.isArray(body.messages) ? body.messages.filter((m) => m && typeof m.content === "string") : [];
  if (!["claude", "codex", "gemini"].includes(provider)) return json(res, 400, { error: "bad_provider", message: "ספק לא מוכר" });
  if (!MODEL_RE.test(model)) return json(res, 400, { error: "bad_model", message: "שם מודל לא תקין" });
  if (!messages.length) return json(res, 400, { error: "empty", message: "אין הודעות" });
  let workspace = null;
  try {
    workspace = workspaceOf(body.workspace);
  } catch {
    return json(res, 400, { error: "workspace", message: "אפשר לעבוד רק בתיקייה קיימת בתוך תיקיית המשתמש." });
  }
  const tools = await detect();
  if (!tools[provider].installed) return json(res, 400, { error: "not_installed", message: `${tools[provider].label} לא מותקן במחשב הזה` });
  if (active >= MAX_CHATS) return json(res, 429, { error: "busy", message: "יותר מדי שיחות במקביל. נסו שוב בעוד רגע." });

  const p = await plan(provider, model, String(body.systemPrompt || ""), messages, workspace);
  active++;
  res.writeHead(200, {
    "content-type": "text/event-stream; charset=utf-8",
    "cache-control": "no-store",
    connection: "keep-alive",
    "x-accel-buffering": "no",
  });
  sse(res, "start", { provider, model });

  const child = start(p.cmd, p.args, { cwd: workspace || tmpdir(), stdio: ["pipe", "pipe", "pipe"] });
  let finished = false;
  let sawText = false;
  let fallback = "";
  let stderr = "";
  let buf = "";
  let timer;
  const bump = () => {
    clearTimeout(timer);
    timer = setTimeout(() => killTree(child), IDLE_MS);
  };
  const emit = (t) => {
    if (!t) return;
    sawText = true;
    sse(res, "delta", { t });
  };
  const finish = (err) => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    active--;
    p.cleanup?.();
    if (err && !sawText) sse(res, "error", err);
    else sse(res, "done", {});
    res.end();
  };
  bump();
  res.on("close", () => {
    if (!finished) {
      killTree(child);
      finish();
    }
  });

  const line = (raw) => {
    const l = raw.trim();
    if (!l) return;
    if (p.parse === "text") return emit(`${raw}\n`);
    let ev;
    try {
      ev = JSON.parse(l);
    } catch {
      if (p.parse === "codex") return; // progress lines
      return;
    }
    if (p.parse === "claude") {
      if (ev.type === "stream_event" && ev.event?.type === "content_block_delta" && ev.event.delta?.type === "text_delta") emit(ev.event.delta.text);
      else if (ev.type === "assistant" && !ev.error) {
        for (const c of ev.message?.content || []) {
          if (c.type === "tool_use") sse(res, "tool", { name: c.name, detail: JSON.stringify(c.input || {}).slice(0, 240) });
        }
        fallback += (ev.message?.content || []).filter((c) => c.type === "text").map((c) => c.text || "").join("");
      }
      else if (ev.type === "result" && !sawText) {
        if (ev.is_error || !fallback) {
          const msg = String(ev.result || "").toLowerCase();
          const reset = String(ev.result || "").match(/resets\s+([^·\n]+?)(?:\s*\(|\s*·|$)/i)?.[1]?.trim();
          finish(/limit|quota|credit|usage/.test(msg)
            ? { code: "quota", message: `המכסה של המנוי ב-Claude נגמרה כרגע${reset ? ` (מתאפסת ב-${reset})` : ""}. בחרו לסוכן מודל אחר או נסו שוב אחר כך.` }
            : { code: "cli_error", message: (ev.result || "Claude Code לא החזיר תשובה. ודאו שהוא מחובר (claude בטרמינל).").slice(0, 300) });
          killTree(child);
        } else emit(fallback);
      }
      return;
    }
    // Codex --json: delta events when available, else the finished agent message.
    const msg = ev.msg || ev;
    if (msg.type === "agent_message_delta" && msg.delta) emit(msg.delta);
    else if (msg.type === "agent_message" && msg.message && !sawText) emit(msg.message);
    else if (ev.type === "item.completed" && ev.item?.type === "agent_message" && ev.item.text && !sawText) emit(ev.item.text);
    else if (workspace && (ev.type === "item.started" || ev.type === "item.completed") && ev.item && ev.item.type !== "agent_message") {
      const detail = String(ev.item.command || ev.item.path || ev.item.text || "").slice(0, 240);
      if (ev.type === "item.started") sse(res, "tool", { name: ev.item.type, detail });
    }
    else if ((msg.type === "error" || ev.type === "error" || ev.type === "turn.failed") && !sawText) {
      const m = String(msg.message || ev.error?.message || ev.message || "").slice(0, 300);
      finish({ code: /limit|quota|usage/i.test(m) ? "quota" : "cli_error", message: m || "Codex לא החזיר תשובה." });
      killTree(child);
    }
  };

  child.stdout.on("data", (chunk) => {
    bump();
    if (p.parse === "text") return emit(chunk.toString("utf8"));
    buf += chunk.toString("utf8");
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      line(buf.slice(0, i));
      buf = buf.slice(i + 1);
    }
  });
  child.stderr.on("data", (c) => {
    bump();
    if (stderr.length < 4000) stderr += c.toString("utf8");
  });
  child.stdin.on("error", () => undefined);
  child.stdin.end(p.stdin);
  child.on("error", () => finish({ code: "spawn", message: `לא הצלחנו להפעיל את ${p.cmd}.` }));
  child.on("close", (code) => {
    if (buf.trim()) line(buf);
    if (!sawText && fallback) emit(fallback);
    if (sawText) return finish();
    const tail = firstLine(stderr.split(/\r?\n/).reverse().join("\n")) || "";
    const quota = /limit|quota|429|exhausted|usage/i.test(stderr);
    const login = /login|auth|sign in|unauthorized|401/i.test(stderr);
    finish({
      code: quota ? "quota" : login ? "login" : "cli_error",
      message: quota
        ? "המכסה של המנוי נגמרה כרגע. נסו שוב אחר כך או בחרו מודל אחר."
        : login
          ? `צריך להתחבר ל-${p.cmd}: הריצו ${p.cmd} בטרמינל פעם אחת והתחברו.`
          : `${p.cmd} סיים בלי תשובה (קוד ${code}). ${tail}`.trim(),
    });
  });
}

/* ---------- video ---------- */

const FONT_CANDIDATES = [
  process.env.OMEK_BRIDGE_FONT,
  "C:/Windows/Fonts/arialbd.ttf",
  "C:/Windows/Fonts/arial.ttf",
  "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
  "/System/Library/Fonts/Supplemental/Arial.ttf",
  "/Library/Fonts/Arial.ttf",
  "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
  "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
].filter(Boolean);

const HEX = /^#[0-9a-fA-F]{6}$/;

function wrap(text, width) {
  const words = String(text).replace(/\s+/g, " ").trim().split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > width && cur) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur);
  return lines.join("\n");
}

function ffmpeg(args, cwd) {
  return new Promise((done) => {
    const child = spawn("ffmpeg", args, { cwd, windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    child.stderr.on("data", (c) => {
      if (err.length < 6000) err += c.toString("utf8");
    });
    child.on("error", () => done({ ok: false, err: "ffmpeg לא נמצא" }));
    child.on("close", (code) => done({ ok: code === 0, err: err.split(/\r?\n/).slice(-6).join("\n") }));
  });
}

/** Title-card video from the scene list: one clip per scene, joined. Paths stay relative to the work dir. */
async function renderScenes(spec, dir, outFile) {
  const font = FONT_CANDIDATES.find((f) => existsSync(f));
  if (!font) throw new Error("לא נמצא גופן עם עברית. הגדירו OMEK_BRIDGE_FONT.");
  await copyFile(font, join(dir, "font.ttf"));
  const { width: W, height: H, fps } = spec;
  const size = Math.round(Math.min(W, H) * 0.075);
  const subSize = Math.round(size * 0.55);
  const cols = Math.max(10, Math.floor((W * 0.82) / (size * 0.55)));
  const list = [];
  for (let i = 0; i < spec.scenes.length; i++) {
    const s = spec.scenes[i];
    await writeFile(join(dir, `t${i}.txt`), wrap(s.text, cols), "utf8");
    const filters = [
      `drawtext=fontfile=font.ttf:textfile=t${i}.txt:text_shaping=1:fontcolor=${s.fg}:fontsize=${size}:line_spacing=${Math.round(size * 0.3)}:x=(w-text_w)/2:y=(h-text_h)/2-${s.sub ? size : 0}`,
    ];
    if (s.sub) {
      await writeFile(join(dir, `s${i}.txt`), wrap(s.sub, Math.floor(cols * 1.6)), "utf8");
      filters.push(`drawtext=fontfile=font.ttf:textfile=s${i}.txt:text_shaping=1:fontcolor=${s.fg}@0.75:fontsize=${subSize}:x=(w-text_w)/2:y=(h/2)+${Math.round(size * 0.9)}`);
    }
    const fadeOut = Math.max(0, s.seconds - 0.35).toFixed(2);
    filters.push(`fade=t=in:st=0:d=0.35`, `fade=t=out:st=${fadeOut}:d=0.35`);
    const seg = `seg${i}.mp4`;
    const r = await ffmpeg(
      ["-y", "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", `color=c=${s.bg}:s=${W}x${H}:r=${fps}:d=${s.seconds}`, "-vf", filters.join(","), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast", seg],
      dir,
    );
    if (!r.ok) throw new Error(`FFmpeg נכשל בסצנה ${i + 1}: ${r.err}`);
    list.push(`file '${seg}'`);
  }
  await writeFile(join(dir, "list.txt"), list.join("\n"), "utf8");
  const r = await ffmpeg(["-y", "-hide_banner", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", "list.txt", "-c", "copy", "-movflags", "+faststart", outFile], dir);
  if (!r.ok) throw new Error(`FFmpeg נכשל באיחוד: ${r.err}`);
}

/** Renders the director's Remotion component inside the configured Remotion project. */
async function renderRemotion(code, spec, project, outFile) {
  const dir = join(project, "omek-bridge");
  await mkdir(dir, { recursive: true });
  const frames = Math.max(1, Math.round(spec.scenes.reduce((n, s) => n + s.seconds, 0) * spec.fps));
  await writeFile(join(dir, "Video.tsx"), code, "utf8");
  await writeFile(
    join(dir, "index.tsx"),
    [
      `import React from "react";`,
      `import { Composition, registerRoot } from "remotion";`,
      `import * as M from "./Video";`,
      `const own = Number((M as { durationInFrames?: number }).durationInFrames);`,
      `const frames = Number.isFinite(own) && own > 0 ? Math.min(Math.round(own), ${spec.fps * 120}) : ${frames};`,
      `const Root = () => <Composition id="OmekVideo" component={M.default} durationInFrames={frames} fps={${spec.fps}} width={${spec.width}} height={${spec.height}} />;`,
      `registerRoot(Root);`,
      ``,
    ].join("\n"),
    "utf8",
  );
  const r = await new Promise((done) => {
    const child = start("npx", ["remotion", "render", "omek-bridge/index.tsx", "OmekVideo", WIN ? `"${outFile}"` : outFile], { cwd: project, stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    child.stderr.on("data", (c) => {
      if (err.length < 6000) err += c.toString("utf8");
    });
    child.on("error", () => done({ ok: false, err: "npx לא נמצא" }));
    child.on("close", (c) => done({ ok: c === 0, err: err.split(/\r?\n/).slice(-6).join("\n") }));
  });
  if (!r.ok) throw new Error(`Remotion נכשל: ${r.err}`);
}

function cleanSpec(raw) {
  const scenes = (Array.isArray(raw?.scenes) ? raw.scenes : [])
    .slice(0, 20)
    .map((s) => ({
      text: String(s?.text ?? "").slice(0, 140),
      sub: s?.sub ? String(s.sub).slice(0, 140) : "",
      seconds: Math.min(10, Math.max(1, Number(s?.seconds) || 3)),
      bg: HEX.test(String(s?.bg)) ? s.bg : "#111111",
      fg: HEX.test(String(s?.fg)) ? s.fg : "#ffffff",
    }))
    .filter((s) => s.text.trim());
  const even = (n, d) => Math.round(Math.min(1920, Math.max(360, Number(n) || d)) / 2) * 2;
  return {
    fps: [24, 25, 30, 60].includes(Number(raw?.fps)) ? Number(raw.fps) : 30,
    width: even(raw?.width, 1080),
    height: even(raw?.height, 1920),
    scenes,
  };
}

let rendering = false;

async function renderVideo(req, res) {
  let body;
  try {
    body = await readBody(req);
  } catch (e) {
    return json(res, 400, { error: String(e.message) });
  }
  const spec = cleanSpec(body.spec || body);
  const tools = await detect();
  const useRemotion =
    body.engine !== "ffmpeg" && typeof body.remotionCode === "string" && body.remotionCode.includes("remotion") && (tools.remotion.project || tools.remotion.canInstall);
  if (!useRemotion && !spec.scenes.length) return json(res, 400, { error: "no_scenes", message: "אין סצנות לרינדור" });
  if (!useRemotion && !tools.ffmpeg.installed) return json(res, 400, { error: "no_ffmpeg", message: "FFmpeg לא מותקן במחשב הזה" });
  if (rendering) return json(res, 429, { error: "busy", message: "רינדור אחר רץ כרגע. נסו שוב בעוד רגע." });
  rendering = true;
  const id = randomUUID();
  const dir = join(WORK_DIR, id);
  const file = `${id}.mp4`;
  const out = join(OUT_DIR, file);
  try {
    await mkdir(dir, { recursive: true });
    await mkdir(OUT_DIR, { recursive: true });
    if (useRemotion) await renderRemotion(body.remotionCode, spec.scenes.length ? spec : { ...spec, scenes: [{ seconds: 10 }] }, await ensureRemotion(), out);
    else await renderScenes(spec, dir, out);
    json(res, 200, { ok: true, engine: useRemotion ? "remotion" : "ffmpeg", file, url: `http://127.0.0.1:${PORT}/outputs/${file}` });
  } catch (e) {
    json(res, 500, { error: "render_failed", message: String(e.message || e).slice(0, 600) });
  } finally {
    rendering = false;
    rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}

function serveOutput(req, res, file) {
  if (!FILE_RE.test(file)) return json(res, 404, { error: "not_found" });
  const path = join(OUT_DIR, file);
  if (!existsSync(path)) return json(res, 404, { error: "not_found" });
  const size = statSync(path).size;
  const range = /bytes=(\d*)-(\d*)/.exec(String(req.headers.range || ""));
  const base = { "content-type": "video/mp4", "accept-ranges": "bytes", "cache-control": "no-store", "content-disposition": `inline; filename="omek-${file.slice(0, 8)}.mp4"` };
  if (range) {
    const start = range[1] ? Number(range[1]) : 0;
    const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end || start >= size) {
      res.writeHead(416, { "content-range": `bytes */${size}` });
      return res.end();
    }
    res.writeHead(206, { ...base, "content-range": `bytes ${start}-${end}/${size}`, "content-length": end - start + 1 });
    return createReadStream(path, { start, end }).pipe(res);
  }
  res.writeHead(200, { ...base, "content-length": size });
  createReadStream(path).pipe(res);
}

/** Old renders go after a day. */
async function sweep() {
  try {
    for (const f of await readdir(OUT_DIR)) {
      const p = join(OUT_DIR, f);
      if (Date.now() - (await stat(p)).mtimeMs > 86_400_000) await rm(p, { force: true });
    }
  } catch {
    /* nothing yet */
  }
}

/* ---------- server ---------- */

const server = createServer(async (req, res) => {
  cors(req, res);
  if (!allowed(req)) return json(res, 403, { error: "forbidden", message: "Origin or host not allowed" });
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }
  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  try {
    if (req.method === "GET" && url.pathname === "/health") {
      const tools = await detect(url.searchParams.has("refresh"));
      const chat = ["claude", "codex", "gemini"].filter((t) => tools[t].installed);
      return json(res, 200, {
        ok: true,
        name: "omek-bridge",
        version: VERSION,
        platform: platform(),
        tools,
        capabilities: {
          chat,
          render: tools.ffmpeg.installed || Boolean(tools.remotion.project) || tools.remotion.canInstall,
          remotion: Boolean(tools.remotion.project) || tools.remotion.canInstall,
          remotionReady: Boolean(tools.remotion.project),
          workspace: true,
        },
      });
    }
    if (req.method === "GET" && url.pathname === "/models") {
      const tools = await detect();
      const models = [];
      for (const p of ["claude", "codex", "gemini"]) {
        if (!tools[p].installed) continue;
        for (const m of MODELS[p]) models.push({ provider: p, model: m.id, label: m.label, subscription: tools[p].subscription });
      }
      return json(res, 200, { models });
    }
    if (req.method === "POST" && url.pathname === "/chat") return await chat(req, res);
    if (req.method === "POST" && url.pathname === "/render-video") return await renderVideo(req, res);
    if (req.method === "GET" && url.pathname.startsWith("/outputs/")) return serveOutput(req, res, url.pathname.slice("/outputs/".length));
    json(res, 404, { error: "not_found" });
  } catch (e) {
    if (!res.headersSent) json(res, 500, { error: "internal", message: String(e?.message || e).slice(0, 300) });
    else res.end();
  }
});

server.on("error", (e) => {
  if (e.code === "EADDRINUSE") console.error(`\n  הפורט ${PORT} תפוס. אולי ה-Bridge כבר רץ? (OMEK_BRIDGE_PORT לשינוי)\n`);
  else console.error(e);
  process.exit(1);
});

server.listen(PORT, "127.0.0.1", async () => {
  void sweep();
  const tools = await detect(true);
  const mark = (t) => (t.installed ? "✓" : "·");
  console.log(`\n  Omek Local Bridge ${VERSION} → http://localhost:${PORT}`);
  for (const t of Object.values(tools)) console.log(`   ${mark(t)} ${t.label}${t.version ? `  (${t.version})` : t.installed ? "" : "  — לא מותקן"}`);
  console.log(`\n  משאירים את החלון פתוח וחוזרים לחדר המלחמה באתר.\n`);
});
