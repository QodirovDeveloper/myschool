// Book ids with a cover in public/covers/ (made by `npm run covers`).
// Advanced has no cover yet: the books page shows a text placeholder.
const COVERS = new Set([
  "beginner-sb", "beginner-wb",
  "elementary-sb", "elementary-wb",
  "pre-intermediate-sb", "pre-intermediate-wb",
  "intermediate-sb", "intermediate-wb",
  "upper-intermediate-sb", "upper-intermediate-wb",
]);

// My Reading Book covers by level (Beginner+ has none yet).
const READING_COVERS = new Set(["beginner", "elementary", "pre-intermediate", "intermediate", "upper-intermediate"]);

export const readingCoverUrl = (level: string): string | null =>
  READING_COVERS.has(level) ? `/covers/${level}-reading.webp` : null;

/** Reading books are "<level>-rb" in the API; their covers are "<level>-reading.webp". */
export const coverUrl = (bookId: string): string | null => {
  if (COVERS.has(bookId)) return `/covers/${bookId}.webp`;
  const reading = /^(.+)-rb$/.exec(bookId);
  return reading ? readingCoverUrl(reading[1]) : null;
};
