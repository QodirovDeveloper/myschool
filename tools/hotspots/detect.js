// Hotspot tool: finds the audio track labels on the book pages (a grey box with a speaker
// icon and a number like "1.12"), reads the numbers and saves their positions, so the reader
// can put the play buttons right on the page (like the old headway-4th site).
//
// The API has no positions yet; this reads the page images instead. It runs in the browser on
// the dev server (it needs the /media proxy and /__hotspots from plugin.js), in three steps:
//
//   1. logged-in tab:  tool = await import("/tools/hotspots/detect.js");
//                      await tool.prepare((await import("/src/api/client.ts")).api);
//   2. any tab:        tool.scanAll();   // slow (~10 min); progress in window.__hotspots;
//                      each book is cached in tools/hotspots/cache, so a reload loses nothing
//   3. any time:       await tool.reread({ maxDistance: 12 });   // learn, read, save
//
// Saving rewrites the whole file, so a Student's Book loses the video icons and unit openers
// that tools/hotspots/videos.js adds: run that again after saving one. To add books without
// touching the others, prepare only them and save only them (every cached book still teaches
// the digits): tool.prepare(api, ["beginner-wb"]), then tool.scanAll({ only: ["beginner-wb"] }).
//
// Output: public/hotspots/<book-id>.json = { book_id, pages: { <index>: [[track, x, y, w, h]] } }
// with x, y, w, h in % of the page. Labels whose number can't be read are left out.

const API_ORIGIN = "https://api.myschool.memortech.uz";
const DETECT_WIDTH = 800; // find boxes on a smaller copy, read numbers on the full page
const CELLS_X = 6;
const CELLS_Y = 10;

const state = (window.__hotspots = { phase: "idle", book: null, done: 0, total: 0, stats: {}, errors: [] });

// ---------- images ----------

export async function loadImage(url, tries = 2) {
  const img = new Image();
  img.decoding = "async";
  img.src = url.replace(API_ORIGIN, ""); // through the dev proxy: same origin, pixels readable
  // A stalled request must not stop the whole run: give up after 30 s and try once more.
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 30000));
  try {
    await Promise.race([img.decode(), timeout]);
    return img;
  } catch (e) {
    img.src = "";
    if (tries > 1) return loadImage(url, tries - 1);
    throw e;
  }
}

export function canvasOf(img, w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  return ctx;
}

// ---------- 1. label boxes ----------

/** Solid grey or coloured boxes the size of a track label, as fractions of the page. */
export function findBoxes(img) {
  const W = DETECT_WIDTH;
  const H = Math.round((img.naturalHeight * W) / img.naturalWidth);
  const { data } = canvasOf(img, W, H).getImageData(0, 0, W, H);
  const N = W * H;
  const mask = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const lum = (r * 3 + g * 6 + b) / 10;
    // Grey, dark or coloured (grey, green, red, purple labels: every level has its own colour).
    if (lum < 160 || (mx - mn > 90 && lum < 175)) mask[i] = 1;
  }
  const seen = new Uint8Array(N);
  const stack = [];
  const boxes = [];
  for (let s = 0; s < N; s++) {
    if (!mask[s] || seen[s]) continue;
    let minx = W, miny = H, maxx = 0, maxy = 0, area = 0;
    seen[s] = 1;
    stack.push(s);
    while (stack.length) {
      const q = stack.pop();
      const x = q % W, y = (q / W) | 0;
      area++;
      if (x < minx) minx = x;
      if (x > maxx) maxx = x;
      if (y < miny) miny = y;
      if (y > maxy) maxy = y;
      if (x > 0 && mask[q - 1] && !seen[q - 1]) { seen[q - 1] = 1; stack.push(q - 1); }
      if (x < W - 1 && mask[q + 1] && !seen[q + 1]) { seen[q + 1] = 1; stack.push(q + 1); }
      if (y > 0 && mask[q - W] && !seen[q - W]) { seen[q - W] = 1; stack.push(q - W); }
      if (y < H - 1 && mask[q + W] && !seen[q + W]) { seen[q + W] = 1; stack.push(q + W); }
    }
    const w = maxx - minx + 1, h = maxy - miny + 1;
    if (h < 0.0095 * H || h > 0.018 * H) continue; // label height: ~1.3 % of the page
    if (w < 1.5 * h || w > 5 * h) continue;
    if (area < 0.5 * w * h) continue; // solid box with light text inside
    if (minx < 0.01 * W || maxx > 0.97 * W) continue; // page-edge tabs
    boxes.push({ x: minx / W, y: miny / H, w: w / W, h: h / H });
  }
  return boxes;
}

// ---------- 2. characters inside a box ----------

/**
 * Light shapes inside the label, left to right: the speaker icon (one or two pieces) and the
 * characters of the number. Which pieces are the icon is learned (class "I"), not guessed.
 */
export function glyphsOf(full, box) {
  const FW = full.canvas.width, FH = full.canvas.height;
  // A little wider than the box found on the small copy, then the box edges are found again here.
  const cx = Math.max(0, Math.round(box.x * FW) - 3), cy = Math.max(0, Math.round(box.y * FH) - 3);
  const cw = Math.min(FW - cx, Math.round(box.w * FW) + 6), ch = Math.min(FH - cy, Math.round(box.h * FH) + 6);
  if (cw <= 8 || ch <= 8) return [];
  const { data } = full.getImageData(cx, cy, cw, ch);
  const lum = (x, y) => {
    const i = (y * cw + x) * 4;
    return (data[i] * 3 + data[i + 1] * 6 + data[i + 2]) / 10;
  };
  const isPaper = (x, y) => {
    const i = (y * cw + x) * 4;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    return (r * 3 + g * 6 + b) / 10 > 175 && Math.max(r, g, b) - Math.min(r, g, b) < 70;
  };
  // Box edges: rows and columns that are mostly not paper.
  let top = -1, bottom = -1;
  for (let y = 0; y < ch; y++) {
    let n = 0;
    for (let x = 0; x < cw; x++) if (!isPaper(x, y)) n++;
    if (n > 0.6 * cw) { if (top < 0) top = y; bottom = y; }
  }
  if (top < 0 || bottom - top < 8) return [];
  let left = -1, right = -1;
  for (let x = 0; x < cw; x++) {
    let n = 0;
    for (let y = top; y <= bottom; y++) if (!isPaper(x, y)) n++;
    if (n > 0.6 * (bottom - top + 1)) { if (left < 0) left = x; right = x; }
  }
  if (left < 0) return [];
  const x0 = left + 2, x1 = right - 2, y0 = top + 2, y1 = bottom - 2;
  // Text and icon are light on a dark or coloured box: luminance is enough (colour bleeds).
  let boxLum = 0, n0 = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { boxLum += lum(x, y); n0++; }
  boxLum /= Math.max(1, n0);
  const light = (x, y) => lum(x, y) > Math.max(165, boxLum + 45);
  const segs = [];
  for (let x = x0; x <= x1; x++) {
    let n = 0;
    for (let y = y0; y <= y1; y++) if (light(x, y)) n++;
    const last = segs[segs.length - 1];
    if (n) {
      if (last && last.x1 === x - 1) { last.x1 = x; last.px += n; }
      else segs.push({ x0: x, x1: x, px: n });
    }
  }
  const pieces = segs.filter((s) => s.px > 2);
  const glyphs = pieces.map((s) => {
    let gy0 = y1, gy1 = y0;
    for (let y = y0; y <= y1; y++)
      for (let x = s.x0; x <= s.x1; x++)
        if (light(x, y)) { if (y < gy0) gy0 = y; if (y > gy1) gy1 = y; break; }
    const gw = s.x1 - s.x0 + 1, gh = gy1 - gy0 + 1;
    const f = new Array(CELLS_X * CELLS_Y).fill(0);
    for (let cyi = 0; cyi < CELLS_Y; cyi++)
      for (let cxi = 0; cxi < CELLS_X; cxi++) {
        const xa = s.x0 + Math.floor((cxi * gw) / CELLS_X);
        const xb = Math.max(s.x0 + Math.floor(((cxi + 1) * gw) / CELLS_X), xa + 1);
        const ya = gy0 + Math.floor((cyi * gh) / CELLS_Y);
        const yb = Math.max(gy0 + Math.floor(((cyi + 1) * gh) / CELLS_Y), ya + 1);
        let n = 0, t = 0;
        for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) { t++; if (light(x, y)) n++; }
        f[cyi * CELLS_X + cxi] = t ? n / t : 0;
      }
    // Where the piece sits: the dot is low; shape features below are scale-free.
    return { gw, gh, low: (gy0 - y0) / Math.max(1, y1 - y0), f };
  });
  const tallest = Math.max(0, ...glyphs.map((g) => g.gh));
  return glyphs.map((g) => ({ ...g, dot: g.gh <= 0.4 * tallest && g.gw <= 0.5 * tallest && g.low > 0.5 }));
}

// ---------- 3. reading numbers ----------

const samples = new Map(); // "0".."9" and "I" (icon piece) → feature vectors (learned from the pages)

/** Learn from a label whose number is known: leading extra pieces are the icon. */
function addSamples(glyphs, text) {
  const extra = glyphs.length - text.length;
  if (extra < 0 || extra > 3) return false;
  const chars = glyphs.slice(extra);
  for (let i = 0; i < text.length; i++) if ((text[i] === ".") !== chars[i].dot) return false;
  const add = (ch, f) => {
    const list = samples.get(ch) ?? [];
    if (list.length < 80) list.push(f);
    samples.set(ch, list);
  };
  glyphs.slice(0, extra).forEach((g) => add("I", g.f));
  chars.forEach((g, i) => text[i] !== "." && add(text[i], g.f));
  return true;
}

function nearest(f) {
  let best = null, bestD = Infinity;
  for (const [ch, list] of samples)
    for (const s of list) {
      let d = 0;
      for (let i = 0; i < s.length; i++) d += (s[i] - f[i]) ** 2;
      if (d < bestD) { bestD = d; best = ch; }
    }
  return { ch: best, d: bestD };
}

/** "1.12" from the pieces; icon pieces may only come before the number. */
export function readGlyphs(glyphs) {
  let text = "", worst = 0, started = false;
  for (const g of glyphs) {
    if (g.dot) {
      if (!started) return null;
      text += ".";
      continue;
    }
    const { ch, d } = nearest(g.f);
    if (ch === null) return null;
    if (ch === "I") {
      if (started) return null;
      continue;
    }
    started = true;
    text += ch;
    worst = Math.max(worst, d);
  }
  return text ? { text, worst } : null;
}

// ---------- book data ----------

const LEARN_FROM = ["beginner-sb", "elementary-sb", "pre-intermediate-sb", "intermediate-sb"];
const ALL_BOOKS = [
  ...LEARN_FROM, "upper-intermediate-sb", "advanced-sb",
  "beginner-wb", "elementary-wb", "pre-intermediate-wb", "intermediate-wb", "upper-intermediate-wb", "advanced-wb",
];
const INPUT_KEY = "hotspot-input";

/** Step 1 (logged-in tab): page links, track ids and exercise tracks per page → localStorage. */
export async function prepare(api, books = ALL_BOOKS) {
  const input = [];
  for (const id of books) {
    const [{ pages }, units] = await Promise.all([api(`/books/${id}/pages`), api(`/books/${id}/units`)]);
    const trackIds = new Set();
    const expected = new Map();
    for (const u of units) {
      const d = await api(`/books/${id}/units/${u.number}`);
      d.tracks.forEach((t) => trackIds.add(t.id));
      for (const s of d.sections)
        for (const e of s.exercises)
          if (e.page !== null) for (const t of e.track_ids) expected.set(e.page, [...new Set([...(expected.get(e.page) ?? []), t])]);
    }
    input.push({ id, pages: pages.map((p) => ({ index: p.index, page: p.page, url: p.image_url })), trackIds: [...trackIds], expected: [...expected] });
  }
  localStorage.setItem(INPUT_KEY, JSON.stringify(input));
  return input.map((b) => `${b.id}: ${b.pages.length} pages, ${b.trackIds.length} tracks`);
}

const trackKey = (t) => t.split(".").map(Number);
const byTrack = (a, b) => {
  const [a1, a2] = trackKey(a), [b1, b2] = trackKey(b);
  return a1 - b1 || a2 - b2;
};
/** Two-column pages: left column top to bottom, then the right one. */
const readingOrder = (a, b) => (a.x + a.w / 2 < 0.5 ? 0 : 1) - (b.x + b.w / 2 < 0.5 ? 0 : 1) || a.y - b.y;
const round3 = (v) => Math.round(v * 1000) / 1000;

async function cached(id) {
  const res = await fetch(`/tools/hotspots/cache/${id}.json`, { cache: "no-store" });
  if (!res.ok || !(res.headers.get("content-type") ?? "").includes("json")) return null;
  return res.json();
}

/** Boxes and glyphs of every page of a book (pages loaded three at a time), cached on disk. */
async function scanBook(book) {
  state.book = book.id;
  state.done = 0;
  state.total = book.pages.length;
  const found = [];
  let next = 0;
  async function worker() {
    while (next < book.pages.length) {
      const p = book.pages[next++];
      try {
        const img = await loadImage(p.url);
        const boxes = findBoxes(img);
        if (boxes.length) {
          const full = canvasOf(img, img.naturalWidth, img.naturalHeight);
          for (const b of boxes) b.glyphs = glyphsOf(full, b).map((g) => ({ ...g, f: g.f.map(round3) }));
          full.canvas.width = 0; // free the big canvas
        }
        found.push({ index: p.index, page: p.page, boxes: boxes.sort(readingOrder) });
      } catch (e) {
        state.errors.push(`${book.id} page ${p.index}: ${e.message ?? e}`);
      }
      state.done++;
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  found.sort((a, b) => a.index - b.index);
  const scan = { id: book.id, trackIds: book.trackIds, expected: book.expected, found };
  const res = await fetch(`/__hotspots/scan/${book.id}`, { method: "POST", body: JSON.stringify(scan) });
  if (!res.ok) throw new Error(`cache ${book.id}: ${res.status}`);
}

/** Step 2 (any tab, even logged out): scan the books not cached yet. Then reread(opts). */
export async function scanAll(opts = {}) {
  const input = JSON.parse(localStorage.getItem(INPUT_KEY) ?? "[]");
  state.phase = "scanning";
  try {
    for (const book of input) if (!(await cached(book.id))) await scanBook(book);
    state.phase = "reading";
    await reread(opts);
    state.phase = "done";
  } catch (e) {
    state.phase = "failed";
    state.errors.push(String(e?.message ?? e));
  }
  return state;
}

/** Samples from pages where the labels found match the exercises' tracks one to one. */
function learnFromExercises(scan) {
  let n = 0;
  for (const pg of scan.found) {
    const exp = pg.page !== null ? scan.expected.get(pg.page) : null;
    if (!exp || exp.length !== pg.boxes.length) continue;
    const tracks = [...exp].sort(byTrack);
    pg.boxes.forEach((b, i) => {
      if (addSamples(b.glyphs ?? [], tracks[i])) n++;
    });
  }
  return n;
}

function readAll(scan, maxDistance) {
  const reads = []; // in page order
  const undotted = [];
  scan.found.forEach((pg, pi) => {
    for (const b of pg.boxes) {
      b.read = null;
      const r = readGlyphs(b.glyphs ?? []);
      if (!r || r.worst > maxDistance) continue;
      if (/^\d{2,4}$/.test(r.text)) undotted.push({ b, r, pi });
      if (!/^\d{1,2}\.\d{1,2}$/.test(r.text) || !scan.trackIds.has(r.text)) continue;
      b.read = r;
      reads.push({ b, unit: Number(r.text.split(".")[0]), pi });
    }
  });
  // The dot can be lost (it is tiny): put it back where the number becomes a track of the
  // unit read on the pages around it.
  for (const u of undotted) {
    const near = reads.filter((x) => Math.abs(x.pi - u.pi) <= 2).map((x) => x.unit);
    if (!near.length) continue;
    const unit = near.sort((a, c) => near.filter((v) => v === c).length - near.filter((v) => v === a).length)[0];
    for (let k = 1; k < u.r.text.length; k++) {
      const t = `${u.r.text.slice(0, k)}.${u.r.text.slice(k)}`;
      if (Number(t.split(".")[0]) === unit && scan.trackIds.has(t)) {
        u.b.read = { ...u.r, text: t };
        reads.push({ b: u.b, unit, pi: u.pi });
        break;
      }
    }
  }
  reads.sort((a, c) => a.pi - c.pi);
  // The unit digit can be misread (8 ↔ 9, 4 ↔ 5). Every page belongs to a unit: from the
  // exercises where the book has them, else from what most labels around it say. A label of
  // that unit or the next one (unit openers come first) stays; another unit is corrected to
  // the page's unit when that track exists, else dropped.
  const starts = new Map();
  for (const [page, tracks] of scan.expected)
    for (const t of tracks) {
      const u = Number(t.split(".")[0]);
      if (!starts.has(u) || page < starts.get(u)) starts.set(u, page);
    }
  const startList = [...starts.entries()].sort((a, c) => a[1] - c[1]);
  const bodyEnd = startList.length ? startList[startList.length - 1][1] + 14 : -1;
  const unitByPage = (P) => {
    if (P === null || !startList.length || P > bodyEnd) return null;
    let found = null;
    for (const [u, s] of startList) if (s <= P) found = u;
    return found;
  };
  for (const r of reads) {
    if (!r.b.read) continue;
    let ctx = unitByPage(scan.found[r.pi].page);
    if (ctx === null) {
      const around = reads.filter((x) => x !== r && x.b.read && Math.abs(x.pi - r.pi) <= 3).map((x) => x.unit);
      if (around.length < 2) continue;
      ctx = around.sort((a, c) => around.filter((v) => v === c).length - around.filter((v) => v === a).length)[0];
    }
    if (r.unit === ctx || r.unit === ctx + 1) continue;
    const fixed = `${ctx}.${r.b.read.text.split(".")[1]}`;
    if (scan.trackIds.has(fixed)) {
      r.b.read = { ...r.b.read, text: fixed };
      r.unit = ctx;
    } else {
      r.b.read = null;
    }
  }

  // A read whose unit is far from both neighbours is most likely a misread.
  reads.forEach((r, i) => {
    const prev = reads[i - 1], next = reads[i + 1];
    const far = (o) => !o || Math.abs(o.unit - r.unit) > 1;
    if (far(prev) && far(next) && (prev || next)) r.b.read = null;
  });
}

function pagesOf(scan) {
  const pages = {};
  const seen = new Set();
  let boxes = 0, read = 0;
  for (const pg of scan.found)
    for (const b of pg.boxes) {
      boxes++;
      if (!b.read) continue;
      read++;
      seen.add(b.read.text);
      (pages[pg.index] ??= []).push([b.read.text, ...[b.x, b.y, b.w, b.h].map((v) => Math.round(v * 10000) / 100)]);
    }
  return { pages, stats: { boxes, read, tracksFound: seen.size, tracksInBook: scan.trackIds.size } };
}

/** Labels checked by eye (tools/hotspots/fixes.json): [page index, x, y, read as, printed]. */
async function applyFixes(bookId, pages) {
  const res = await fetch("/tools/hotspots/fixes.json");
  const list = res.ok ? ((await res.json())[bookId] ?? []) : [];
  for (const [index, x, y, from, to] of list) {
    const label = (pages[index] ?? []).find(([t, lx, ly]) => t === from && Math.abs(lx - x) < 1.5 && Math.abs(ly - y) < 1.5);
    if (label) label[0] = to;
  }
}

async function save(bookId, pages) {
  await applyFixes(bookId, pages);
  const res = await fetch(`/__hotspots/${bookId}`, {
    method: "POST",
    body: JSON.stringify({ book_id: bookId, generated: new Date().toISOString().slice(0, 10), pages }),
  });
  if (!res.ok) throw new Error(`save ${bookId}: ${res.status}`);
}

/**
 * Step 3: learn the digits, read every label and save public/hotspots/*.json (from the cache).
 * opts.only: save just these books; opts.save === false: save nothing.
 */
export async function reread(opts = {}) {
  const maxDistance = opts.maxDistance ?? 12;
  const scans = {};
  for (const id of ALL_BOOKS) {
    const c = await cached(id);
    if (c) scans[id] = { ...c, trackIds: new Set(c.trackIds), expected: new Map(c.expected) };
  }
  samples.clear();
  let learned = 0;
  for (const id of LEARN_FROM) if (scans[id]) learned += learnFromExercises(scans[id]);
  state.learned = learned;
  // Two more rounds: confident reads become samples.
  for (let round = 0; round < 2; round++) {
    for (const id of Object.keys(scans)) readAll(scans[id], maxDistance / 2);
    for (const id of Object.keys(scans))
      for (const pg of scans[id].found) for (const b of pg.boxes) if (b.read) addSamples(b.glyphs ?? [], b.read.text);
  }
  state.stats = {};
  for (const id of Object.keys(scans)) {
    readAll(scans[id], maxDistance);
    const { pages, stats } = pagesOf(scans[id]);
    state.stats[id] = stats;
    if (opts.save !== false && (!opts.only || opts.only.includes(id))) await save(id, pages);
  }
  state.samples = Object.fromEntries([...samples].map(([k, v]) => [k, v.length]));
  return state.stats;
}
