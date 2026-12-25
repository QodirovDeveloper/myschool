import { type Book, isKids, type Level, type Role } from "./api/types";

/** "pre-intermediate" → "Pre-Intermediate"; "beginner-plus" → "Beginner+"; "kids-3" → "Kids 3" */
export const levelName = (level: Level): string => {
  if (level === "beginner-plus") return "Beginner+";
  if (isKids(level)) return `Kids ${level.slice(5)}`;
  return level.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join("-");
};

export const PART_NAME: Record<Book["part"], string> = {
  sb: "Student's Book",
  wb: "Workbook",
  rb: "My Reading Book",
  cb: "Class Book",
  tb: "Teacher's Book",
};

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;

/** The book's series: "Headway 5th edition", "Family and Friends 2nd edition" or "MySchool". */
export const seriesName = (b: Book): string =>
  b.part === "rb" ? "MySchool" : `${isKids(b.level) ? "Family and Friends" : "Headway"} ${ordinal(b.edition)} edition`;

/** The name printed on a drawn cover. */
export const coverBrand = (level: Level, part: Book["part"]): string =>
  part === "rb" ? "My Reading Book" : isKids(level) ? "Family and Friends" : "Headway";

/**
 * A book with units opens its unit list, and so does a Kids book (its parts come from
 * src/kids/sections.ts); a Reading book (pages only) opens straight in the reader.
 */
export const bookPath = (b: Book): string =>
  b.units_count > 0 || isKids(b.level) ? `/books/${b.id}` : `/books/${b.id}/read?index=1`;

// Each unit's colour in the reader (unit tile, player), like headway-4th: Tailwind's 500/400
// gradient stops; pages outside the units are slate.
const UNIT_COLOURS = [
  ["#f43f5e", "#fb923c"], ["#f59e0b", "#facc15"], ["#84cc16", "#10b981"], ["#10b981", "#2dd4bf"],
  ["#06b6d4", "#0ea5e9"], ["#0ea5e9", "#6366f1"], ["#6366f1", "#8b5cf6"], ["#8b5cf6", "#d946ef"],
  ["#d946ef", "#ec4899"], ["#ec4899", "#f43f5e"], ["#f97316", "#f59e0b"], ["#14b8a6", "#06b6d4"],
  ["#ef4444", "#fb7185"], ["#3b82f6", "#22d3ee"],
];
export const unitGradient = (unit: number | null): string => {
  const [a, b] = unit ? UNIT_COLOURS[(unit - 1) % UNIT_COLOURS.length] : ["#64748b", "#334155"];
  return `linear-gradient(135deg, ${a}, ${b})`;
};

/** Unit titles can be empty (Upper-Intermediate, Advanced). */
export const unitTitle = (number: number, title: string): string => title || `Unit ${number}`;

/**
 * A unit as a heading: "Unit 3 · Daily life"; a Kids book's units are not lessons but audio
 * collections ("Class audio"), shown by their title alone.
 */
export const unitHeading = (b: Book | undefined, number: number, title: string): string =>
  b && isKids(b.level) && title ? title : title ? `Unit ${number} · ${title}` : `Unit ${number}`;

export const ROLE_NAME: Record<Role, string> = { superadmin: "Superadmin", admin: "Admin", teacher: "Teacher" };

/** "2026-12-17T10:00:00Z" → "17 Dec 2026", the same on every PC whatever its language. */
export const dateText = (iso: string): string =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** 66 → "1:06"; unknown length → "". */
export function duration(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return "";
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
