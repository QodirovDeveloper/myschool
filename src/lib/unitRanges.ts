import type { BookPage, UnitSummary } from "../api/types";

/** Unit → its pages in the book as PDF indexes, [first, last]. */
export type UnitRanges = Map<number, [first: number, last: number]>;

/** Printed page number → PDF index (the first page with that number). */
export function indexByPrinted(pages: BookPage[]): Map<number, number> {
  const out = new Map<number, number>();
  for (const p of pages) if (p.page !== null && !out.has(p.page)) out.set(p.page, p.index);
  return out;
}

/**
 * Unit ranges from the API's printed `pages` (every unit of every book has them). A unit whose
 * last page is not on the page list ends before the next unit.
 */
export function rangesFromApi(units: UnitSummary[], pages: BookPage[]): UnitRanges {
  const byPrinted = indexByPrinted(pages);
  const found: { unit: number; from: number; to?: number }[] = [];
  for (const u of units) {
    const from = u.pages ? byPrinted.get(u.pages[0]) : undefined;
    if (u.pages && from !== undefined) found.push({ unit: u.number, from, to: byPrinted.get(u.pages[1]) });
  }
  found.sort((a, b) => a.from - b.from);
  const out: UnitRanges = new Map();
  found.forEach(({ unit, from, to }, k) => {
    const next = found[k + 1]?.from;
    out.set(unit, [from, to !== undefined && to >= from ? to : next !== undefined ? next - 1 : from]);
  });
  return out;
}

/**
 * The API's ranges, with the unit opener pages our tool found (all six Student's Books) as
 * unit starts: in five of them the API starts a unit one page after its opener and gives the
 * opener to the unit before. A unit runs to the page before the next opener; the last one keeps
 * the API's length, and reaches at least `atLeast(unit)` (its video icons).
 */
export function withOpeners(api: UnitRanges, openers: Map<number, number>, lastIndex: number, atLeast: (unit: number) => number): UnitRanges {
  if (openers.size === 0) return api;
  const sorted = [...openers.entries()].sort((a, b) => a[1] - b[1]);
  const out: UnitRanges = new Map();
  sorted.forEach(([unit, from], k) => {
    const next = sorted[k + 1]?.[1];
    const r = api.get(unit);
    const end = next !== undefined ? next - 1 : r ? r[1] - (r[0] - from) : from;
    out.set(unit, [from, Math.min(lastIndex, Math.max(from, end, next === undefined ? atLeast(unit) : 0))]);
  });
  for (const [unit, r] of api) if (!out.has(unit)) out.set(unit, r);
  return out;
}

/**
 * Unit ranges from start pages alone (when the API gives none): a unit runs to the page
 * before the next one; the last one gets a typical unit's length, and at least `atLeast(unit)`.
 */
export function rangesFromStarts(starts: Map<number, number>, lastIndex: number, atLeast: (unit: number) => number): UnitRanges {
  const sorted = [...starts.entries()].sort((a, b) => a[1] - b[1]);
  const lengths = sorted.slice(1).map(([, s], i) => s - sorted[i][1]).sort((a, b) => a - b);
  const typical = lengths.length ? lengths[Math.floor(lengths.length / 2)] : 10;
  const out: UnitRanges = new Map();
  sorted.forEach(([unit, from], k) => {
    const next = sorted[k + 1]?.[1];
    out.set(unit, [from, next !== undefined ? next - 1 : Math.min(lastIndex, Math.max(from + typical - 1, atLeast(unit)))]);
  });
  return out;
}

/** The unit a PDF index belongs to, or null (contents, grammar, audioscripts, answer key …). */
export function unitAt(ranges: UnitRanges, index: number): number | null {
  for (const [unit, [from, to]] of ranges) if (index >= from && index <= to) return unit;
  return null;
}

/** The run of pages around `index` that belongs to no unit, e.g. the back of the book. */
export function outsideUnits(ranges: UnitRanges, index: number, firstIndex: number, lastIndex: number): [number, number] {
  const free = (i: number) => unitAt(ranges, i) === null;
  let from = index;
  let to = index;
  while (from > firstIndex && free(from - 1)) from--;
  while (to < lastIndex && free(to + 1)) to++;
  return [from, to];
}

/** The units just before and just after the pages [from, to]. */
export function unitsAround(ranges: UnitRanges, from: number, to: number): { prev: number | null; next: number | null } {
  let prev: { unit: number; at: number } | null = null;
  let next: { unit: number; at: number } | null = null;
  for (const [unit, [first, last]] of ranges) {
    if (last < from && (!prev || last > prev.at)) prev = { unit, at: last };
    if (first > to && (!next || first < next.at)) next = { unit, at: first };
  }
  return { prev: prev?.unit ?? null, next: next?.unit ?? null };
}
