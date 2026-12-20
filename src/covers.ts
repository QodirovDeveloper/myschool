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
