const res = await fetch("https://motionsites.ai/backgrounds");
const html = await res.text();
const m = html.match(
  /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/,
);
console.log("has next data", !!m, "len", html.length);
if (m) {
  const data = JSON.parse(m[1]);
  const s = JSON.stringify(data);
  console.log(s.slice(0, 3000));
  // find interesting keys
  const walk = (obj, path = []) => {
    if (!obj || typeof obj !== "object") return;
    if (Array.isArray(obj) && obj[0]?.thumbnail_url) {
      console.log("found array at", path.join("."), "len", obj.length);
      console.log(JSON.stringify(obj[0]));
      return;
    }
    for (const [k, v] of Object.entries(obj)) {
      if (path.length < 6) walk(v, [...path, k]);
    }
  };
  walk(data);
}
const uuidRe =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
const ids = [...html.matchAll(uuidRe)].map((x) => x[0]);
console.log("uuid count", new Set(ids).size);
const r2 = [...html.matchAll(/pub-86dc5b5484314368ac5436a674b0d919[^\"'\\s]*/g)];
console.log("r2 urls", r2.length, r2.slice(0, 3).map((x) => x[0]));
