// Shapes returned by the API (docs/FRONTEND_GUIDE.uz.md, sections 2 and 5).

export const LEVELS = [
  "beginner",
  "beginner-plus", // My Reading Book only
  "elementary",
  "pre-intermediate",
  "intermediate",
  "upper-intermediate",
  "advanced",
] as const;

export type Level = (typeof LEVELS)[number];

export type Book = {
  id: string; // "<level>-<part>", e.g. "elementary-sb"
  level: Level;
  /** Student's Book, Workbook, MySchool's My Reading Book (pages only: no units, `page: null`). */
  part: "sb" | "wb" | "rb";
  title: string;
  edition: number;
  units_count: number;
  answers_available: boolean;
  transcripts_available: boolean;
  pages_available: boolean; // GET /books/{id}/pages has page images
};

/** A unit's printed pages, [first, last] (same numbers as a book page's `page`). */
export type PageRange = [first: number, last: number];

export type Me = {
  id: number;
  username: string;
  full_name: string;
  role: "teacher" | "admin";
};

/** Item of GET /books/{book_id}/units. `title` can be "" (show "Unit N"). */
export type UnitSummary = {
  number: number;
  title: string;
  tracks_count: number;
  videos_count: number;
  pages?: PageRange | null;
  /** Workbooks: the Answer key pages at the back with this unit's answers (may show other units too). */
  answer_pages?: PageRange | null;
};

export type ExerciseSummary = {
  id: number; // use this, exercise numbers repeat inside a unit
  number: number;
  page: number | null;
  track_ids: string[];
  has_answers: boolean;
  /** A Teacher's Book note, e.g. "The answers are in the audioscript of track 1.3". */
  has_note?: boolean;
};

/** Answers or a note to show: the ✓ / "Show answer" button. */
export const hasKey = (e: ExerciseSummary): boolean => e.has_answers || Boolean(e.has_note);

export type Section = { title: string; exercises: ExerciseSummary[] };

export type TrackSummary = { id: string; title: string; duration_sec: number | null };

export type VideoSummary = {
  id: number;
  unit: number;
  kind: "opener" | "main";
  title: string;
  duration_sec: number | null;
};

/** GET /books/{book_id}/units/{unit}: no answers here. */
export type UnitDetail = {
  book_id: string;
  number: number;
  title: string;
  sections: Section[];
  tracks: TrackSummary[];
  videos: VideoSummary[];
  pages?: PageRange | null;
  answer_pages?: PageRange | null;
};

/** GET /exercises/{id}: fetched only when the teacher asks for the answer. */
export type ExerciseDetail = ExerciseSummary & {
  book_id: string;
  unit: number;
  section: string;
  instruction: string | null; // Teacher's Book notes
  answers: { item: string | null; text: string }[];
  note: string | null;
};

/** `stream_url` is signed for 2 hours and needs no auth header. */
export type Track = TrackSummary & {
  book_id: string;
  unit: number;
  exercise_ids: number[];
  transcript: string | null;
  stream_url: string;
};

export type Video = VideoSummary & { stream_url: string };

/** Item of GET /admin/teachers (admin only). */
export type Teacher = {
  id: number;
  username: string;
  full_name: string;
  role: "teacher" | "admin";
  is_active: boolean;
  created_at: string; // UTC ISO date
};

/** A track label printed on a page: its box in % of the page (from the top left). */
export type PageTrack = { id: string; x: number; y: number; w: number; h: number };
/** A printed exercise number: its centre in % of the page. */
export type PageExercise = { id: number; x: number; y: number };

/** One page image of a book (WebP, ~1600 px wide), in PDF order. */
export type BookPage = {
  index: number; // order in the PDF, from 1
  page: number | null; // printed page number, same numbering as exercise `page`; null on covers (and every Reading book page)
  width: number;
  height: number;
  image_url: string; // signed like stream_url: same URL for an hour, valid at least 2 hours
  /** Found in the page image and checked against the book data by the backend; [] if none. */
  tracks?: PageTrack[];
  exercises?: PageExercise[];
};

/** GET /books/{book_id}/pages */
export type BookPages = { book_id: string; pages: BookPage[] };
