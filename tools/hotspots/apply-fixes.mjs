// Applies tools/hotspots/fixes.json (labels checked by eye) to public/hotspots/*.json.
//   node tools/hotspots/apply-fixes.mjs
// detect.js applies the same list when it saves, so a new scan keeps the corrections.
import { readFileSync, writeFileSync } from "node:fs";

const fixes = JSON.parse(readFileSync(new URL("./fixes.json", import.meta.url), "utf8"));

/** Changes the labels in `pages` ({ index: [[track, x, y, w, h]] }); returns how many matched. */
export function applyFixes(pages, list) {
  let n = 0;
  for (const [index, x, y, from, to] of list) {
    const label = (pages[index] ?? []).find(([t, lx, ly]) => t === from && Math.abs(lx - x) < 1.5 && Math.abs(ly - y) < 1.5);
    if (label) {
      label[0] = to;
      n++;
    }
  }
  return n;
}

for (const [bookId, list] of Object.entries(fixes)) {
  if (bookId.startsWith("_")) continue;
  const path = new URL(`../../public/hotspots/${bookId}.json`, import.meta.url);
  const data = JSON.parse(readFileSync(path, "utf8"));
  const n = applyFixes(data.pages, list);
  writeFileSync(path, JSON.stringify(data));
  console.log(`${bookId}: ${n} of ${list.length} labels corrected`);
}
