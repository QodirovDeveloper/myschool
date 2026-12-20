// Book ids with a cover in public/covers/ (made by `npm run covers`).
// Advanced has no cover yet: the books page shows a text placeholder.
const COVERS = new Set([
  "beginner-sb", "beginner-wb",
  "elementary-sb", "elementary-wb",
  "pre-intermediate-sb", "pre-intermediate-wb",
  "intermediate-sb", "intermediate-wb",
  "upper-intermediate-sb", "upper-intermediate-wb",
]);

export const coverUrl = (bookId: string): string | null =>
  COVERS.has(bookId) ? `/covers/${bookId}.webp` : null;

// My Reading Book covers (no books in the API yet: shown as "coming soon").
const READING_COVERS = new Set(["beginner", "elementary", "pre-intermediate", "intermediate", "upper-intermediate"]);

export const readingCoverUrl = (level: string): string | null =>
  READING_COVERS.has(level) ? `/covers/${level}-reading.webp` : null;
