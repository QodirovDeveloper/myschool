// Video tool: finds the printed video icons on the Student's Book pages, so the reader can put
// a video button right on them:
//   - the unit opener's "▶ Watch the video introduction": a dark circle with a triangle of the
//     level's colour, on the coloured bar at the foot of the unit's first page;
//   - "▶ Watch a video about …": a circle of the level's colour with a white triangle, once a unit.
// Each opener icon also marks the unit's first page, which gives exact unit page ranges
// (the exercises start a page later, and Upper-Intermediate / Advanced have no exercises).
// Advanced prints no opener icon: its unit openers are the pages under a full-width coloured
// banner, and their video gets a spot without a size (w = h = 0: the reader shows a button above
// that page). A unit whose icon is not sure gets none (the reader then shows a video card).
//
// Like detect.js it runs in the browser on the dev server (it needs the /media proxy and
// /__hotspots from plugin.js), in a logged-in tab:
//   tool = await import("/tools/hotspots/videos.js");
//   await tool.start((await import("/src/api/client.ts")).api);   // ~4 min; progress in window.__videos
//
// Output, added to public/hotspots/<book-id>.json (the audio labels stay as they are):
//   videos: { <page index>: [[kind, unit, x, y, w, h]] }   x, y, w, h in % of the page
//   units:  { <unit>: [opener page index, printed page] }  only when every unit's opener was found

import { canvasOf, loadImage } from "./detect.js";

const SB_BOOKS = ["beginner-sb", "elementary-sb", "pre-intermediate-sb", "intermediate-sb", "upper-intermediate-sb", "advanced-sb"];
const W = 800; // icons are found on a copy 800 px wide
const G = 10; // signature grid: G × G cells
// The icons as printed, learned at the start: [book, page index, x, y on the 800 px copy].
// The levels differ in colour; Upper-Intermediate draws a bigger triangle in a thinner ring.
const REFERENCES = {
  main: [["elementary-sb", 16, 467, 891], ["upper-intermediate-sb", 17, 488, 897]],
  opener: [["elementary-sb", 10, 55, 941]],
};
const OPENER_MAX = 0.12; // signature distance: openers match at 0–0.1, other dark circles from 0.19
const MAIN_MAX = 0.17; // "Watch a video" icons match at 0–0.15, other coloured circles from 0.12 …
// … so icons count in the lowest quarter of the page, where the video box nearly always is, and
// higher up only a near-perfect match in a unit with none low (Pre-Intermediate unit 5: 0.02;
// a quote mark in Upper-Intermediate: 0.11).
const LOW = 0.75;
const MID_MAX = 0.06;
// Advanced's unit openers: the top band of the page is nearly all colour (93–100 %; other pages
// up to 88 %).
const BANNER = 0.9;

const lum = (r, g, b) => (r * 3 + g * 6 + b) / 10;
const sat = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b);
const isColored = (r, g, b) => sat(r, g, b) > 70 && lum(r, g, b) < 200; // the level's colour
// The "Watch a video" circle with its soft edge: Upper-Intermediate's thin ring falls apart
// without the edge pixels.
const isTinted = (r, g, b) => sat(r, g, b) > 40 && lum(r, g, b) < 215;
const isDark = (r, g, b) => lum(r, g, b) < 75 && sat(r, g, b) < 40;
const isWhite = (r, g, b) => lum(r, g, b) > 205 && sat(r, g, b) < 45;

const state = (window.__videos = { phase: "idle", book: null, done: 0, total: 0, stats: {}, errors: [] });

async function pixels(url) {
  const img = await loadImage(url);
  const H = Math.round((img.naturalHeight * W) / img.naturalWidth);
  const ctx = canvasOf(img, W, H);
  const { data } = ctx.getImageData(0, 0, W, H);
  ctx.canvas.width = 0;
  return { data, H };
}

/** Connected areas of the pixels that pass `test`, as boxes in pixels. */
function components(data, H, test) {
  const N = W * H;
  const mask = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (test(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])) mask[i] = 1;
  const seen = new Uint8Array(N);
  const stack = [];
  const out = [];
  for (let s = 0; s < N; s++) {
    if (!mask[s] || seen[s]) continue;
    let minx = W, miny = H, maxx = 0, maxy = 0;
    seen[s] = 1;
    stack.push(s);
    while (stack.length) {
      const q = stack.pop();
      const x = q % W, y = (q / W) | 0;
      if (x < minx) minx = x;
      if (x > maxx) maxx = x;
      if (y < miny) miny = y;
      if (y > maxy) maxy = y;
      if (x > 0 && mask[q - 1] && !seen[q - 1]) { seen[q - 1] = 1; stack.push(q - 1); }
      if (x < W - 1 && mask[q + 1] && !seen[q + 1]) { seen[q + 1] = 1; stack.push(q + 1); }
      if (y > 0 && mask[q - W] && !seen[q - W]) { seen[q - W] = 1; stack.push(q - W); }
      if (y < H - 1 && mask[q + W] && !seen[q + W]) { seen[q + W] = 1; stack.push(q + W); }
    }
    out.push({ x: minx, y: miny, w: maxx - minx + 1, h: maxy - miny + 1 });
  }
  return out;
}

/** Share of the pixels in the middle of the box that pass `test` (the play triangle is there). */
function middle(data, c, test) {
  let n = 0, t = 0;
  for (let y = c.y + Math.round(c.h * 0.3); y < c.y + Math.round(c.h * 0.7); y++)
    for (let x = c.x + Math.round(c.w * 0.3); x < c.x + Math.round(c.w * 0.7); x++) {
      const i = (y * W + x) * 4;
      t++;
      if (test(data[i], data[i + 1], data[i + 2])) n++;
    }
  return t ? n / t : 0;
}

/** Per grid cell of the box: share of `shape` pixels and of `inner` pixels (the triangle). */
function signature(data, c, shape, inner) {
  const f = [];
  for (let gy = 0; gy < G; gy++)
    for (let gx = 0; gx < G; gx++) {
      const xa = c.x + Math.floor((gx * c.w) / G), xb = Math.max(c.x + Math.floor(((gx + 1) * c.w) / G), xa + 1);
      const ya = c.y + Math.floor((gy * c.h) / G), yb = Math.max(c.y + Math.floor(((gy + 1) * c.h) / G), ya + 1);
      let a = 0, b = 0, t = 0;
      for (let y = ya; y < yb; y++)
        for (let x = xa; x < xb; x++) {
          const i = (y * W + x) * 4;
          t++;
          if (shape(data[i], data[i + 1], data[i + 2])) a++;
          else if (inner(data[i], data[i + 1], data[i + 2])) b++;
        }
      f.push(a / t, b / t);
    }
  return f;
}

const distance = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
const square = (c, min, max) => c.w >= min && c.h >= min && c.w <= max && c.h <= max && Math.abs(c.w - c.h) <= 3;

const KINDS = {
  main: { shape: isTinted, inner: isWhite, min: 9, max: 21 },
  opener: { shape: isDark, inner: isColored, min: 14, max: 44 },
};
const templates = { main: [], opener: [] }; // kind → [{ sig, middle }]

async function learn(api) {
  const pagesOf = new Map();
  for (const [kind, refs] of Object.entries(REFERENCES)) {
    templates[kind] = [];
    for (const [book, index, x, y] of refs) {
      if (!pagesOf.has(book)) pagesOf.set(book, (await api(`/books/${book}/pages`)).pages);
      const { data, H } = await pixels(pagesOf.get(book).find((p) => p.index === index).image_url);
      const k = KINDS[kind];
      const c = components(data, H, k.shape).find((b) => square(b, k.min, k.max) && Math.abs(b.x - x) < 5 && Math.abs(b.y - y) < 5);
      if (!c) throw new Error(`reference ${kind} icon not found on ${book} page ${index}`);
      templates[kind].push({ sig: signature(data, c, k.shape, k.inner), middle: middle(data, c, k.inner) });
    }
  }
}

/**
 * Both kinds of icon on one page, with their distance to the nearest reference icon. The
 * middle of a play icon is its triangle: a filled shape (a heading arrow) is dropped.
 */
function iconsOn(data, H) {
  const found = [];
  for (const [kind, k] of Object.entries(KINDS)) {
    const minMiddle = Math.min(...templates[kind].map((t) => t.middle)) * 0.5;
    for (const c of components(data, H, k.shape)) {
      if (!square(c, k.min, k.max)) continue;
      if (middle(data, c, k.inner) < minMiddle) continue;
      const sig = signature(data, c, k.shape, k.inner);
      const d = Math.min(...templates[kind].map((t) => distance(sig, t.sig)));
      if (d < 0.2) found.push({ kind, d, x: c.x / W, y: c.y / H, w: c.w / W, h: c.h / H });
    }
  }
  return found;
}

/** Unit → first page with one of its audio labels (books without opener icons: Advanced). */
function labelStarts(labels) {
  const first = new Map();
  for (const [index, spots] of Object.entries(labels.pages ?? {}))
    for (const [track] of spots) {
      const unit = Number(track.split(".")[0]);
      if (!first.has(unit) || Number(index) < first.get(unit)) first.set(unit, Number(index));
    }
  const out = new Map();
  let last = 0;
  for (const [unit, index] of [...first].sort((a, b) => a[0] - b[0]))
    if (index > last) {
      out.set(unit, index);
      last = index;
    }
  return out;
}

/** Share of colour in the top 7 % of the page (Advanced's unit openers carry a full banner). */
function banner(data, H) {
  let n = 0, t = 0;
  for (let y = 0; y < Math.round(H * 0.07); y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      t++;
      if (sat(data[i], data[i + 1], data[i + 2]) > 60) n++;
    }
  return t ? n / t : 0;
}

async function scanBook(id, pages) {
  state.book = id;
  state.done = 0;
  state.total = pages.length;
  const found = new Map(); // page index → icons
  const banners = new Map(); // page index → colour share of the top band
  let next = 0;
  async function worker() {
    while (next < pages.length) {
      const p = pages[next++];
      try {
        const { data, H } = await pixels(p.image_url);
        const icons = iconsOn(data, H);
        if (icons.length) found.set(p.index, icons);
        banners.set(p.index, banner(data, H));
      } catch (e) {
        state.errors.push(`${id} page ${p.index}: ${e.message ?? e}`);
      }
      state.done++;
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  return { found, banners };
}

const pct = (v) => Math.round(v * 10000) / 100;
const spot = (kind, unit, i) => [kind, unit, pct(i.x), pct(i.y), pct(i.w), pct(i.h)];

/**
 * A "Watch a video" icon: the right size, below the heading band, alone on its row (circles in a
 * row are a list or a table), and low on the page, or higher up only as a near-perfect match
 * (there section arrows, quote marks and list numbers look alike). Better no button than a wrong one.
 */
const shaped = (i, icons) =>
  i.kind === "main" &&
  i.w >= 0.013 &&
  i.w <= 0.025 &&
  i.y >= 0.12 &&
  !icons.some((o) => o !== i && o.kind === "main" && Math.abs(o.y - i.y) < 0.006);
const isMain = (i, icons) => shaped(i, icons) && i.y >= LOW && i.d <= MAIN_MAX;
const isMainHigher = (i, icons) => shaped(i, icons) && i.y < LOW && i.d <= MID_MAX;

/** The unit openers: the printed opener icons, else (Advanced) the banner pages, in page order. */
function openersOf(found, banners, units, labels) {
  const icons = [...found.entries()]
    .flatMap(([index, list]) => list.filter((i) => i.kind === "opener" && i.d <= OPENER_MAX).map((i) => ({ index, i })))
    .sort((a, b) => a.index - b.index);
  if (icons.length) return icons.length === units.length ? icons : `${icons.length} opener icons`;
  // Only around the units (the back of the book has coloured headings too).
  const labelled = [...labelStarts(labels).values()];
  const first = Math.min(...labelled) - 2, last = Math.max(...labelled) + 4;
  const pages = [...banners].filter(([index, share]) => share >= BANNER && index >= first && index <= last).map(([index]) => ({ index, i: null }));
  pages.sort((a, b) => a.index - b.index);
  return pages.length === units.length ? pages : `no opener icons, ${pages.length} banner pages`;
}

/**
 * Openers in page order are units 1, 2, 3 …; each unit's best "Watch a video" icon is its main
 * video. An unprinted opener (Advanced) gets a spot without a size. Without openers at all, the
 * main videos go in page order.
 */
function assign(found, banners, pages, units, labels) {
  const openers = openersOf(found, banners, units, labels);
  if (typeof openers === "string") {
    const fallback = inOrder(found, units, labels);
    return fallback.error ? { ...fallback, error: `${openers}; ${fallback.error}` } : fallback;
  }
  const starts = openers.map((o) => o.index);
  const lengths = starts.slice(1).map((s, k) => s - starts[k]).sort((a, b) => a - b);
  const typical = lengths[Math.floor(lengths.length / 2)] ?? 10;
  const videos = {};
  const unitPages = {};
  const missing = [];
  const matches = []; // "u3:36 0.111": unit, page index, distance (for checking a run)
  units.forEach((u, k) => {
    const from = starts[k];
    // The last unit: a typical unit's length and a little more (Advanced's runs one page longer).
    const to = k + 1 < starts.length ? starts[k + 1] - 1 : from + Math.round(typical * 1.5);
    unitPages[u.number] = [from, pages.find((p) => p.index === from)?.page ?? null];
    if (u.kinds.has("opener")) {
      const o = openers[k].i;
      (videos[from] ??= []).push(o ? spot("opener", u.number, o) : ["opener", u.number, 0, 0, 0, 0]);
    }
    if (!u.kinds.has("main")) return;
    const bestOf = (test) => {
      let best = null;
      for (const [index, icons] of found) {
        if (index < from || index > to) continue;
        for (const i of icons) if (test(i, icons) && (!best || i.d < best.i.d)) best = { index, i };
      }
      return best;
    };
    const best = bestOf(isMain) ?? bestOf(isMainHigher);
    if (best) {
      (videos[best.index] ??= []).push(spot("main", u.number, best.i));
      matches.push(`u${u.number}:${best.index} ${best.i.d.toFixed(3)}`);
    } else missing.push(u.number);
  });
  return { videos, units: unitPages, missing, matches };
}

/** No openers: the low "Watch a video" icons from unit 1's first audio label on, in page order. */
function inOrder(found, units, labels) {
  const from = labelStarts(labels).get(units[0]?.number) ?? 0;
  const all = [...found.entries()]
    .filter(([index]) => index >= from)
    .sort((a, b) => a[0] - b[0])
    .flatMap(([index, list]) => list.filter((i) => isMain(i, list)).sort((a, b) => a.y - b.y || a.x - b.x).map((i) => ({ index, i })));
  // Without openers the order alone decides, so keep only circles of the book's icon size (taken
  // from the closest matches): Advanced's markers in the left margin are a little smaller.
  const px = (i) => Math.round(i.w * W);
  const sizes = all.filter((c) => c.i.d <= 0.11).map((c) => px(c.i)).sort((a, b) => a - b);
  const size = sizes[Math.floor(sizes.length / 2)];
  const icons = all.filter((c) => Math.abs(px(c.i) - size) <= 1);
  const withMain = units.filter((u) => u.kinds.has("main"));
  if (icons.length !== withMain.length) {
    return { error: `no openers; ${icons.length} video icons for ${withMain.length} units`, videos: {}, units: null };
  }
  const videos = {};
  withMain.forEach((u, k) => (videos[icons[k].index] ??= []).push(spot("main", u.number, icons[k].i)));
  const matches = withMain.map((u, k) => `u${u.number}:${icons[k].index} ${icons[k].i.d.toFixed(3)}`);
  // Unit ranges come only from openers: none here.
  return { videos, units: null, missing: [], matches };
}

/** The book's current hotspots file (audio labels), or an empty one. */
async function current(bookId) {
  const res = await fetch(`/hotspots/${bookId}.json`);
  return res.ok && (res.headers.get("content-type") ?? "").includes("json") ? res.json() : { book_id: bookId, pages: {} };
}

async function save(bookId, extra) {
  const out = { ...(await current(bookId)), videos: extra.videos };
  if (extra.units) out.units = extra.units;
  else delete out.units;
  const put = await fetch(`/__hotspots/${bookId}`, { method: "POST", body: JSON.stringify(out) });
  if (!put.ok) throw new Error(`save ${bookId}: ${put.status}`);
}

/**
 * Debugging: every coloured shape near a point of one page ([x, y] in % of the page), with
 * what the checks see: size, share of white in its middle, distance to the reference icons.
 */
export async function probe(api, bookId, index, x, y, radius = 4) {
  if (!templates.main.length) await learn(api);
  const { pages } = await api(`/books/${bookId}/pages`);
  const { data, H } = await pixels(pages.find((p) => p.index === index).image_url);
  const k = KINDS.main;
  return components(data, H, k.shape)
    .filter((c) => Math.abs((c.x / W) * 100 - x) < radius && Math.abs((c.y / H) * 100 - y) < radius && c.w > 4)
    .map((c) => {
      const sig = signature(data, c, k.shape, k.inner);
      const d = Math.min(...templates.main.map((t) => distance(sig, t.sig)));
      return `@${pct(c.x / W)},${pct(c.y / H)} ${c.w}x${c.h}px middle ${middle(data, c, k.inner).toFixed(2)} d ${d.toFixed(3)}`;
    });
}

/** Debugging: play-like circles low on the pages from…to, even weak matches (up to `maxD`). */
export async function lowCandidates(api, bookId, from, to, maxD = 0.35) {
  if (!templates.main.length) await learn(api);
  const { pages } = await api(`/books/${bookId}/pages`);
  const k = KINDS.main;
  const minMiddle = Math.min(...templates.main.map((t) => t.middle)) * 0.5;
  const out = [];
  for (const p of pages.filter((q) => q.index >= from && q.index <= to)) {
    const { data, H } = await pixels(p.image_url);
    for (const c of components(data, H, k.shape)) {
      if (!square(c, k.min, k.max) || c.y / H < LOW) continue;
      const mid = middle(data, c, k.inner);
      if (mid < minMiddle) continue;
      const sig = signature(data, c, k.shape, k.inner);
      const d = Math.min(...templates.main.map((t) => distance(sig, t.sig)));
      if (d < maxD) out.push(`${p.index} @${pct(c.x / W)},${pct(c.y / H)} ${c.w}x${c.h}px middle ${mid.toFixed(2)} d ${d.toFixed(3)}`);
    }
  }
  return out;
}

/** Debugging: every icon-like circle of one book, page by page (nothing is saved). */
export async function inspect(api, bookId) {
  if (!templates.main.length) await learn(api);
  const { pages } = await api(`/books/${bookId}/pages`);
  const { found } = await scanBook(bookId, pages);
  return [...found.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([index, icons]) => `${index}: ` + icons.map((i) => `${i.kind}${isMain(i, icons) ? "*" : ""} ${i.d.toFixed(3)} @${pct(i.x)},${pct(i.y)} w${pct(i.w)}`).join(" | "));
}

/** Learn the two icons, scan every Student's Book, save the positions. */
export async function start(api, books = SB_BOOKS) {
  state.phase = "learning";
  state.errors = [];
  try {
    await learn(api);
    for (const id of books) {
      state.phase = "scanning";
      const [{ pages }, list] = await Promise.all([api(`/books/${id}/pages`), api(`/books/${id}/units`)]);
      const units = [];
      for (const u of list) {
        const d = await api(`/books/${id}/units/${u.number}`);
        units.push({ number: u.number, kinds: new Set(d.videos.map((v) => v.kind)) });
      }
      const { found, banners } = await scanBook(id, pages);
      const result = assign(found, banners, pages, units, await current(id));
      const spots = Object.values(result.videos).flat();
      state.stats[id] = {
        units: units.length,
        openers: spots.filter((s) => s[0] === "opener").length,
        mains: spots.filter((s) => s[0] === "main").length,
        missingMain: result.missing ?? [],
        matches: result.matches ?? [],
        error: result.error ?? null,
      };
      if (!result.error) await save(id, result);
    }
    state.phase = "done";
  } catch (e) {
    state.phase = "failed";
    state.errors.push(String(e?.message ?? e));
  }
  return state;
}
