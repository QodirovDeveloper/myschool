// Where the teacher was last reading, per browser (not personal data: book and page only).
export type LastVisit = { bookId: string; page: number | null; unit: number | null };

const KEY = "last-visit";

export function readLastVisit(): LastVisit | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return v && typeof v.bookId === "string" ? v : null;
  } catch {
    return null;
  }
}

export function saveLastVisit(v: LastVisit) {
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    // Private mode or full storage: just don't remember.
  }
}
