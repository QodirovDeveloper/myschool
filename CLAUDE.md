# MySchool Headway — frontend

Teacher-only web app for classroom e-boards (big touch screens, slow PCs and internet).
Shows Headway books: units, exercises + answers, listening (audio + transcript), videos.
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
- `src/auth/`: `useSignedIn`, `RequireAuth`. `src/Layout.tsx`: top nav and a per-page `ErrorBoundary`.
- `src/App.tsx`: only Login and Books are in the first bundle; other pages are `React.lazy` chunks
  (Layout prefetches Units/Unit when idle). Budget from the backend: first-load JS ≤ 150 KB gzip, CSS ≤ 30 KB.
- `src/pages/`: `LoginPage`, `BooksPage` (`/`), `UnitsPage` (`/books/:bookId`),
  `BookReaderPage` (`/books/:bookId/read?page=N|index=N&unit=N`: page images, ±1 neighbours preloaded,
  "On this page" exercises of the unit; exercise `page` = section start page),
  `UnitPage` (`/books/:bookId/units/:unit`),
  `UnitAnswersPage` (`/books/:bookId/units/:unit/answers`), `AdminTeachersPage` (`/admin/teachers`, admin only).
  UI text is English.
- No lesson plans: the user removed them (the API's `/courses/{level}/lessons` is not used).
- `src/unit/Materials.tsx`: the unit page's exercises + videos + tracks + audio bar.
- `src/unit/`: `Exercises` (answers fetched on "Show answer"; exercises with `has_answers: false` get "Notes":
  note + Teacher's notes; a note "answers are in the audioscript of track X" shows that transcript), `Listening` (track list + the one
  sticky `AudioBar`: transcript, −5 s, Restart), `Videos` (list; a row opens `VideoSheet`).
- `src/unit/VideoSheet.tsx`: the one video panel (dark, as big as the screen allows) over the reader
  and the unit page: opens paused (`preload="metadata"`, no autoplay), pauses the audio, Escape
  closes, buttons switch to the unit's other video (opener / main).
- `src/media/MediaPlayer.tsx`: the only `<audio>`/`<video>`: renews an expired signed URL on
  `error` and resumes, "Try again" + auto retry on `online`; starting one pauses the others.
  Track/video queries: 60 min stale, 90 min gc.
- `src/format.ts`: `levelName`, `PART_NAME`, `unitTitle` (empty title → "Unit N").
- Covers: `public/covers/<book-id>.webp`, My Reading Book as `<level>-reading.webp` (no API yet).
  Advanced has no cover: text placeholder.

## Design
- Modelled on the user's earlier site `D:\ikkinchi-miya\ikkinchi-miya\headway-4th` (read-only reference),
  without its glass effect: warm paper background, white cards, big display titles, red unit tiles
  with sans numbers (Georgia's old-style figures sat unevenly). Brand: primary `#D20302` (actions),
  secondary `#FFFFFF`; mint `#12a594` = answers and ✓; ink `#1a1d29` = video buttons.
  Tokens at the top of `src/index.css`. Text: root 16 px (17 px and a 1400 px page from 1600 px wide;
  the user found 18 px too big on desktop). Responsive: pages are checked at 375 px (phone), 768 px
  (tablet), 1280×720 (e-board at 150 %) and 1920×1080; breakpoints 600 / 900 / 1100 px.
- Top bar (`Layout.tsx`): logo left; pill buttons right (Teachers for admins, Ctrl+K search,
  Full screen, Log out), 42 px, icon-only under 900 px; on phones the search takes the whole second
  line. The reader route hides it and has its own header (still with Log out).
- Start page (`BooksPage`): compact hero, then two shelves, "Student's Books" and "Workbooks", six
  covers each (under a cover: name; CEFR + units; audio and video counts from the book's unit list),
  My Reading Book "Soon". No "Continue reading" (the user did not want it).
- Book home (`UnitsPage`): one book only (Student's Book and Workbook are separate books, no tabs):
  compact header (tilted cover, stats, "Read the book"; on phones a small cover beside the title),
  unit cards (tile left, title, tracks / videos / pages; no listened progress, no second link: the
  whole card opens the reader at the unit, or the unit page when the book can't be read).
- Teachers (`AdminTeachersPage`, admin only): one row per teacher.
- All answers (`UnitAnswersPage`): two answer cards side by side on wide screens.
- Reader (`BookReaderPage`): one unit at a time, pages in a column scrolled up and down; the unit's page
  range starts at its opener page (`units` in the hotspots file, Student's Books), else at its first
  exercise page (`lib/pageIndex.ts`), else at its first audio label (`lib/hotspots.ts`); books with
  none of these show all pages. Only the page on screen ±2 has an image.
  Nothing is drawn over the print (the user found boxes on the labels got in the way of reading):
  the track labels and printed video icons are invisible tap areas (the playing label gets a thin
  ring), and their buttons sit in margin rails beside the same row, on the nearer side of the page:
  ▶ track, ✓ answers of its exercise, "Intro" / "Video" (the column keeps 132 px a side for them,
  `RAIL`; under 900 px they go just inside the page edge). Exercises with answers but no label and
  videos the book does not print (Advanced's openers: spot with w = h = 0) get a chip above their
  page; plus dark video chips first in the header chip row. ✓ opens `unit/AnswerSheet` (answers
  hidden until tapped, Show all); videos open `VideoSheet` over the book; a video without a spot
  gets a card above the unit's first page. Player: `unit/PlayerBar` (−5 s, play, +5 s, seek, speed,
  repeat, transcript; on phones two lines). Prev/next unit cards. The last unit's range reaches its
  video icons. Header (the user found it covered too much of the book): 40 px buttons, 34 px chips,
  two rows on every screen (the user wants the media chips on their own lower row): back, unit,
  title + meta, Unit list, zoom, full screen, log out; below them the videos and tracks in one line,
  without a scrollbar (fade at the right end, swipe or mouse wheel: `ChipRow`); 93 px in all; it
  hides while scrolling down. Under 900 px: Unit list icon-only (with search,
  the only way to the unit page), no zoom (the page fills the width), smaller rail buttons.
- Design preview without a login (never type a password): `npm run dev`, then in the console
  `(await import("/tools/preview/mock.js")).start("/books/elementary-sb/read?unit=1")`; it answers
  the API calls with made-up data in that tab only; `window.__go(path)` moves without a reload.
- Audio label positions: `public/hotspots/<book-id>.json` = `{ pages: { <index>: [[track, x, y, w, h]] } }`
  in % of the page, made by `tools/hotspots/detect.js` from the page images (the API has none yet;
  asked in docs/BACKEND_TASKS.uz.md §10). To regenerate: `npm run dev`, log in, then in the browser
  console: `tool = await import("/tools/hotspots/detect.js"); tool.start((await import("/src/api/client.ts")).api)`
  and watch `window.__hotspots`. `vite.config.ts` adds the dev-only `/media` proxy and `/__hotspots` save.
  Misread numbers checked by eye against the pages are in `tools/hotspots/fixes.json` (40 labels, e.g.
  a printed 1.7 read as 1.8); detect.js applies them when it saves, and
  `node tools/hotspots/apply-fixes.mjs` applies them to the current files. detect.js writes only the
  labels: run videos.js after it.
- Video icon positions and unit openers (Student's Books): `videos: { <index>: [[kind, unit, x, y, w, h]] }`
  and `units: { <unit>: [opener index, printed page] }` in the same files, made by
  `tools/hotspots/videos.js` (finds the two printed icons by shape, any level colour; openers in page
  order are units 1, 2, 3 …; one "Watch a video" icon per unit, in the lowest quarter of a page or
  higher up only as a near-perfect match, the circle taken with its soft edge (Upper-Intermediate's
  thin ring); Advanced prints no opener icon: its openers are the pages under a full-width coloured
  banner). Checked against the video titles: every opener and main video of all six SB is on its
  page (Advanced's openers as a chip above the opener page). Run it after detect.js (it keeps the
  labels): logged-in dev tab,
  `tool = await import("/tools/hotspots/videos.js"); await tool.start((await import("/src/api/client.ts")).api)`,
  progress and each unit's match in `window.__videos` (~5 min); for a miss, `tool.inspect(api, bookId)`,
  `tool.lowCandidates(api, bookId, fromIndex, toIndex)` and `tool.probe(api, bookId, index, x, y)`.
- Played tracks: `lib/listened.ts` (localStorage): ✓ on the reader's track chips and rail buttons.
- Logo: `src/ui/Logo.tsx`, traced from the brand logo (maroon `#821725` mark). Icons: `src/ui/Icon.tsx`.

## Stack
- Vite + React + TypeScript + TanStack Query + React Router (`react-router` package).
- Light UI, plain CSS in `src/index.css`, touch targets 46 px (header buttons 40 px, chips and rail
  buttons 34 px, 30 px under 900 px), no animations, no blur filters, shadows only on a few big
  elements (weak e-board GPUs). Never `fetch(..., { cache: "no-store" })`.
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
