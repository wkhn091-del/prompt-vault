/**
 * Fast, non-jumpy demo director for Loop mode.
 * No page scroll unless the document is actually tall.
 * Clicks real controls; timeouts everywhere.
 */

export type LoopDirectorOptions = {
  speed?: number;
  slug?: string | null;
  compact?: boolean;
};

function softHints(slug: string): string {
  const map: Record<string, string[]> = {
    "leon-vasari": [
      "#next",
      "#prev",
      "#next",
      '#tabs button[data-d="1960"]',
      "#next",
      "#next",
      "#play",
      "#dclose",
      '#tabs button[data-d="1970"]',
      "#next",
    ],
    haldoren: ["#scroll-hint", "#btn-portfolio", "#btn-studio"],
    vell: [
      '[data-tab="dna"]',
      '[data-tab="style"]',
      "#shuffle",
      "#btnCart",
      "#btnHeart",
    ],
    blendy: ["#next", "#next", "#prev", "#next"],
    "try-the-look": [".rw__pin", ".rw__add", ".rw__cta", "#open-bag"],
    "moo-moo": [".heroNext", ".heroNext", "a[href='#story']", ".heroNext"],
    "helio-co": [
      "#dom-word-btn",
      "#dom-order-0",
      "#dom-word-btn",
      "#dom-order-1",
      "#dom-cart",
      "#dom-word-btn",
      "#dom-order-3",
    ],
  };
  return JSON.stringify(map[slug.toLowerCase()] || []);
}

export function buildLoopDirectorScript(opts: LoopDirectorOptions = {}): string {
  const speed =
    Number.isFinite(opts.speed) && (opts.speed as number) > 0
      ? (opts.speed as number)
      : 1.55;
  const slug = (opts.slug || "").toLowerCase();
  const compact = Boolean(opts.compact);
  const hints = softHints(slug);

  return `(() => {
  if (window.__pvDirector) return;
  window.__pvDirector = true;
  const SPEED = ${speed};
  const COMPACT = ${compact ? "true" : "false"};
  const HINTS = ${hints};
  const SLUG = ${JSON.stringify(slug)};

  const cursor = document.createElement("div");
  cursor.id = "pv-demo-cursor";
  cursor.setAttribute("aria-hidden", "true");
  Object.assign(cursor.style, {
    position: "fixed", left: "50%", top: "42%",
    width: COMPACT ? "12px" : "16px", height: COMPACT ? "12px" : "16px",
    borderRadius: "50%", pointerEvents: "none", zIndex: "2147483646",
    background: "radial-gradient(circle at 30% 30%, #fff, #c8f542 42%, transparent 70%)",
    boxShadow: "0 0 0 2px rgba(0,0,0,.35), 0 8px 22px rgba(0,0,0,.45)",
    transform: "translate(-50%,-50%)",
    transition: "left .16s ease-out, top .16s ease-out, transform .08s ease-out",
    opacity: "1",
  });
  document.documentElement.appendChild(cursor);

  if (!COMPACT) {
    const badge = document.createElement("div");
    badge.textContent = "DEMO";
    Object.assign(badge.style, {
      position: "fixed", top: "10px", right: "10px", zIndex: "2147483646",
      padding: "5px 9px", borderRadius: "999px",
      font: "700 9px/1 ui-monospace,monospace", letterSpacing: ".14em",
      color: "#0a0a0a", background: "#c8f542", pointerEvents: "none",
    });
    document.documentElement.appendChild(badge);
  }

  const seen = new Set();

  function wait(ms) {
    return new Promise((r) => setTimeout(r, Math.max(24, ms / SPEED)));
  }

  function withTimeout(p, ms) {
    return Promise.race([p, new Promise((r) => setTimeout(() => r(false), ms / SPEED))]);
  }

  function canScrollPage() {
    const el = document.scrollingElement || document.documentElement;
    return el.scrollHeight > el.clientHeight + 120;
  }

  function place(x, y, pulse) {
    cursor.style.left = x + "px";
    cursor.style.top = y + "px";
    if (pulse) {
      cursor.style.transform = "translate(-50%,-50%) scale(.75)";
      setTimeout(() => { cursor.style.transform = "translate(-50%,-50%) scale(1)"; }, 90);
    }
  }

  function visible(el) {
    if (!el) return false;
    try {
      if (el.disabled) return false;
      const st = getComputedStyle(el);
      if (st.display === "none" || st.visibility === "hidden" || Number(st.opacity) < 0.08) return false;
      if (st.pointerEvents === "none") return false;
      const r = el.getBoundingClientRect();
      return r.width > 3 && r.height > 3 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    } catch (_) { return false; }
  }

  function label(el) {
    return (
      (el.innerText || el.textContent || "") + " " +
      (el.getAttribute("aria-label") || "") + " " +
      (el.id || "") + " " + String(el.className || "")
    ).toLowerCase();
  }

  function score(el) {
    const t = label(el);
    let s = 0;
    if (el.id === "next") s += 16;
    if (el.id === "prev") s += 14;
    if (el.id === "play") s += 13;
    if (el.id === "dclose") s += 12;
    if (el.id === "scroll-hint") s += 12;
    if (el.closest && el.closest("#tabs") && el.tagName === "BUTTON") s += 10;
    if (/add to|cart|bag|buy now|checkout|shuffle|heart/.test(t)) s += 11;
    if (/next|prev|dna|style|body|dive|open film|watch/.test(t)) s += 6;
    if (/back \\/|戻る|mailto|cookie|fb|tw|twitter|instagram/.test(t)) s -= 12;
    const key = el.id || t.slice(0, 36);
    if (seen.has(key)) s -= 5;
    return s;
  }

  function pickTargets() {
    return [...document.querySelectorAll(
      "button, a[href], [role='button'], #next, #prev, #play, #dclose, #scroll-hint, #shuffle, #btnCart, .rw__pin, .rw__add, .rw__cta, [data-tab], [data-d], [data-add]"
    )]
      .filter(visible)
      .map((el) => ({ el, s: score(el) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s);
  }

  async function clickEl(el) {
    if (!el || !visible(el)) return false;
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    place(x, y, false);
    await wait(70);
    place(x, y, true);
    const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window };
    try {
      el.dispatchEvent(new PointerEvent("pointerdown", { ...o, pointerId: 1, pointerType: "mouse" }));
      el.dispatchEvent(new MouseEvent("mousedown", o));
      el.dispatchEvent(new PointerEvent("pointerup", { ...o, pointerId: 1, pointerType: "mouse" }));
      el.dispatchEvent(new MouseEvent("mouseup", o));
      el.dispatchEvent(new MouseEvent("click", o));
      if (typeof el.click === "function") el.click();
    } catch (_) {}
    seen.add(el.id || label(el).slice(0, 36));
    await wait(260);
    return true;
  }

  async function trySel(sel) {
    let el = null;
    try { el = [...document.querySelectorAll(sel)].find(visible) || null; } catch (_) { return false; }
    return clickEl(el);
  }

  function wheelShelf(dx) {
    const shelf = document.getElementById("shelf");
    if (!shelf) return false;
    try {
      shelf.dispatchEvent(new WheelEvent("wheel", {
        deltaX: dx, deltaY: 0, deltaMode: 0, bubbles: true, cancelable: true, view: window,
      }));
      return true;
    } catch (_) { return false; }
  }

  async function beat() {
    for (const h of HINTS) {
      if (await withTimeout(trySel(h), 600)) return;
    }

    const ranked = pickTargets();
    for (const item of ranked.slice(0, 4)) {
      if (await withTimeout(clickEl(item.el), 800)) return;
    }

    if (wheelShelf(90)) {
      await wait(220);
      wheelShelf(70);
      return;
    }

    try {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    } catch (_) {}

    if (canScrollPage()) {
      const el = document.scrollingElement || document.documentElement;
      const max = el.scrollHeight - el.clientHeight;
      // Moo-Moo straw opens in the pinned story — jump farther so Loop actually reaches it.
      const step = SLUG === "moo-moo"
        ? Math.min(720, Math.max(380, max * 0.22))
        : Math.min(240, max * 0.18);
      const next = Math.min(max, (window.scrollY || 0) + step);
      try {
        if (window.__mooLenis && typeof window.__mooLenis.scrollTo === "function") {
          window.__mooLenis.scrollTo(next, { duration: 0.9 });
        } else {
          window.scrollTo({ top: next, left: 0, behavior: "smooth" });
        }
      } catch (_) { window.scrollTo(0, next); }
      await wait(SLUG === "moo-moo" ? 520 : 350);
    } else {
      place(innerWidth * (0.35 + Math.random() * 0.3), innerHeight * (0.4 + Math.random() * 0.2), false);
      await wait(180);
    }
  }

  async function loop() {
    place(innerWidth * 0.58, innerHeight * 0.52, false);
    await wait(280);
    let n = 0;
    while (true) {
      try { await withTimeout(beat(), 1400); } catch (_) {}
      n += 1;
      if (n % 14 === 0) seen.clear();
      await wait(60);
    }
  }

  if (document.readyState === "complete") loop();
  else addEventListener("load", () => loop(), { once: true });
})();`;
}
