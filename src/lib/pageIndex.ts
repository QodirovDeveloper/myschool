import type { ExerciseSummary, Section, UnitDetail } from "../api/types";

/** What is on one printed page: the unit and the sections that run over it. */
export type PageEntry = { unit: number; sections: Section[] };

export type PageIndex = {
  /** Printed page → unit and sections. Only books with exercise pages (SB Beginner–Intermediate). */
  byPage: Map<number, PageEntry>;
  /** Unit number → first printed page (where its first section starts). */
  firstPage: Map<number, number>;
  /** Unit containing a printed page: the last unit that starts on or before it. */
  unitOf: (page: number) => number | null;
};

const startOf = (s: Section) => s.exercises.find((e) => e.page !== null)?.page ?? null;

/**
 * Exercise `page` is the page where its section starts; a section runs until the next
 * section starts (and may share that page). The last section of a unit runs until the page
 * before the next unit, or to the unit's last page (`lastPage`, from the API) when the next
 * unit is not loaded.
 */
export function buildPageIndex(units: UnitDetail[], lastPage?: Map<number, number>): PageIndex {
  const sorted = [...units].sort((a, b) => a.number - b.number);
  const firstPage = new Map<number, number>();
  for (const u of sorted) {
    const p = u.sections.map(startOf).find((x) => x !== null);
    if (p != null) firstPage.set(u.number, p);
  }
  const byPage = new Map<number, PageEntry>();
  sorted.forEach((u, ui) => {
    const starts = u.sections.map(startOf);
    const nextUnitFirst = sorted.slice(ui + 1).map((n) => firstPage.get(n.number)).find((p) => p != null);
    u.sections.forEach((section, i) => {
      const start = starts[i];
      if (start === null) return;
      const nextStart = starts.slice(i + 1).find((p) => p !== null);
      const end = nextStart ?? (nextUnitFirst != null ? nextUnitFirst - 1 : (lastPage?.get(u.number) ?? start + 1));
      for (let p = start; p <= Math.max(start, end); p++) {
        const entry = byPage.get(p) ?? { unit: u.number, sections: [] };
        entry.sections.push(section);
        byPage.set(p, entry);
      }
    });
  });
  const starts = [...firstPage.entries()].sort((a, b) => a[1] - b[1]);
  const unitOf = (page: number) => {
    let found: number | null = null;
    for (const [unit, p] of starts) if (p <= page) found = unit;
    return found;
  };
  return { byPage, firstPage, unitOf };
}

/** Track ids used by the exercises of these sections, in order, without repeats. */
export const tracksOf = (sections: Section[]): string[] => [
  ...new Set(sections.flatMap((s) => s.exercises.flatMap((e: ExerciseSummary) => e.track_ids))),
];
