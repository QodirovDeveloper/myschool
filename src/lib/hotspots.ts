import { useQuery } from "@tanstack/react-query";

/**
 * Where the audio track labels are on the book pages: [track, x, y, w, h] in % of the page.
 * Made by tools/hotspots from the page images (the API has no positions yet) and served as
 * static files: public/hotspots/<book-id>.json. Books without a file simply have none.
 */
export type Hotspot = [track: string, x: number, y: number, w: number, h: number];
/** A printed video icon: the unit opener's "Watch the video introduction" or "Watch a video". */
export type VideoSpot = [kind: "opener" | "main", unit: number, x: number, y: number, w: number, h: number];
export type BookHotspots = {
  book_id: string;
  pages: Record<string, Hotspot[]>;
  /** Page index → video icons on that page (Student's Books; tools/hotspots/videos.js). */
  videos?: Record<string, VideoSpot[]>;
  /** Unit → its opener page: [PDF index, printed page]. The opener is the unit's first page. */
  units?: Record<string, [index: number, page: number | null]>;
};

export const useHotspots = (bookId: string) =>
  useQuery({
    queryKey: ["hotspots", bookId],
    queryFn: async (): Promise<BookHotspots | null> => {
      const res = await fetch(`/hotspots/${encodeURIComponent(bookId)}.json`);
      // A missing file can come back as the site's index.html (SPA fallback).
      if (!res.ok || !(res.headers.get("content-type") ?? "").includes("json")) return null;
      return res.json();
    },
    staleTime: Infinity,
    gcTime: Infinity,
  });

/** Unit → PDF index of its opener page, where the tool found the openers (else empty). */
export function unitOpeners(h: BookHotspots | null | undefined): Map<number, number> {
  return new Map(Object.entries(h?.units ?? {}).map(([unit, [index]]) => [Number(unit), index]));
}

/**
 * Unit → first PDF page index: the opener pages where known, else the first page where one
 * of its labels appears (the audioscripts at the back of the book come later, so they don't count).
 */
export function unitStartsFromHotspots(h: BookHotspots): Map<number, number> {
  const openers = unitOpeners(h);
  if (openers.size > 0) return openers;
  const first = new Map<number, number>();
  for (const [index, spots] of Object.entries(h.pages)) {
    for (const [track] of spots) {
      const unit = Number(track.split(".")[0]);
      const i = Number(index);
      if (!first.has(unit) || i < first.get(unit)!) first.set(unit, i);
    }
  }
  // Keep only starts that go up with the unit number (a stray label must not reorder units).
  const sorted = [...first.entries()].sort((a, b) => a[0] - b[0]);
  const out = new Map<number, number>();
  let last = 0;
  for (const [unit, index] of sorted) {
    if (index > last) {
      out.set(unit, index);
      last = index;
    }
  }
  return out;
}
