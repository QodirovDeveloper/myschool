# MySchool Headway — frontend

Teacher-only web app for classroom e-boards (big touch screens, slow PCs and internet).
Shows Headway books: units, exercises + answers, listening (audio + transcript), videos; MySchool's
own My Reading Books (pages only); and Kids books, Oxford Family and Friends 2nd edition (pages only;
Kids 5 Class Book also its class audio).
Backend is external, no backend code here: `https://api.myschool.memortech.uz/api/v1`
(Swagger: https://api.myschool.memortech.uz/docs).

## Commands
- `npm run dev`: dev server on http://localhost:5173 (`strictPort`: fails if the port is busy).
- `npm run build`: type check (`tsc -b`) + production build to `dist/`.
- `npm run typecheck`: type check only (no linter yet).
- API base URL: `VITE_API_URL` (see `.env.example`), default is the production API.
- Build target Chrome 87+ (old e-board browsers), set in `vite.config.ts`.
- `npm run covers`: regenerate `public/covers/*.webp` from the PNG / WebP images in `st/`, `wr/`, `my/` (sharp).
  The PNGs are ~1.2 MB with Cyrillic names: never open them, file names are enough.

## Code map
- `src/api/client.ts`: tokens, single-flight refresh, `api<T>()`, `ApiError` (status 0 = network),
  `changePassword` (profile: saves the new token pair the API answers with).
- `src/api/queries.ts`: QueryClient (30 min `staleTime`, no 4xx retries) and query hooks; `useMe` (`meKey`),
  `useAccounts({ role?, created_by? })` = `GET /admin/users` (refetched on every page open, 5 min gc).
- `src/api/types.ts`: API shapes, `LEVELS` order (`beginner-plus` exists only for Reading books),
  `KIDS_LEVELS` (`kids-1` … `kids-5`), `ALL_LEVELS`, `isKids`, parts `sb` / `wb` / `rb` and Kids `cb`
  (Class Book) / `wb` / `tb` (Teacher's Book: levels 3 and 4), `hasKey` (answers or a Teacher's Book note: `has_answers || has_note`), `Role`
  (`superadmin` / `admin` / `teacher`), `Me` (with `created_at`), `Account` (an item of `/admin/users`).
  `src/covers.ts`: book ids that have a cover; Reading books (`<level>-rb`) use `<level>-reading.webp`.
- `src/auth/`: `useSignedIn`, `RequireAuth`, `signOut` (logout + empty the query cache: shared PCs).
  `src/Layout.tsx`: top nav (menu by role) and a per-page `ErrorBoundary`.
- `src/App.tsx`: only Login and the books pages (Headway `/`, Kids `/kids`) are in the first bundle; other pages are `React.lazy` chunks
  (Layout prefetches Units/Unit when idle). Budget from the backend: first-load JS ≤ 150 KB gzip, CSS ≤ 30 KB.
- `src/pages/`: `LoginPage`, `BooksPage` (`/`: Headway and My Reading Book) and `KidsPage` (`/kids`), both
  in `BooksPage.tsx`, `UnitsPage` (`/books/:bookId`),
  `BookReaderPage` (`/books/:bookId/read?page=N|index=N&unit=N`: one unit's pages; a page outside
  every unit opens the run of such pages around it (contents, audioscripts, Answer key); books
  without units show all pages; exercise `page` = section start page),
  `UnitPage` (`/books/:bookId/units/:unit`),
  `UnitAnswersPage` (`/books/:bookId/units/:unit/answers`), `AdminsPage` (`/admin/admins`, superadmin),
  `TeachersPage` (`/admin/teachers`: the superadmin's "Teachers" = all, `?by=<account id>|none`; an
  admin's "My teachers" = only theirs), `ProfilePage` (`/profile`, everyone). UI text is English.
- `src/kids/sections.ts`: every Kids book's parts (Starter, units, Fluency Time, Review, Culture …) as
  [first PDF index, label], read by eye from the books' section banners and Workbook contents on
  2026-12-25 (the API has no Kids units); `kidsSections(bookId)`, `sectionHeading`. `src/kids/KidsBookHome.tsx`:
  a Kids book's home (rendered by `UnitsPage`).
- `src/admin/accounts.tsx`: the admin pages' shared parts: `ForRoles` guard, account row + editor,
  "add" form, list states, `useNotice` (the done message at the bottom of the screen).
- No lesson plans: the user removed them (the API's `/courses/{level}/lessons` is not used).
- `src/lib/unitRanges.ts`: unit page ranges as PDF indexes from the API's printed `pages`
  (`rangesFromApi`), Student's Book starts moved to our opener pages (`withOpeners`, see Reader),
  the old start-page fallback (`rangesFromStarts`), `unitAt`, `outsideUnits`, `unitsAround`.
- `src/unit/Materials.tsx`: the unit page's exercises + videos + tracks + audio bar.
- `src/unit/AnswerKeySheet.tsx`: a Workbook unit's answers = its `answer_pages` (the Answer key at the
  back, as page images: OCR misreads them) in a wide sheet; "Open in the book" opens them in the
  reader. `src/unit/PageImage.tsx`: one page image, renews an expired signed link once.
- `src/unit/`: `Exercises` (answers fetched on "Show answer", also for `has_note` exercises; the others get
  "Notes": Teacher's notes; a note "answers are in the audioscript of track X" shows that transcript), `Listening` (the track
  list), `PlayerBar` (the one audio player of the reader and the unit page), `Videos` (list; a row opens `VideoSheet`).
- `src/unit/VideoSheet.tsx`: the one video panel (dark, as big as the screen allows) over the reader
  and the unit page: opens paused (`preload="metadata"`, no autoplay), pauses the audio, Escape
  closes, buttons switch to the unit's other video (opener / main).
- `src/media/MediaPlayer.tsx`: the only `<audio>`/`<video>`: renews an expired signed URL on
  `error` and resumes, "Try again" + auto retry on `online`; starting one pauses the others.
  Track/video queries: 60 min stale, 90 min gc.
- `src/format.ts`: `levelName` ("beginner-plus" → "Beginner+", "kids-3" → "Kids 3"), `PART_NAME`,
  `seriesName` ("Headway 5th edition", "Family and Friends 2nd edition", "MySchool"), `coverBrand`,
  `bookPath` (Reading books open straight in the reader; Kids books and books with units their home), `unitGradient` (each unit's colour in the
  reader and player, from headway-4th), `unitTitle` (empty title → "Unit N"), `unitHeading` (a Kids
  unit by its title alone), `ROLE_NAME`, `dateText` ("17 Dec 2026" on every PC).
- Covers: `public/covers/<book-id>.webp`, My Reading Book as `<level>-reading.webp`, made from the
  PNG or WebP sources in `st/`, `wr/`, `my/` (every Headway and Reading book has one). A book without
  one gets a drawn cover (`src/ui/Cover.tsx`): all Kids books for now, "Family and Friends »" on it,
  Class Book orange, Workbook light, Teacher's Book teal.

## Design
- Modelled on the user's earlier site `D:\ikkinchi-miya\ikkinchi-miya\headway-4th` (read-only reference),
  without its glass effect: warm paper background, white cards, big display titles, red unit tiles
  with sans numbers (Georgia's old-style figures sat unevenly). Brand: primary `#D20302` (actions),
  secondary `#FFFFFF`; mint `#12a594` = answers and ✓; ink `#1a1d29` = video buttons.
  Tokens at the top of `src/index.css`. Text: root 16 px (17 px and a 1400 px page from 1600 px wide;
  the user found 18 px too big on desktop). Responsive: pages are checked at 375 px (phone), 768 px
  (tablet), 1280×720 (e-board at 150 %) and 1920×1080; breakpoints 600 / 900 / 1100 px.
- Top bar (`Layout.tsx`): logo left; pill buttons right: the menu by role (superadmin: Admins,
  Teachers; admin: My teachers; teacher: none), Ctrl+K search, Full screen, Profile (everyone), Log out;
  42 px, icon-only under 900 px. On phones: logo, menu and Profile on the first line; search, Full
  screen and Log out on the second. The reader route hides it and has its own header (still with Log out).
- Start pages: Headway (`/`) and Kids (`/kids`) are separate pages (the user asked on 2026-12-25), with
  a "Headway | Kids" switch at the top of both (white pill group, the open one red). No "Continue
  reading" and no CEFR levels (A1 … C1) anywhere: the user removed both.
  - Headway (`BooksPage`): compact hero ("Headway from Beginner to Advanced"), then the shelves
    "Student's Books", "Workbooks" (six covers each; under a cover: name; units; audio and video counts
    from the book's unit list) and "My Reading Book" (4 books, open straight in the reader at
    `?index=1`); "Coming soon" only for reading covers the API has no book for.
  - Kids (`KidsPage`): hero "Kids · Family and Friends 1 to 5", then a shelf per level (Kids 1 … Kids 5)
    with its Class Book, Workbook and Teacher's Book, named by the part; three cover slots a level, two
    levels in a row from 1000 px, so the covers match the Headway shelves; under a cover: the part's
    name and "15 units" (from `src/kids/sections.ts`). Every Kids book opens its home.
- Book home (`UnitsPage`): one book only (Student's Book and Workbook are separate books, no tabs):
  compact header (tilted cover, stats, "Read the book"; on phones a small cover beside the title),
  unit cards (tile left, title, tracks / videos / pages; no listened progress, no second link: the
  whole card opens the reader at the unit, or the unit page when the book can't be read). Reading
  books (no units): header and "Read the book" only. Workbooks: "Answer key pages" stat.
- Kids book home (`KidsBookHome`; the user asked on 2026-12-25 for units, "simple and clear"): "Kids
  books" back, the same header ("Family and Friends 2nd edition · Class Book", "Kids 3", "15 units",
  kids-5-cb also "117 tracks" and "All audio"), "Read the book" (`?index=1`); "Units": the Starter and
  every unit as a card (tile in the unit's colour, `unitGradient`; the Starter's a book icon), "Unit 3 ·
  pp. 20–25 · 🎧 8"; "More in this book": the other parts as small links with their pages. A card or
  link opens the reader at that part (`?section=unit-3`).
- Unit page: Workbooks get "Answers" (mint) next to "Open book": the `AnswerKeySheet`. Kids (kids-5-cb's
  "Class audio", via "All audio"): the title as the heading, "Back to the book", only the tracks, in
  columns (`TrackList columns`: 5 at 1280 px, 1 on a phone), under a heading per part of the book (from
  the page each track's label is printed on).
- Admin pages (`AdminsPage`, `TeachersPage`): a card per account (initials, name + username,
  Active / Blocked, "Added 17 Dec 2026", one own cell, Edit); from 900 px the cells line up in fixed
  columns. Edit opens the editor in the card: name, new password, Block / Unblock (at once), Make admin
  / Make teacher (superadmin) and Delete (both after a confirmation); done actions show a dark message
  at the bottom for 5 s. Admins: own cell = "N teachers" (counted from `?role=teacher` by
  `created_by_id`: the API has no count); the name or the count opens Teachers filtered by that admin;
  delete / make teacher say the admin's teachers stay with the superadmin. Teachers (superadmin):
  "Added by" cell and filter (admins, You, No admin = `created_by` null). My teachers (admin): no
  roles, no filter.
- Profile (`ProfilePage`): name as the title, Log out; "Your account" card (username, role, date
  added, name form: `PATCH /auth/me`) and "Change password" card (current, new, repeat; 400 "Current
  password is wrong", 429 "Too many attempts, try again later"), side by side from 900 px.
- All answers (`UnitAnswersPage`): two answer cards side by side on wide screens.
- Reader (`BookReaderPage`): one unit at a time, pages in a column scrolled up and down. Unit pages
  come from the API's `pages` (`lib/unitRanges.ts`), but in the Student's Books a unit starts at its
  opener page (`units` in the hotspots file) and runs to the page before the next opener: in 5 of the 6
  SB the API starts one page after the opener (reported in docs/BACKEND_TASKS.uz.md §12; Advanced and
  all Workbooks match). Without API ranges: opener, else first exercise page, else first audio label.
  A page outside every unit opens the run of such pages around it (the Answer key, audioscripts);
  Reading books show all pages, labelled by their order ("p. 5" = 5th image: `page` is null). Kids
  books: one part at a time (`?section=`, from `src/kids/sections.ts`; the API's units are not used),
  the header "Unit 3 · My things" with the unit's number in its colour, the chips = the tracks printed
  on the part's pages (kids-5-cb), previous / next part cards, Unit list → the book's home; the cover
  and contents (before the first part) open as a run like the back of a Headway book. Kids pages print
  numbers the API could not always read (`page: null` → "—"); the header's "/ N" appears only when the
  last page has a number.
  Only the page on screen ±2 has an image.
  Header, page marks and player copy headway-4th (the user asked for it on 2026-12-22; the earlier
  margin rails and "nothing drawn over the print" are gone), in our colours, without its glass,
  pulse and animations (weak GPUs):
  - Header: a floating card 8 px from the top (as wide as the pages, at least 680 px; full width
    under 900 px): 36 px round frameless buttons (back, Unit list, zoom −/+, full screen, log out),
    the unit tile in the unit's colour (`unitGradient`), title + meta (11 px), Workbooks' mint
    "Answers" pill (`AnswerKeySheet`); below, the media chips in one line (the user wants them on their
    own lower row): dark video chips, then 28 px track chips (mint ✓ once heard, equaliser bars while
    playing), no scrollbar (fade, swipe or mouse wheel: `ChipRow`). It tucks itself away after 6 s
    untouched or when scrolling down (scrolls we cause don't count); scrolling up, touching it or the
    "Unit 1 · p. 10 ⌄" tab brings it back. Under 900 px Answers is icon-only, no zoom (the pages fill
    the width).
  - On the page: each printed track label is an outlined button (red; green once heard; filled with a
    halo while playing), printed video icons have a dark ring, and a small see-through mint ✓ sits
    just left of the exercise number (`left: max(2px, x% − 12px)`, translate −66 %, like headway-4th).
    Labels: the API's page `tracks`, plus ours (public/hotspots) for tracks the API placed on no page,
    if they don't overlap one of its labels. ✓ (answers or a note, `hasKey`): at the printed exercise
    number (the API's page `exercises`), else just left of its track label, else a chip above its
    section's page (the list the backend asked to keep). Videos the book does not print (Advanced's
    openers: spot with w = h = 0) get a chip above their page. Page frames: white, 24 px corners,
    the page number in a dark pill.
  - Player (`unit/PlayerBar`, also on the unit page): a floating card like the header; one row on
    wide screens (track tile in the unit's colour, title + "Elementary · Unit 1", −5 s / play / +5 s,
    seek bar showing played and loaded, speed, repeat, transcript, close), two rows on phones.
  ✓ opens `unit/AnswerSheet` (answers hidden until tapped, Show all); videos open `VideoSheet` over
  the book; a video without a spot gets a card above the unit's first page. Prev/next unit cards
  (also below the back matter). The last unit's range reaches its video icons. Back goes to the book
  page, or to the start page for books without units.
- Design preview without a login (never type a password): `npm run dev`, then in the console
  `(await import("/tools/preview/mock.js")).start("/books/elementary-sb/read?unit=1")` (second argument:
  `"superadmin"` (default), `"admin"` or `"teacher"`; `window.__role("admin")` switches; the accounts
  answer like the API, incl. 400 / 403 / 404 / 409 / 429; the 12 Kids books, kids-5-cb with 117 tracks); it answers
  the API calls with made-up data in that tab only; `window.__go(path)` moves without a reload.
- Audio label positions: the API now gives them per page (`tracks`, `exercises`; better coverage, checked
  against the book data). Ours remain the fallback for tracks it placed nowhere:
  `public/hotspots/<book-id>.json` = `{ pages: { <index>: [[track, x, y, w, h]] } }` in % of the page,
  made by `tools/hotspots/detect.js` from the page images, for all 6 SB and 6 WB (the Beginner,
  Pre-Intermediate and Intermediate Workbooks got audio on 2026-12-24). To regenerate: `npm run dev`, log in,
  then in the console `tool = await import("/tools/hotspots/detect.js"); await tool.prepare((await
  import("/src/api/client.ts")).api)`, then `tool.scanAll()` (any tab, ~10 min for all books, progress in
  `window.__hotspots`, scans cached in `tools/hotspots/cache`). To add books without touching the
  others: `tool.prepare(api, ["beginner-wb"])` and `tool.scanAll({ only: ["beginner-wb"] })`.
  `vite.config.ts` adds the dev-only `/media` proxy and `/__hotspots` save. Our reading of the
  Workbook labels is weaker (where both have a label the API was right every time).
  Misread numbers checked by eye against the pages are in `tools/hotspots/fixes.json` (54 labels, e.g.
  a printed 1.7 read as 1.8); detect.js applies them when it saves, and
  `node tools/hotspots/apply-fixes.mjs` applies them to the current files. Saving rewrites a whole
  file: after saving a Student's Book run videos.js again.
- Kids audio labels (the API places none): `public/hotspots/kids-5-cb.json`, all 117 tracks on their pages
  (a red disc and the number, "02" … "117", printed in track order), every one checked by eye on
  2026-12-25. Made with `tools/hotspots/kids.js` for the next Kids books with audio: logged-in tab
  `tool = await import("/tools/hotspots/kids.js"); await tool.prepare((await import("/src/api/client.ts")).api, "kids-4-cb")`,
  then `await tool.scan()` (~1 min), `await tool.sheet(0)`, `sheet(32)` … to check the crops by eye,
  and `await tool.save({ drop: [<# of each false positive>] })`, which numbers the rest 1, 2, 3 … and
  refuses unless there is one label per track. The dev save (`plugin.js`) takes Kids ids too.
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
- Light UI, plain CSS in `src/index.css`, touch targets 46 px (reader header and player buttons 36 px,
  chips 28 px, the ✓ dots 20 × 16 px with a larger invisible tap area), no animations, no blur
  filters, shadows only on a few big elements (weak e-board GPUs). Never `fetch(..., { cache: "no-store" })`.
- Minimal dependencies: ask before adding one.

## Docs (read only when the task needs them)
- `docs/FRONTEND_GUIDE.uz.md`: full API guide (endpoints, JSON shapes, auth code, admin). Read before writing API code.
- `docs/online_kitob_platformasi_reja.txt`: product plan.
- `docs/BACKEND_TASKS.uz.md`: what we asked the backend for (book pages endpoint, data fixes, CORS, deploy;
  §12: our answer to FRONTEND_TASKS_2/3 and the Student's Book unit start error; §13: Kids audio for the
  other books, Kids units and page `tracks`).
- `docs/FRONTEND_TASKS.uz.md`: the backend's answer and rules for us (size budget, pages, cache, data notes).
- `docs/FRONTEND_TASKS_2.uz.md` (2026-12-21): page `tracks` / `exercises`, unit `pages`, `has_note`,
  Reading books (`rb`), Workbook `answer_pages`. `docs/FRONTEND_TASKS_3.uz.md` (2026-12-22): the urgent
  fixes (unit pages for every book, Reading shelf, Workbook answers). `docs/FRONTEND_TASKS_4.uz.md`
  (2026-12-23): roles (superadmin, admin, teacher), `/admin/users`, the profile page; the exact shapes are
  in Swagger (`/api/v1/openapi.json`). `docs/FRONTEND_TASKS_5.uz.md` (2026-12-25): the Kids books
  (it says files 2–4 are done). FRONTEND_GUIDE.uz.md is still the 2026-12-20 version: the backend's
  update did not arrive.

## API rules that are easy to get wrong
- `Authorization: Bearer <access>` on every call except login/refresh. Access token 60 min, refresh 7 days.
- Refresh tokens are single-use: one refresh in flight, other 401s wait for it. Two parallel refreshes log the teacher out.
- Shared e-board PCs: access token in memory only, refresh token in `sessionStorage`, logout always visible.
- Errors: `{ "error": { "code", "message" } }`. Login 429 = locked 15 min, even with the right password.
- Use API ids only (exercise `id`, track id like `"1.13"`): exercise numbers repeat inside a unit.
- Kids track ids have no unit part (`"57"`): never take the unit from the id. The track's own `unit`
  (`GET /books/{id}/tracks/{track}`) says it; Headway ids (`"unit.track"`) only while that loads.
- Missing content is normal: `answers_available: false`, `transcript: null` (hide the button),
  unit `title: ""` (show "Unit N"), `page: null`, `answers: []`.
- `stream_url` is signed (2 h, no auth header). On media `error`, refetch the track/video and resume
  from `currentTime`. Never cache it longer than ~1.5 h.
- Fetch answers only on demand. Audio lists `preload="none"`, video `preload="metadata"`,
  no autoplay, never one player per track.
- Roles from `GET /auth/me`: `superadmin` (only `myschool`, made on the server), `admin`, `teacher`.
  Admins page only for the superadmin; Teachers for the superadmin (all teachers) and admins (only the
  ones they added: others give 404); teachers get no admin menu. Use `/admin/users` (`/admin/teachers`
  is the old name). Only the superadmin sends `role` (an admin's `role: "admin"` = 403). Nobody edits
  their own account there (400): that is the profile (`PATCH /auth/me`, `POST /auth/me/password`).

## Not in the API: don't invent endpoints, ask
The plan wants student Class Code login, My Reading Book, HTML tests and a Kids level.
My Reading Book now exists (4 books, `part: "rb"`, pages only, one more level `beginner-plus`), and
so do the Kids books (12, levels `kids-1` … `kids-5`, parts `cb` / `wb` / `tb`, pages only; audio only
in kids-5-cb). HTML tests do not, and the Headway levels are `beginner` … `advanced`, not "Level 1–5".
Class Code: don't build until the manager approves (the site is teacher-only for now).
Book pages exist: `GET /books/{id}/pages` (`pages_available` on books); ask for `thumb_url` before any page list.

## Working rules
- Stay inside this folder. The parent folder is a notes vault with other projects:
  never Glob/Grep it unless the user names a path there.
- Reply in the user's language (usually Uzbek); code and comments in English.

# Compact instructions
When compacting, keep decisions, changed files, open TODOs and the API details in use. Drop file dumps and logs.
