/**
 * Record looping showcase videos for every HTML demo in public/kits.
 *
 *   npm run record:showcase                      every demo
 *   npm run record:showcase -- --skip-existing   only demos that have no video yet
 *   npm run record:showcase -- --only butterly   one demo (or several: a,b,c)
 *
 * Needs ffmpeg on PATH (or FFMPEG_PATH) and, once, `npx playwright install chromium`.
 *
 * Writes public/showcase-videos/<slug>.mp4 + <slug>-poster.webp and the list the
 * card grid reads: src/data/showcase-videos.json.
 *
 * How it works:
 *   1. Rehearsal. The demo loads normally until fonts, images and network are quiet,
 *      and everything it downloads is kept in memory.
 *   2. Take. The demo opens again from memory with its clock held. The recorder moves
 *      the clock by 1/30 s, takes one frame and repeats, so a heavy WebGL scene comes
 *      out as smooth as a light one. Frames before the hero shows up are thrown away,
 *      so a blank or loading screen never gets in.
 */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { createReadStream, existsSync, readdirSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { chromium } from "playwright";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = join(ROOT, "public");
const KITS = join(PUBLIC, "kits");
const OUT = join(PUBLIC, "showcase-videos");
const MANIFEST = join(ROOT, "src", "data", "showcase-videos.json");

const VIEW = { width: 1280, height: 720 };
const FPS = 30;
/** The page itself sees 60 Hz; every second frame is kept. */
const SUBSTEPS = 2;
/** Seconds of cross-dissolve from the last shot back into the hero, which hides the loop point. */
const FADE = 0.5;
/** Seconds on the hero before the first scroll. */
const HERO = 2.3;
const SETTLE_MS = 600;
const CRF = 24;
/** 1280px wide when it stays this light, otherwise 960px. */
const MAX_WIDE_BYTES = 1_000_000;
/** Above this the 960px version is compressed a little more. */
const MAX_BYTES = 2_000_000;
const DEMO_TIMEOUT_MS = 8 * 60_000;

/**
 * Optional direction per demo; anything missing falls back to the automatic plan.
 *   hero    seconds on the hero before the first scroll
 *   skip    seconds to drop from the start (long preloader or entrance)
 *   stops   scroll stops, in screen heights
 *   clicks  [second, selector] pairs, instead of scrolling
 *   mouse   [second, x, y] points, x and y from 0 to 1
 *   length  seconds of the finished loop
 *   css     extra styles while filming
 */
const DIRECTION = {
  // The sections' own z-index covers the 3D tin in this copy of the demo.
  butterly: { css: "#hero, #s2, #s3, #s4 { z-index: auto !important; }" },
};

/* ------------------------------------------------------------------ in the page */

/** Runs before the page's own code and gives the recorder control of time. */
function installStage(held) {
  if (window.__pvStage) return;
  const media = HTMLMediaElement.prototype;
  const real = {
    Date: window.Date,
    now: performance.now.bind(performance),
    raf: window.requestAnimationFrame.bind(window),
    setTimeout: window.setTimeout.bind(window),
    play: media.play,
    pause: media.pause,
    paused: Object.getOwnPropertyDescriptor(media, "paused").get,
  };
  const epoch = real.Date.now() - real.now();
  let now = 16;
  let lastId = 0;
  const timers = new Map();
  let frames = new Map();
  let running = new Map();

  const clock = () => (held ? now : real.now());
  const report = (error) => console.error(error);

  /* timers */
  function runTimers(until) {
    for (let guard = 0; guard < 4000; guard++) {
      let id = 0;
      let next = null;
      for (const [key, timer] of timers) {
        if (timer.due <= until && (!next || timer.due < next.due)) {
          next = timer;
          id = key;
        }
      }
      if (!next) return;
      if (held) now = Math.max(now, next.due);
      if (next.every === null) timers.delete(id);
      else {
        next.due += next.every;
        if (!held) real.setTimeout(pump, next.every);
      }
      try {
        if (typeof next.fn === "function") next.fn(...next.args);
      } catch (error) {
        report(error);
      }
    }
  }
  const pump = () => runTimers(real.now());
  function addTimer(fn, ms, args, repeat) {
    const delay = Math.max(1, Number(ms) || 0);
    timers.set(++lastId, { fn, args, due: clock() + delay, every: repeat ? delay : null });
    if (!held) real.setTimeout(pump, delay);
    return lastId;
  }
  window.setTimeout = (fn, ms, ...args) => addTimer(fn, ms, args, false);
  window.setInterval = (fn, ms, ...args) => addTimer(fn, ms, args, true);
  window.clearTimeout = window.clearInterval = (id) => void timers.delete(Number(id));
  window.requestIdleCallback = (fn) =>
    addTimer(() => fn({ didTimeout: false, timeRemaining: () => 10 }), 1, [], false);
  window.cancelIdleCallback = window.clearTimeout;

  /* animation frames */
  function runFrames(time) {
    running = frames;
    frames = new Map();
    for (const callback of running.values()) {
      try {
        callback(time);
      } catch (error) {
        report(error);
      }
    }
    running = new Map();
  }
  let frameAsked = false;
  window.requestAnimationFrame = (callback) => {
    frames.set(++lastId, callback);
    if (!held && !frameAsked) {
      frameAsked = true;
      real.raf((time) => {
        frameAsked = false;
        runFrames(time);
      });
    }
    return lastId;
  };
  window.cancelAnimationFrame = (id) => {
    frames.delete(id);
    running.delete(id);
  };

  /* dates */
  performance.now = clock;
  function StageDate(...args) {
    if (!new.target) return new real.Date(epoch + clock()).toString();
    return Reflect.construct(real.Date, args.length ? args : [epoch + clock()], new.target);
  }
  Object.setPrototypeOf(StageDate, real.Date);
  StageDate.prototype = real.Date.prototype;
  StageDate.now = () => Math.floor(epoch + clock());
  window.Date = StageDate;
  Object.defineProperty(Event.prototype, "timeStamp", { configurable: true, get: clock });

  /* videos: while the clock is held a "playing" video is moved by seeking */
  const known = new Set();
  const driven = new Map();
  const silenced = new WeakSet();
  window.addEventListener(
    "pause",
    (event) => {
      if (silenced.has(event.target)) event.stopImmediatePropagation();
    },
    true,
  );
  function drive(video) {
    silenced.add(video);
    real.pause.call(video);
    driven.set(video, { from: video.currentTime, at: now });
  }
  if (held) {
    media.play = function play() {
      if (!(this instanceof HTMLVideoElement)) return Promise.resolve();
      known.add(this);
      if (!driven.has(this)) {
        drive(this);
        this.dispatchEvent(new Event("play"));
        this.dispatchEvent(new Event("playing"));
      }
      return Promise.resolve();
    };
    media.pause = function pause() {
      if (driven.delete(this)) this.dispatchEvent(new Event("pause"));
      return real.pause.call(this);
    };
    Object.defineProperty(media, "paused", {
      configurable: true,
      get() {
        return driven.has(this) ? false : real.paused.call(this);
      },
    });
  }
  const settled = (video, act) =>
    new Promise((done) => {
      video.addEventListener("seeked", done, { once: true });
      real.setTimeout(done, 900);
      act?.();
    });
  async function moveVideos() {
    for (const video of document.querySelectorAll("video")) {
      known.add(video);
      if (!driven.has(video) && !real.paused.call(video)) drive(video);
    }
    const waits = [];
    for (const [video, start] of driven) {
      const length = video.duration;
      if (!(length > 0) || length === Infinity) {
        start.at = now;
        continue;
      }
      let time = start.from + ((now - start.at) / 1000) * (video.playbackRate || 1);
      if (time >= length) {
        if (video.loop) time %= length;
        else {
          time = length;
          driven.delete(video);
          video.dispatchEvent(new Event("ended"));
        }
      }
      if (Math.abs(video.currentTime - time) > 0.002) {
        waits.push(settled(video, () => (video.currentTime = time)));
      }
    }
    for (const video of known) {
      if (!driven.has(video) && video.seeking) waits.push(settled(video));
    }
    await Promise.all(waits);
  }

  /* CSS animations, transitions and element.animate(): their timeline is stopped over CDP */
  function moveAnimations(ms) {
    for (const animation of document.getAnimations()) {
      if (animation.timeline !== document.timeline) continue;
      if (animation.playState !== "running" || animation.startTime === null) continue;
      animation.startTime -= ms;
    }
    for (const svg of document.querySelectorAll("svg")) {
      if (!svg.querySelector("animate, animateTransform, animateMotion")) continue;
      if (!svg.animationsPaused()) svg.pauseAnimations();
      svg.setCurrentTime(svg.getCurrentTime() + ms / 1000);
    }
  }

  /* page geometry */
  const onScreen = (el) => {
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth;
  };
  let scroller = null;
  function findScroller() {
    const root = document.scrollingElement || document.documentElement;
    const clipped = [document.documentElement, document.body].some((el) =>
      /hidden|clip/.test(getComputedStyle(el).overflowY),
    );
    let best = root;
    let room = clipped ? 0 : root.scrollHeight - innerHeight;
    if (room < innerHeight * 0.35) {
      for (const el of document.querySelectorAll("body *")) {
        if (el.clientHeight < innerHeight * 0.6 || el.clientWidth < innerWidth * 0.6) continue;
        const extra = el.scrollHeight - el.clientHeight;
        if (extra > room && /auto|scroll/.test(getComputedStyle(el).overflowY)) {
          best = el;
          room = extra;
        }
      }
    }
    return { el: best, room: Math.max(0, Math.round(room)) };
  }
  const loaded = (img) =>
    new Promise((done) => {
      img.addEventListener("load", done, { once: true });
      img.addEventListener("error", done, { once: true });
      real.setTimeout(done, 4000);
    });
  const task = () =>
    new Promise((done) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = done;
      channel.port2.postMessage(0);
    });
  const paint = () => new Promise((done) => real.raf(done));

  window.__pvStage = {
    /** Page, fonts, images and visible videos are in. */
    ready() {
      if (document.readyState !== "complete" || document.fonts.status !== "loaded") return false;
      for (const img of document.querySelectorAll('img[loading="lazy"]')) img.loading = "eager";
      if ([...document.images].some((img) => !img.complete)) return false;
      return ![...document.querySelectorAll("video")].some(
        (video) => video.currentSrc && !video.error && video.readyState < 2 && onScreen(video),
      );
    },
    survey() {
      const { el, room } = findScroller();
      scroller = el;
      const root = el === (document.scrollingElement || document.documentElement);
      const tops = [];
      for (const node of document.querySelectorAll("section, main > *, article, footer, [data-section]")) {
        const box = node.getBoundingClientRect();
        if (box.height < innerHeight * 0.45 || box.width < innerWidth * 0.6) continue;
        tops.push(Math.round(box.top + (root ? window.scrollY : el.scrollTop)));
      }
      const buttons = [...document.querySelectorAll("a[href], button, [role=button]")]
        .filter((node) => onScreen(node) && getComputedStyle(node).pointerEvents !== "none")
        .map((node) => node.getBoundingClientRect())
        .filter((box) => box.width >= 80 && box.width <= 420 && box.height >= 32 && box.height <= 120)
        .filter((box) => box.top > innerHeight * 0.2 && box.bottom < innerHeight * 0.96)
        .sort((a, b) => b.width * b.height - a.width * a.height)
        .map((box) => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 }));
      return { room, tops: [...new Set(tops)].sort((a, b) => a - b), button: buttons[0] || null };
    },
    centerOf(selector) {
      const el = [...document.querySelectorAll(selector)].find(onScreen);
      if (!el) return null;
      const box = el.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    },
    scrollTo: (top) => (scroller ?? findScroller().el).scrollTo({ top, behavior: "instant" }),
    /** Moves the held clock. */
    async step(ms, substeps, top) {
      if (top !== undefined) this.scrollTo(top);
      await paint();
      for (let i = 0; i < substeps; i++) {
        const until = now + ms / substeps;
        runTimers(until);
        now = until;
        await task();
        runFrames(now);
        await task();
      }
      moveAnimations(ms);
      await moveVideos();
      await Promise.all([...document.images].filter((img) => !img.complete && onScreen(img)).map(loaded));
    },
  };
}

const STAGE_CSS = `
  html { scroll-behavior: auto !important; scrollbar-width: none !important; }
  * { scroll-snap-type: none !important; }
  ::-webkit-scrollbar { display: none !important; }
`;

/* ------------------------------------------------------------------ choreography */

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const ease = (k) => 0.5 - Math.cos(Math.PI * clamp(k, 0, 1)) / 2;

/** Eased path through [{ t, ...numbers }] keys. */
function path(keys) {
  return (t) => {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1].t) i++;
    const a = keys[i];
    const b = keys[i + 1] ?? a;
    const k = b.t > a.t ? ease((t - a.t) / (b.t - a.t)) : 1;
    return Object.fromEntries(Object.keys(a).map((name) => [name, a[name] + (b[name] - a[name]) * k]));
  };
}

/** Two or three stops, about one screen apart, on section tops where there are any. */
function pickStops({ room, tops }) {
  const { height } = VIEW;
  const stops = [];
  let from = 0;
  while (stops.length < 3 && room - from > height * 0.3) {
    const near = tops.filter((y) => y >= from + height * 0.6 && y <= from + height * 1.25);
    from = Math.min(room, near.length ? near[near.length - 1] : from + height);
    stops.push(from);
  }
  return stops;
}

function makePlan(page, direction) {
  const { width, height } = VIEW;
  const at = (t, x, y) => ({ t, x: x * width, y: y * height });
  let stops = [];
  if (direction.stops) stops = direction.stops.map((screens) => Math.min(page.room, screens * height));
  else if (!direction.clicks) stops = pickStops(page);

  const PAUSE = 0.35;
  let t = stops.length ? (direction.hero ?? HERO) : (direction.length ?? 6.5) + FADE;
  const scroll = [
    { t: 0, top: 0 },
    { t, top: 0 },
  ];
  const travel = stops.length
    ? clamp(((direction.length ?? 7.4) - t) / stops.length - PAUSE, 0.9, 2)
    : 0;
  stops.forEach((top, i) => {
    t += travel;
    scroll.push({ t, top });
    t += i === stops.length - 1 ? PAUSE + FADE : PAUSE;
    scroll.push({ t, top });
  });

  const target = page.button ? { t: 2, ...page.button } : at(2, 0.5, 0.58);
  let mouse;
  if (direction.mouse) mouse = direction.mouse.map(([second, x, y]) => at(second, x, y));
  else if (stops.length) {
    mouse = [at(0, 0.36, 0.62), at(0.5, 0.36, 0.62), at(1.4, 0.64, 0.42), target, at(3.4, 0.6, 0.52), at(5, 0.42, 0.46), at(t, 0.58, 0.56)];
  } else {
    mouse = [at(0, 0.36, 0.6), at(0.6, 0.36, 0.6), at(1.7, 0.66, 0.38), { ...target, t: 2.9 }, at(4.2, 0.3, 0.44), at(5.6, 0.62, 0.62), at(t, 0.36, 0.6)];
  }
  return { seconds: t, scroll: path(scroll), mouse: path(mouse), clicks: direction.clicks ?? [], stops };
}

/* ------------------------------------------------------------------ files and ffmpeg */

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".wasm": "application/wasm",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
};

/** Static server for public/, plus /__clips/ for the re-cut videos. */
async function startServer(clipsDir) {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    const isClip = path.startsWith("/__clips/");
    const base = isClip ? clipsDir : PUBLIC;
    let file = resolve(base, `.${isClip ? path.slice("/__clips".length) : path}`);
    if (file !== base && !file.startsWith(base + sep)) return res.writeHead(403).end();
    let info = await stat(file).catch(() => null);
    if (info?.isDirectory()) {
      file = join(file, "index.html");
      info = await stat(file).catch(() => null);
    }
    if (!info) return res.writeHead(404).end();

    const headers = {
      "Content-Type": MIME[extname(file).toLowerCase()] ?? "application/octet-stream",
      "Access-Control-Allow-Origin": "*",
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-store",
    };
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? "");
    const start = range ? Number(range[1]) : 0;
    const end = range?.[2] ? Math.min(Number(range[2]), info.size - 1) : info.size - 1;
    if (start > end && info.size) return res.writeHead(416, { "Content-Range": `bytes */${info.size}` }).end();
    if (range) headers["Content-Range"] = `bytes ${start}-${end}/${info.size}`;
    headers["Content-Length"] = info.size ? end - start + 1 : 0;
    res.writeHead(range ? 206 : 200, headers);
    if (req.method === "HEAD" || !info.size) return res.end();
    createReadStream(file, { start, end }).on("error", () => res.destroy()).pipe(res);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return { origin: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

function ffmpeg(args, { stdin = "ignore", stdout = "ignore" } = {}) {
  const child = spawn(process.env.FFMPEG_PATH || "ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], {
    stdio: [stdin, stdout, "pipe"],
    windowsHide: true,
  });
  let log = "";
  child.stderr.on("data", (chunk) => (log += chunk));
  child.done = new Promise((ok, fail) => {
    child.on("error", fail);
    child.on("close", (code) => {
      if (code === 0) ok();
      else fail(new Error(`ffmpeg exited with ${code}: ${log.trim().split("\n").pop()}`));
    });
  });
  child.done.catch(() => {});
  return child;
}

/**
 * Answers the demo's network requests. Files are downloaded once, in the rehearsal, and
 * come from memory in the take. Videos are also re-cut with a keyframe every 6 frames,
 * so seeking them frame by frame is quick and exact.
 */
function playbackRoute(clipsDir, origin) {
  const clips = new Map();
  const files = new Map();
  async function recut(url) {
    const name = createHash("sha1").update(url).digest("hex").slice(0, 16);
    const clip = join(clipsDir, `${name}.mp4`);
    if (!existsSync(clip)) {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const source = join(clipsDir, `${name}.source`);
      await writeFile(source, Buffer.from(await res.arrayBuffer()));
      await ffmpeg([
        ...["-i", source, "-an", "-vf", "scale='min(1280,iw)':-2"],
        ...["-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-g", "6", "-bf", "0"],
        ...["-pix_fmt", "yuv420p", "-movflags", "+faststart", clip],
      ]).done;
    }
    return `${origin}/__clips/${name}.mp4`;
  }
  async function download(route) {
    const response = await route.fetch({ timeout: 45_000 });
    return { status: response.status(), headers: response.headers(), body: await response.body() };
  }
  return async (route) => {
    const request = route.request();
    const url = request.url();
    try {
      if (/\.mp4(\?|#|$)/i.test(url) && !url.includes("/__clips/")) {
        if (!clips.has(url)) clips.set(url, recut(url).catch(() => null));
        const location = await clips.get(url);
        if (!location) return await route.continue();
        return await route.fulfill({ status: 302, headers: { location, "access-control-allow-origin": "*" } });
      }
      if (url.startsWith(origin) || request.method() !== "GET" || request.headers().range) return await route.continue();
      if (!files.has(url)) files.set(url, download(route).catch(() => null));
      const file = await files.get(url);
      return file ? await route.fulfill(file) : await route.continue();
    } catch {
      // The page was closed while the request was on its way.
    }
  };
}

/** Looks at every frame as a 64x36 thumbnail: how much detail it has, and for how long nothing moves. */
async function inspect(file) {
  const width = 64;
  const size = width * 36;
  const child = ffmpeg(["-i", file, "-vf", `scale=${width}:36:flags=area,format=gray`, "-f", "rawvideo", "-"], { stdout: "pipe" });
  const chunks = [];
  child.stdout.on("data", (chunk) => chunks.push(chunk));
  await child.done;
  const data = Buffer.concat(chunks);
  const detail = [];
  let still = 0;
  let longestStill = 0;
  for (let at = 0; at + size <= data.length; at += size) {
    let sum = 0;
    let squares = 0;
    let change = 0;
    for (let i = at; i < at + size; i++) {
      sum += data[i];
      squares += data[i] ** 2;
      if (at) change += Math.abs(data[i] - data[i - size]);
    }
    detail.push(Math.sqrt(Math.max(0, squares / size - (sum / size) ** 2)));
    still = at && change / size < 0.02 ? still + 1 : 0;
    longestStill = Math.max(longestStill, still);
  }
  return { detail, blank: detail.filter((value) => value < 4).length, longestStill: longestStill / FPS };
}

/** Screenshots are full-range BT.601 JPEG; the video is tagged BT.709 so browsers show the page's own colours. */
const FROM_JPEG = "in_color_matrix=bt601:in_range=pc";
const BT709 = ["-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv"];

async function encode(master, seconds, { width, crf }, file) {
  const graph = [
    `[0:v]fps=${FPS},split[a][b]`,
    `[a]trim=start=${FADE},setpts=PTS-STARTPTS,fps=${FPS}[main]`,
    `[b]trim=end=${FADE},setpts=PTS-STARTPTS,fps=${FPS}[head]`,
    `[main][head]xfade=transition=fade:duration=${FADE}:offset=${seconds - 2 * FADE},` +
      `scale=${width}:-2:flags=lanczos:${FROM_JPEG}:out_color_matrix=bt709:out_range=tv,format=yuv420p[v]`,
  ].join(";");
  await ffmpeg([
    ...["-i", master, "-filter_complex", graph, "-map", "[v]", "-an"],
    ...["-c:v", "libx264", "-preset", "slow", "-crf", String(crf), "-profile:v", "high", "-pix_fmt", "yuv420p"],
    ...[...BT709, "-movflags", "+faststart", file],
  ]).done;
  return (await stat(file)).size;
}

/* ------------------------------------------------------------------ one demo */

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function openDemo(browser, slug, { origin, route, held, problems }) {
  const context = await browser.newContext({
    viewport: VIEW,
    deviceScaleFactor: 1,
    colorScheme: "light",
    reducedMotion: "no-preference",
  });
  await context.route("**/*", route);
  const page = await context.newPage();
  await page.addInitScript(installStage, held);
  let waiting = 0;
  page.on("request", () => waiting++);
  for (const event of ["requestfinished", "requestfailed"]) page.on(event, () => waiting--);
  page.on("pageerror", (error) => problems.add(`page error: ${error.message.split("\n")[0].slice(0, 90)}`));
  page.on("response", (res) => {
    if (res.status() >= 400) problems.add(`HTTP ${res.status()} ${new URL(res.url()).pathname.split("/").pop()}`);
  });
  const cdp = await context.newCDPSession(page);
  if (held) {
    await cdp.send("Animation.enable");
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 0 });
  }
  const response = await page.goto(`${origin}/kits/${slug}/index.html`, { waitUntil: "domcontentloaded", timeout: 90_000 });
  if (!response?.ok()) throw new Error(`the page answered ${response?.status()}`);
  await page.addStyleTag({ content: STAGE_CSS + (DIRECTION[slug]?.css ?? "") });
  const quiet = async () => waiting <= 0 && (await page.evaluate(() => window.__pvStage.ready()));
  const shoot = async () => {
    const shot = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 95, optimizeForSpeed: true });
    return Buffer.from(shot.data, "base64");
  };
  return { page, quiet, shoot, close: () => context.close() };
}

/** Loads the demo in real time and scrolls through it, so the take has every file. Returns how heavy a full hero frame is. */
async function rehearse(browser, slug, setup) {
  const demo = await openDemo(browser, slug, { ...setup, held: false });
  const settle = async (limit) => {
    const deadline = Date.now() + limit;
    let calm = 0;
    while (calm < 4 && Date.now() < deadline) {
      calm = (await demo.quiet()) ? calm + 1 : 0;
      await sleep(125);
    }
  };
  await settle(45_000);
  await sleep(SETTLE_MS + (DIRECTION[slug]?.skip ?? 0) * 1000);
  const heroBytes = (await demo.shoot()).length;
  const { room } = await demo.page.evaluate(() => window.__pvStage.survey());
  for (let top = 0; top < Math.min(room, VIEW.height * 5); ) {
    top += VIEW.height * 0.8;
    await demo.page.evaluate((y) => window.__pvStage.scrollTo(y), top);
    await sleep(200);
  }
  await settle(15_000);
  await demo.close();
  return heroBytes;
}

async function film(browser, slug, setup, heroBytes, master) {
  const direction = DIRECTION[slug] ?? {};
  const { page, quiet, shoot, close } = await openDemo(browser, slug, { ...setup, held: true });
  const step = (top) =>
    page.evaluate(([ms, substeps, y]) => window.__pvStage.step(ms, substeps, y), [1000 / FPS, SUBSTEPS, top]);

  // Loading: the clock crawls, so timers keep working and the entrance is not used up.
  const deadline = Date.now() + 45_000;
  for (let calm = 0; calm < 3 && Date.now() < deadline; ) {
    calm = (await quiet()) ? calm + 1 : 0;
    await page.evaluate(() => window.__pvStage.step(16, 1));
    await sleep(calm ? 40 : 90);
  }

  // Lead-in: nothing is kept until the hero is mostly there.
  let waited = 0;
  for (; waited < 8 * FPS; waited++) {
    if (waited >= (direction.skip ?? 0) * FPS && (await shoot()).length > heroBytes * 0.5) break;
    await step(0);
  }

  const plan = makePlan(await page.evaluate(() => window.__pvStage.survey()), direction);
  const recorder = ffmpeg(
    [
      ...["-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-"],
      ...["-c:v", "libx264", "-preset", "ultrafast", "-qp", "8", master],
    ],
    { stdin: "pipe" },
  );
  recorder.stdin.on("error", () => {});
  try {
    const total = Math.round(plan.seconds * FPS);
    const clicks = [...plan.clicks];
    let cursor = plan.mouse(0);
    let glide = null;
    for (let i = 0; i < total; i++) {
      const t = i / FPS;
      const [clickAt, selector] = clicks[0] ?? [];
      if (selector && !glide && t >= clickAt - 0.6) {
        const to = await page.evaluate((query) => window.__pvStage.centerOf(query), selector);
        if (to) glide = { from: cursor, to, start: t };
        else {
          setup.problems.add(`nothing to click at ${selector}`);
          clicks.shift();
        }
      }
      if (glide) {
        const k = ease((t - glide.start) / 0.6);
        cursor = { x: glide.from.x + (glide.to.x - glide.from.x) * k, y: glide.from.y + (glide.to.y - glide.from.y) * k };
      } else if (!plan.clicks.length) cursor = plan.mouse(t);
      await page.mouse.move(cursor.x, cursor.y);
      if (glide && t >= clickAt) {
        await page.mouse.down();
        await page.mouse.up();
        clicks.shift();
        glide = null;
      }
      await step(plan.scroll(t).top);
      if (!recorder.stdin.write(await shoot())) await once(recorder.stdin, "drain");
    }
    recorder.stdin.end();
    await recorder.done;
  } finally {
    recorder.stdin.destroy();
  }
  await close();
  return { seconds: Math.round(plan.seconds * FPS) / FPS, stops: plan.stops.length, waited: waited / FPS };
}

async function record(browser, slug, { origin, temp }) {
  const problems = new Set();
  const setup = { origin, route: playbackRoute(temp, origin), problems };
  const master = join(temp, `${slug}.mkv`);
  const heroBytes = await rehearse(browser, slug, setup);
  const { seconds, stops, waited } = await film(browser, slug, setup, heroBytes, master);

  const { detail, blank, longestStill } = await inspect(master);
  if (blank > detail.length / 3) throw new Error(`${blank} of ${detail.length} frames are empty`);
  const notes = [...problems];
  if (blank) notes.push(`${blank} nearly empty frames`);
  if (longestStill > 2) notes.push(`nothing moves for ${longestStill.toFixed(1)}s`);

  const video = join(temp, `${slug}.mp4`);
  let size = { width: 1280, crf: CRF };
  let bytes = await encode(master, seconds, size, video);
  for (const next of [{ width: 960, crf: CRF }, { width: 960, crf: CRF + 3 }, { width: 960, crf: CRF + 6 }]) {
    if (bytes <= (size.width === 1280 ? MAX_WIDE_BYTES : MAX_BYTES)) break;
    size = next;
    bytes = await encode(master, seconds, size, video);
  }

  // The poster is the frame at 1.5 s, or a later one if the hero is still coming in then.
  const around = [1.5, 1.8, 2.1].map((second) => Math.round(second * FPS));
  const richest = Math.max(...around.map((i) => detail[i]));
  const frame = around.find((i) => detail[i] >= richest * 0.92);
  const poster = join(temp, `${slug}-poster.webp`);
  await ffmpeg([
    ...["-ss", String(frame / FPS), "-i", master, "-frames:v", "1"],
    ...["-vf", `scale=1280:-2:${FROM_JPEG},format=bgra`, "-c:v", "libwebp", "-quality", "82", poster],
  ]).done;

  await copyFile(poster, join(OUT, `${slug}-poster.webp`));
  await copyFile(video, join(OUT, `${slug}.mp4`));
  await Promise.all([master, video, poster].map((file) => rm(file, { force: true })));
  return { bytes, ...size, seconds: seconds - FADE, stops, waited, notes };
}

/** slug → short content hash, for every video that has its poster. The hash goes into the URL, so a new take is never served from cache. */
async function writeManifest() {
  const list = {};
  for (const name of readdirSync(OUT).sort()) {
    const slug = /^(.+)\.mp4$/.exec(name)?.[1];
    if (!slug || !existsSync(join(OUT, `${slug}-poster.webp`))) continue;
    list[slug] = createHash("sha1").update(await readFile(join(OUT, name))).digest("hex").slice(0, 8);
  }
  await writeFile(MANIFEST, `${JSON.stringify(list, null, 2)}\n`);
  return Object.keys(list).length;
}

/* ------------------------------------------------------------------ all demos */

const { values: options } = parseArgs({
  options: { only: { type: "string" }, "skip-existing": { type: "boolean", default: false } },
});
const only = options.only?.split(",").map((slug) => slug.trim().toLowerCase()).filter(Boolean);
const folders = readdirSync(KITS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const missing = only?.filter((slug) => !folders.includes(slug)) ?? [];
if (missing.length) {
  console.error(`No such demo in public/kits: ${missing.join(", ")}`);
  process.exit(1);
}

await mkdir(OUT, { recursive: true });
const temp = await mkdtemp(join(tmpdir(), "showcase-"));
const server = await startServer(temp);
const queue = only ?? folders;
const results = [];

for (const [i, slug] of queue.entries()) {
  const label = `[${i + 1}/${queue.length}] ${slug}`;
  if (!existsSync(join(KITS, slug, "index.html"))) {
    results.push({ status: "no-html" });
    console.log(`${label}: skipped, no index.html`);
    continue;
  }
  if (options["skip-existing"] && existsSync(join(OUT, `${slug}.mp4`)) && existsSync(join(OUT, `${slug}-poster.webp`))) {
    results.push({ status: "skipped" });
    console.log(`${label}: skipped, already recorded`);
    continue;
  }
  const started = Date.now();
  let browser;
  let timer;
  try {
    browser = await chromium.launch({
      channel: "chromium",
      args: ["--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
    });
    const result = await Promise.race([
      record(browser, slug, { origin: server.origin, temp }),
      new Promise((_, fail) => {
        timer = setTimeout(() => fail(new Error("took too long")), DEMO_TIMEOUT_MS);
      }),
    ]);
    results.push({ status: "recorded", bytes: result.bytes });
    console.log(
      `${label}: ${(result.bytes / 1e6).toFixed(2)} MB, ${result.width}px crf ${result.crf}, ${result.seconds.toFixed(1)}s, ` +
        `${result.stops} stops, hero after ${result.waited.toFixed(1)}s, took ${Math.round((Date.now() - started) / 1000)}s` +
        (result.notes.length ? `  (${result.notes.join("; ")})` : ""),
    );
  } catch (error) {
    results.push({ status: "failed" });
    console.error(`${label}: FAILED, ${error.message.split("\n")[0]}`);
  } finally {
    clearTimeout(timer);
    await browser?.close().catch(() => {});
  }
}

server.close();
await rm(temp, { recursive: true, force: true }).catch(() => {});

const count = (status) => results.filter((result) => result.status === status).length;
const weight = results.reduce((sum, result) => sum + (result.bytes ?? 0), 0);
console.log(
  `\nRecorded ${count("recorded")} (${(weight / 1e6).toFixed(1)} MB), skipped ${count("skipped")}, ` +
    `no HTML ${count("no-html")}, failed ${count("failed")}. The grid now has ${await writeManifest()} videos.`,
);
process.exit(count("failed") ? 1 : 0);
