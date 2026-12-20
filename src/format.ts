import type { Book, Level } from "./api/types";

/** "pre-intermediate" → "Pre-Intermediate" */
export const levelName = (level: Level): string =>
  level.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join("-");

export const PART_NAME: Record<Book["part"], string> = { sb: "Student's Book", wb: "Workbook" };

/** Unit titles can be empty (Upper-Intermediate, Advanced). */
export const unitTitle = (number: number, title: string): string => title || `Unit ${number}`;

/** 66 → "1:06"; unknown length → "". */
export function duration(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return "";
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
