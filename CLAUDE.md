# MySchool Headway — frontend

Teacher-only web app for classroom e-boards (big touch screens, slow PCs and internet).
Shows Headway books: units, exercises + answers, listening (audio + transcript), videos, lesson plans.
Backend is external, no backend code here: `https://api.myschool.memortech.uz/api/v1`
(Swagger: https://api.myschool.memortech.uz/docs).

## Commands
- `npm run dev`: dev server on http://localhost:5173 (`strictPort`: fails if the port is busy).
- `npm run build`: type check (`tsc -b`) + production build to `dist/`.
- `npm run typecheck`: type check only (no linter yet).
- API base URL: `VITE_API_URL` (see `.env.example`), default is the production API.
- Build target Chrome 87+ (old e-board browsers), set in `vite.config.ts`.
- `npm run covers`: regenerate `public/covers/*.webp` from the PNGs in `st/`, `wr/`, `my/` (sharp).
  The PNGs are ~1.2 MB with Cyrillic names: never open them, file names are enough.

## Code map
- `src/api/client.ts`: tokens, single-flight refresh, `api<T>()`, `ApiError` (status 0 = network).
- `src/api/queries.ts`: QueryClient (30 min `staleTime`, no 4xx retries) and query hooks.
- `src/api/types.ts`: API shapes, `LEVELS` order. `src/covers.ts`: book ids that have a cover.
- `src/auth/`: `useSignedIn`, `RequireAuth`. `src/Layout.tsx`: top bar (Teachers link for admins,
  Full screen, Log out) and a per-page `ErrorBoundary`.
- `src/App.tsx`: only Login and Books are in the first bundle; other pages are `React.lazy` chunks
  (Layout prefetches Units/Unit when idle). Budget from the backend: first-load JS ≤ 150 KB gzip, CSS ≤ 30 KB.
- `src/pages/`: `LoginPage`, `BooksPage` (`/`), `UnitsPage` (`/books/:bookId`), `LessonsIndexPage` (`/lessons`),
  `BookReaderPage` (`/books/:bookId/read?page=N|index=N&unit=N`: page images, ±1 neighbours preloaded,
  "On this page" exercises of the unit; exercise `page` = section start page),
  `UnitPage` (`/books/:bookId/units/:unit`),
  `UnitAnswersPage` (`/books/:bookId/units/:unit/answers`), `LessonsPage` (`/lessons/:level`),
  `LessonPage` (`/lessons/:level/:number`), `AdminTeachersPage` (`/admin/teachers`, admin only).
  UI text is English.
- Lessons (Beginner–Intermediate, `LESSON_LEVELS`) give ids only: `LessonPage` filters its SB unit
  (`GET /books/<level>-sb/units/<unit>`) by those ids, so answers still load only on demand.
- `src/unit/Materials.tsx`: exercises + videos + tracks + audio bar, shared by unit and lesson pages.
- `src/unit/`: `Exercises` (answers fetched on "Show answer"; exercises with `has_answers: false` get "Notes":
  note + Teacher's notes; a note "answers are in the audioscript of track X" shows that transcript), `Listening` (track list + the one
  sticky `AudioBar`: transcript, −5 s, Restart), `Videos` (one player, opens without autoplay).
- `src/media/MediaPlayer.tsx`: the only `<audio>`/`<video>`: renews an expired signed URL on
  `error` and resumes, "Try again" + auto retry on `online`; starting one pauses the others.
  Track/video queries: 60 min stale, 90 min gc.
- `src/format.ts`: `levelName`, `PART_NAME`, `unitTitle` (empty title → "Unit N").
- Covers: `public/covers/<book-id>.webp`, My Reading Book as `<level>-reading.webp` (no API yet).
  Advanced has no cover: text placeholder.

## Design
- Brand: primary `#D20302`, secondary `#FFFFFF` (tokens at the top of `src/index.css`). Book covers keep
  their own pink; `src/ui/Cover.tsx` draws a matching cover when there is no image (Advanced).
- Logo: `src/ui/Logo.tsx`, mark traced from the brand logo (white on red; maroon `#821725` favicon).
  Icons: `src/ui/Icon.tsx`.
- Shell (`Layout.tsx`): red sidebar (collapses to icons under 1180 px, logout always visible),
  Students/Kids switch (Kids and Tests show "Soon": not in the API), Ctrl+K search (`src/ui/SearchBox.tsx`).
- Books page = shelves (Student's Book, Workbook, My Reading Book "Soon"), one column per level.

## Stack
- Vite + React + TypeScript + TanStack Query + React Router (`react-router` package).
- Light UI, plain CSS in `src/index.css`, big touch targets (56 px), no animations, no blur filters,
  shadows only on a few big elements (weak e-board GPUs). Never `fetch(..., { cache: "no-store" })`.
- Minimal dependencies: ask before adding one.

## Docs (read only when the task needs them)
- `docs/FRONTEND_GUIDE.uz.md`: full API guide (endpoints, JSON shapes, auth code, admin). Read before writing API code.
- `docs/online_kitob_platformasi_reja.txt`: product plan.
- `docs/BACKEND_TASKS.uz.md`: what we asked the backend for (book pages endpoint, data fixes, CORS, deploy).
- `docs/FRONTEND_TASKS.uz.md`: the backend's answer and rules for us (size budget, pages, cache, data notes).

## API rules that are easy to get wrong
- `Authorization: Bearer <access>` on every call except login/refresh. Access token 60 min, refresh 7 days.
- Refresh tokens are single-use: one refresh in flight, other 401s wait for it. Two parallel refreshes log the teacher out.
- Shared e-board PCs: access token in memory only, refresh token in `sessionStorage`, logout always visible.
- Errors: `{ "error": { "code", "message" } }`. Login 429 = locked 15 min, even with the right password.
- Use API ids only (exercise `id`, track id like `"1.13"`): exercise numbers repeat inside a unit.
- Missing content is normal: `answers_available: false`, `transcript: null` (hide the button),
  unit `title: ""` (show "Unit N"), `page: null`, `answers: []`.
- `stream_url` is signed (2 h, no auth header). On media `error`, refetch the track/video and resume
  from `currentTime`. Never cache it longer than ~1.5 h.
- Fetch answers only on demand. Audio lists `preload="none"`, video `preload="metadata"`,
  no autoplay, never one player per track.
- Admin pages only when `GET /auth/me` returns `role: "admin"`.

## Not in the API: don't invent endpoints, ask
The plan wants student Class Code login, My Reading Book, HTML tests and a Kids level.
The backend has none of them, and its levels are `beginner` … `advanced`, not "Level 1–5".
Class Code: don't build until the manager approves (the site is teacher-only for now).
Book pages exist: `GET /books/{id}/pages` (`pages_available` on books); ask for `thumb_url` before any page list.

## Working rules
- Stay inside this folder. The parent folder is a notes vault with other projects:
  never Glob/Grep it unless the user names a path there.
- Reply in the user's language (usually Uzbek); code and comments in English.

# Compact instructions
When compacting, keep decisions, changed files, open TODOs and the API details in use. Drop file dumps and logs.
