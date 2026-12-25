// Kids hotspot tool: finds the audio labels of a Family and Friends book (a red disc icon with
// the track number after it, "02" … "117", printed in track order through the book) and saves
// their boxes to public/hotspots/<book-id>.json, like detect.js does for Headway.
//
// Runs in the browser on the dev server (/media proxy and /__hotspots save, tools/hotspots/plugin.js):
//
//   1. logged-in tab:  tool = await import("/tools/hotspots/kids.js");
//                      await tool.prepare((await import("/src/api/client.ts")).api, "kids-5-cb");
//   2. any tab:        await tool.scan();          // ~1 min; candidates in window.__kidsScan
//                      await tool.sheet(0);        // 32 crops at a time to check by eye: #, page
//   3. any tab:        await tool.save({ drop: [2, 17] });   // the false positives' # numbers
//
// save() numbers the kept labels 1, 2, 3 … in page order, so it refuses unless there is exactly
// one per track: check every crop's printed number on the sheets first. kids-5-cb (2026-12-25):
// 187 candidates, all 117 labels among them, each checked by eye; the rest were pictures and red
// headings or names.

import { canvasOf, loadImage } from "./detect.js";

const INPUT_KEY = "kids-hotspot-input";
const W = 800; // detection width: the disc is ~15 px here

/** Step 1: page links and track ids of one book → localStorage (shared by the tabs). */
export async function prepare(api, bookId) {
  const [{ pages }, units] = await Promise.all([api(`/books/${bookId}/pages`), api(`/books/${bookId}/units`)]);
  const trackIds = [];
  for (const u of units) trackIds.push(...(await api(`/books/${bookId}/units/${u.number}`)).tracks.map((t) => t.id));
  localStorage.setItem(INPUT_KEY, JSON.stringify({ id: bookId, pages: pages.map((p) => ({ index: p.index, page: p.page, url: p.image_url })), trackIds }));
  return `${bookId}: ${pages.length} pages, ${trackIds.length} tracks`;
}

const input = () => JSON.parse(localStorage.getItem(INPUT_KEY) ?? "null");

/** Red blobs of a page at W px wide; with `close`, 1 px gaps are closed first (thin rings fall apart). */
function components(data, w, h, close) {
  const n = w * h;
  const raw = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    if (r > 160 && r - g > 70 && r - b > 60) raw[i] = 1;
  }
  let mask = raw;
  if (close) {
    mask = new Uint8Array(n);
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (raw[i] || raw[i - 1] || raw[i + 1] || raw[i - w] || raw[i + w]) mask[i] = 1;
      }
  }
  const seen = new Uint8Array(n);
  const out = [];
  const stack = [];
  for (let i = 0; i < n; i++) {
    if (!mask[i] || seen[i]) continue;
    let minx = w, miny = h, maxx = 0, maxy = 0, count = 0;
    seen[i] = 1;
    stack.push(i);
    while (stack.length) {
      const j = stack.pop();
      count++;
      const x = j % w, y = (j / w) | 0;
      if (x < minx) minx = x;
      if (x > maxx) maxx = x;
      if (y < miny) miny = y;
      if (y > maxy) maxy = y;
      const next = close ? [j - 1, j + 1, j - w, j + w] : [j - 1, j + 1, j - w, j + w, j - w - 1, j - w + 1, j + w - 1, j + w + 1];
      for (const k of next) if (k >= 0 && k < n && mask[k] && !seen[k]) (seen[k] = 1), stack.push(k);
    }
    out.push({ x: minx, y: miny, w: maxx - minx + 1, h: maxy - miny + 1, fill: count / ((maxx - minx + 1) * (maxy - miny + 1)) });
  }
  return out;
}

/** Discs with a number right after them: their boxes in % of the page. */
function labels(comps, w, h, close) {
  const [minFill, maxFill] = close ? [0.35, 0.85] : [0.2, 0.62];
  const found = [];
  for (const r of comps) {
    if (r.w < 11 || r.w > 26 || r.h < 11 || r.h > 26 || r.w / r.h < 0.75 || r.w / r.h > 1.33 || r.fill < minFill || r.fill > maxFill) continue;
    const cy = r.y + r.h / 2;
    const digits = comps
      .filter((c) => c !== r && c.x > r.x + r.w && c.x < r.x + r.w + 3.5 * r.w && c.h >= 0.3 * r.h && c.h <= 0.85 * r.h && Math.abs(c.y + c.h / 2 - cy) < 0.3 * r.h && c.w <= 1.6 * r.w)
      .sort((a, b) => a.x - b.x);
    let end = null;
    for (const d of digits) {
      const from = end ?? r.x + r.w;
      if (d.x - from > (end === null ? 1.0 : 0.3) * r.w) break;
      end = d.x + d.w;
    }
    if (end === null) continue;
    found.push({ x: (r.x / w) * 100, y: (r.y / h) * 100, w: ((end - r.x) / w) * 100, h: (r.h / h) * 100 });
  }
  return found;
}

const near = (a, b) => a.index === b.index && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 1.5;
/** Two-column pages: the left column top to bottom, then the right one. */
const readingOrder = (a, b) => a.index - b.index || (a.x + a.w / 2 < 50 ? 0 : 1) - (b.x + b.w / 2 < 50 ? 0 : 1) || a.y - b.y;

/** Step 2: every page, both ways (plain and with gaps closed), merged; three pages at a time. */
export async function scan() {
  const book = input();
  if (!book) throw new Error("Run prepare(api, bookId) in a logged-in tab first");
  const state = (window.__kidsScan = { book: book.id, done: 0, total: book.pages.length, candidates: [], errors: [] });
  const found = [];
  let next = 0;
  async function worker() {
    while (next < book.pages.length) {
      const p = book.pages[next++];
      try {
        const img = await loadImage(p.url);
        const h = Math.round((img.naturalHeight * W) / img.naturalWidth);
        const { data } = canvasOf(img, W, h).getImageData(0, 0, W, h);
        for (const close of [false, true])
          for (const f of labels(components(data, W, h, close), W, h, close)) {
            const c = { index: p.index, page: p.page, ...f };
            if (!found.some((o) => near(o, c))) found.push(c);
          }
      } catch (e) {
        state.errors.push(`page ${p.index}: ${e.message ?? e}`);
      }
      state.done++;
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  state.candidates = found.sort(readingOrder);
  return `${state.candidates.length} candidates for ${book.trackIds.length} tracks`;
}

/** Crops of the candidates from `from` (4 × 8), numbered like save()'s `drop`, drawn over the page. */
export async function sheet(from = 0, count = 32) {
  const book = input();
  const list = window.__kidsScan.candidates.slice(from, from + count);
  const cols = 4, cw = 290, ch = 108;
  const c = document.createElement("canvas");
  c.width = cw * cols;
  c.height = ch * Math.ceil(list.length / cols);
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  for (let k = 0; k < list.length; k++) {
    const f = list[k];
    const img = await loadImage(book.pages.find((p) => p.index === f.index).url);
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const sx = Math.max(0, ((f.x - 1.5) / 100) * iw), sy = Math.max(0, ((f.y - 0.9) / 100) * ih);
    const sw = 0.11 * iw, sh = ((f.h + 1.8) / 100) * ih;
    const x = (k % cols) * cw, y = Math.floor(k / cols) * ch;
    const s = Math.min((cw - 6) / sw, (ch - 22) / sh);
    g.drawImage(img, sx, sy, sw, sh, x + 3, y + 20, sw * s, sh * s);
    g.fillStyle = "#000";
    g.font = "bold 13px Arial";
    g.fillText(`#${from + k + 1} page index ${f.index} (p. ${f.page})`, x + 4, y + 14);
    g.strokeStyle = "#bbb";
    g.strokeRect(x, y, cw, ch);
  }
  document.body.innerHTML = "";
  const im = new Image();
  im.src = c.toDataURL("image/png");
  im.style.cssText = `display:block;width:${c.width}px`;
  document.body.appendChild(im);
  window.scrollTo(0, 0);
  return `${list.length} of ${window.__kidsScan.candidates.length}`;
}

/** Step 3: drop the false positives (# from the sheets), number the rest 1, 2, 3 … and save. */
export async function save({ drop = [] } = {}) {
  const book = input();
  const kept = window.__kidsScan.candidates.filter((_, k) => !drop.includes(k + 1));
  if (kept.length !== book.trackIds.length) {
    throw new Error(`${kept.length} labels for ${book.trackIds.length} tracks: find the missing or extra ones on the sheets first`);
  }
  const r2 = (v) => Math.round(v * 100) / 100;
  const pages = {};
  kept.forEach((f, k) => {
    // A little room around the disc and the number, so the outline does not touch the print.
    (pages[f.index] ??= []).push([book.trackIds[k], r2(f.x - 0.4), r2(f.y - 0.3), r2(f.w + 0.8), r2(f.h + 0.6)]);
  });
  const res = await fetch(`/__hotspots/${book.id}`, {
    method: "POST",
    body: JSON.stringify({ book_id: book.id, generated: new Date().toISOString().slice(0, 10), pages }),
  });
  if (!res.ok) throw new Error(`save ${book.id}: ${res.status}`);
  return `${book.id}: ${kept.length} labels on ${Object.keys(pages).length} pages`;
}
