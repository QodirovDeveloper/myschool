// Shapes returned by the API (docs/FRONTEND_GUIDE.uz.md, sections 2 and 5).

export const LEVELS = [
  "beginner",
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
  part: "sb" | "wb";
  title: string;
  edition: number;
  units_count: number;
  answers_available: boolean;
  transcripts_available: boolean;
  pages_available: boolean; // GET /books/{id}/pages has page images
};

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
};

export type ExerciseSummary = {
  id: number; // use this, exercise numbers repeat inside a unit
  number: number;
  page: number | null;
  track_ids: string[];
  has_answers: boolean;
};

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

/** Lesson plans exist for Beginner to Intermediate only. */
export const LESSON_LEVELS: readonly Level[] = ["beginner", "elementary", "pre-intermediate", "intermediate"];

/** GET /courses/{level}/lessons/{number}: gives ids only, content comes from the unit. */
export type Lesson = {
  level: Level;
  number: number;
  unit: number;
  title: string;
  sb_pages: string | null;
  tb_pages: string | null;
  wb_homework_pages: string | null;
  extra: string[];
  exercise_ids: number[];
  track_ids: string[];
  video_ids: number[];
};

/** Item of GET /courses/{level}/lessons. */
export type LessonSummary = Pick<Lesson, "number" | "unit" | "title" | "sb_pages">;

/** Item of GET /admin/teachers (admin only). */
export type Teacher = {
  id: number;
  username: string;
  full_name: string;
  role: "teacher" | "admin";
  is_active: boolean;
  created_at: string; // UTC ISO date
};

/** One page image of a book (WebP, ~1600 px wide), in PDF order. */
export type BookPage = {
  index: number; // order in the PDF, from 1
  page: number | null; // printed page number, same numbering as exercise `page`; null on covers
  width: number;
  height: number;
  image_url: string; // signed like stream_url: same URL for an hour, valid at least 2 hours
};

/** GET /books/{book_id}/pages */
export type BookPages = { book_id: string; pages: BookPage[] };
