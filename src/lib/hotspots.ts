import { useQuery } from "@tanstack/react-query";
import type { BookPage } from "../api/types";

/**
 * Where the audio track labels are on the book pages: [track, x, y, w, h] in % of the page.
 * The API now gives them per page (`tracks`); our own detection (tools/hotspots, served as
 * public/hotspots/<book-id>.json) fills gaps and has the video icons and unit openers.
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

const overlaps = (a: Hotspot, b: Hotspot) => a[1] < b[1] + b[3] && b[1] < a[1] + a[3] && a[2] < b[2] + b[4] && b[2] < a[2] + a[4];

/**
 * Track labels per page index: the API's (checked against the book data by the backend), plus
 * ours for tracks the API placed on no page, unless they overlap one of its labels (then ours
 * is a misread). Without API positions at all, ours alone.
 */
export function trackSpots(pages: BookPage[], local: BookHotspots | null): Map<number, Hotspot[]> {
  const out = new Map<number, Hotspot[]>();
  const fromApi = new Set<string>();
  for (const p of pages) {
    const list = (p.tracks ?? []).map((t): Hotspot => [t.id, t.x, t.y, t.w, t.h]);
    for (const [id] of list) fromApi.add(id);
    if (list.length) out.set(p.index, list);
  }
  for (const [key, spots] of Object.entries(local?.pages ?? {})) {
    const index = Number(key);
    const api = out.get(index) ?? [];
    const extra = spots.filter((s) => !fromApi.has(s[0]) && !api.some((a) => overlaps(a, s)));
    if (extra.length) out.set(index, [...api, ...extra]);
  }
  return out;
}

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
      if (!track.includes(".")) continue; // Kids ids ("57") say nothing about the unit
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
