import { memo, type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router";
import { ApiError } from "../api/client";
import { pagesQuery, trackQuery, unitQuery, useBooks, useUnit, useUnits } from "../api/queries";
import { type BookPage, type ExerciseSummary, hasKey, type Section, type UnitDetail, type VideoSummary } from "../api/types";
import { signOut } from "../auth/session";
import { duration, levelName, PART_NAME, unitGradient } from "../format";
import { type Hotspot, trackSpots, type VideoSpot, unitOpeners, unitStartsFromHotspots, useHotspots } from "../lib/hotspots";
import { useListened } from "../lib/listened";
import { type KidsSection, kidsSections, sectionHeading } from "../kids/sections";
import { buildPageIndex } from "../lib/pageIndex";
import { indexByPrinted, outsideUnits, rangesFromApi, rangesFromStarts, type UnitRanges, unitAt, unitsAround, withOpeners } from "../lib/unitRanges";
import { AnswerKeySheet } from "../unit/AnswerKeySheet";
import { AnswerSheet } from "../unit/AnswerSheet";
import { PageImage } from "../unit/PageImage";
import { PlayerBar } from "../unit/PlayerBar";
import { VideoSheet } from "../unit/VideoSheet";
import { Icon } from "../ui/Icon";

// Page width steps (CSS px); the teacher picks one with − / +, remembered on this PC.
const WIDTHS = [560, 660, 760, 880, 1020, 1200];
const ZOOM_KEY = "reader-zoom";
// Pages with a loaded image around the one on screen (the rest are empty frames).
const NEAR = 2;
// The page column's side padding (keep in step with .reader-column).
const SIDE = 16;

type Sheet = { id: number; title: string };
/** An exercise of the open unit, with the title of its answer key. */
type KeyedExercise = { exercise: ExerciseSummary; sheet: Sheet };

/**
 * The book, one unit at a time, as a column of pages scrolled up and down (like headway-4th).
 * URL: /books/:bookId/read?unit=3 (&page=30 printed or &index=33). Unit pages come from the
 * API (`pages` of each unit). A page outside every unit (contents, audioscripts, Answer key)
 * opens with the run of such pages around it; books without units (Reading books) show all
 * their pages, and so does a book whose one unit has no pages (kids-5-cb's "Class audio"), with
 * that unit's tracks. ▶ and ✓ sit on the printed track labels and exercise numbers.
 */
export function BookReaderPage() {
  const { bookId = "" } = useParams();
  const [params] = useSearchParams();
  const book = useBooks().data?.find((b) => b.id === bookId);
  // Kids books: their parts (Starter, units, Fluency Time …) come from the books themselves
  // (the API has none): one part at a time, like a Headway unit (?section=unit-3).
  const sections = useMemo(() => kidsSections(bookId), [bookId]);
  const pagesQ = useQuery(pagesQuery(bookId));
  const unitsQ = useUnits(bookId);
  const hotspotsQ = useHotspots(bookId);
  const hotspots = hotspotsQ.data ?? null;
  const listened = useListened(bookId);

  const pages = useMemo(() => pagesQ.data?.pages ?? [], [pagesQ.data]);
  const units = useMemo(() => unitsQ.data ?? [], [unitsQ.data]);
  const byPrinted = useMemo(() => indexByPrinted(pages), [pages]);
  const firstIndex = pages[0]?.index ?? 1;
  const lastIndex = pages[pages.length - 1]?.index ?? 0;
  // Reading books print no page numbers: their pages are counted instead.
  const numbered = useMemo(() => pages.some((p) => p.page !== null), [pages]);
  const pageLabel = (p: BookPage) => (p.page !== null ? `p. ${p.page}` : !numbered ? `p. ${p.index}` : p.index === 1 ? "Cover" : "—");

  // Unit pages from the API, starting at the unit opener pages where the tool found them
  // (Student's Books: the API leaves the opener to the unit before). Without API ranges, books
  // with exercises need every unit's exercises to find where units start.
  const lastVideoPage = useCallback(
    (unit: number) =>
      Math.max(0, ...Object.entries(hotspots?.videos ?? {}).filter(([, list]) => list.some((s) => s[1] === unit)).map(([i]) => Number(i))),
    [hotspots],
  );
  const rawApiRanges = useMemo(() => rangesFromApi(units, pages), [units, pages]);
  const fromApi = rawApiRanges.size > 0;
  const apiRanges = useMemo(
    () => (fromApi ? withOpeners(rawApiRanges, unitOpeners(hotspots), lastIndex, lastVideoPage) : rawApiRanges),
    [fromApi, rawApiRanges, hotspots, lastIndex, lastVideoPage],
  );
  const withExercises = book?.answers_available ?? false;
  const listsLoaded = pagesQ.isSuccess && unitsQ.isSuccess;
  const unitResults = useQueries({
    queries: units.map((u) => ({ ...unitQuery(bookId, u.number), enabled: withExercises && listsLoaded && !fromApi })),
  });
  const loaded = unitResults.map((r) => r.data).filter((d): d is UnitDetail => Boolean(d));
  const loadedKey = loaded.map((u) => u.number).join(",");

  // Without API ranges: units start at their opener pages where the tool found them, else at
  // their first exercise page, else at their first audio label (the last unit reaches its
  // video icons).
  const fallbackRanges = useMemo<UnitRanges>(() => {
    if (fromApi || hotspotsQ.isPending || pages.length === 0) return new Map();
    let starts = unitOpeners(hotspots);
    if (starts.size === 0) {
      starts = new Map();
      for (const [unit, printed] of buildPageIndex(loaded).firstPage) {
        const i = byPrinted.get(printed);
        if (i) starts.set(unit, i);
      }
    }
    if (starts.size === 0 && hotspots) starts = unitStartsFromHotspots(hotspots);
    return rangesFromStarts(starts, lastIndex, lastVideoPage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromApi, hotspotsQ.isPending, hotspots, pages, byPrinted, loadedKey, lastIndex, lastVideoPage]);
  const sectionRanges = useMemo(
    () => (sections ? new Map(sections.map((x, k) => [k + 1, [x.from, x.to] as [number, number]])) : null),
    [sections],
  );
  const ranges = sectionRanges ?? (fromApi ? apiRanges : fallbackRanges);
  // The openers file can move unit starts: wait for it too (a small static file).
  const rangesReady = !unitsQ.isPending && !hotspotsQ.isPending;

  // Which unit: ?unit=, else the one holding the requested page.
  const wantIndex = Number(params.get("index")) || null;
  const wantPage = Number(params.get("page")) || null;
  const requestedIndex = wantIndex ?? (wantPage ? byPrinted.get(wantPage) : undefined) ?? null;
  // Kids: ?section=, else the part holding the requested page (the API's units are not used).
  const sectionNo = sections
    ? sections.findIndex((x) => x.key === params.get("section")) + 1 || (requestedIndex ? unitAt(ranges, requestedIndex) : null)
    : null;
  const section: KidsSection | null = sections && sectionNo ? sections[sectionNo - 1] : null;
  // A book whose units have no pages at all and only one unit: that unit, over every page.
  const onlyUnit = ranges.size === 0 && units.length === 1 ? units[0].number : null;
  const unit = sections ? null : Number(params.get("unit")) || (requestedIndex ? unitAt(ranges, requestedIndex) : null) || onlyUnit;
  const rangeKey = sectionNo ?? unit; // the open part's key in `ranges`

  const range = useMemo<[number, number] | null>(() => {
    if (pages.length === 0) return null;
    if (rangeKey) return ranges.get(rangeKey) ?? null;
    if (requestedIndex && ranges.size > 0) return outsideUnits(ranges, requestedIndex, firstIndex, lastIndex);
    return null;
  }, [rangeKey, ranges, pages, requestedIndex, firstIndex, lastIndex]);
  const shown = useMemo(() => (range ? pages.filter((p) => p.index >= range[0] && p.index <= range[1]) : pages), [range, pages]);

  const unitInfo = units.find((u) => u.number === unit);
  const unitDetail = useUnit(bookId, unit ?? 0).data;

  // The exercises at hand (the open unit's, every unit's when loaded): their answer-key titles,
  // and the pages their sections run over (for exercises the API did not place on a page).
  const details = useMemo(() => {
    const byNumber = new Map(loaded.map((u) => [u.number, u]));
    if (unitDetail) byNumber.set(unitDetail.number, unitDetail);
    return [...byNumber.values()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadedKey, unitDetail]);
  const lastPrinted = useMemo(() => new Map(units.flatMap((u) => (u.pages ? [[u.number, u.pages[1]] as const] : []))), [units]);
  const index = useMemo(() => buildPageIndex(details, lastPrinted), [details, lastPrinted]);
  const exercises = useMemo(() => {
    const out = new Map<number, KeyedExercise>();
    for (const u of details)
      for (const s of u.sections)
        for (const e of s.exercises) out.set(e.id, { exercise: e, sheet: { id: e.id, title: `${s.title} · Exercise ${e.number}` } });
    return out;
  }, [details]);
  // Exercises whose printed number the API found on some page of the book.
  const placed = useMemo(() => new Set(pages.flatMap((p) => (p.exercises ?? []).map((e) => e.id))), [pages]);
  const spots = useMemo(() => trackSpots(pages, hotspots), [pages, hotspots]);

  const [current, setCurrent] = useState(0);
  const [zoom, setZoom] = useState(() => {
    const z = Number(localStorage.getItem(ZOOM_KEY));
    return Number.isInteger(z) && z >= 0 && z < WIDTHS.length ? z : 2;
  });
  const [trackId, setTrackId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [video, setVideo] = useState<VideoOpen | null>(null);
  const [keyPages, setKeyPages] = useState(false);
  const [headHidden, setHeadHidden] = useState(false);
  const scrolledFor = useRef<string | null>(null);

  // The header tucks itself away after a few seconds without being touched, or when the page
  // is scrolled down; scrolling up, touching it or the small tab brings it back (headway-4th).
  const headRef = useRef<HTMLElement>(null);
  const hovering = useRef(false);
  const hideTimer = useRef(0);
  const quietUntil = useRef(0); // scrolls we caused ourselves (opening a page, chip jumps)
  const revealHead = useCallback(() => {
    setHeadHidden(false);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (!hovering.current && !headRef.current?.querySelector(":focus-visible")) setHeadHidden(true);
    }, 6000);
  }, []);
  const showHead = useCallback(() => {
    quietUntil.current = Date.now() + 1200;
    revealHead();
  }, [revealHead]);
  useEffect(() => {
    showHead();
    return () => window.clearTimeout(hideTimer.current);
  }, [showHead]);
  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const dy = window.scrollY - lastY;
      if (Math.abs(dy) < 6) return;
      lastY = window.scrollY;
      if (hovering.current || Date.now() < quietUntil.current) return;
      if (dy < 0) return revealHead();
      window.clearTimeout(hideTimer.current);
      setHeadHidden(true);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [revealHead]);

  // Open at the requested page (or the top of the run of pages) once the frames exist.
  useLayoutEffect(() => {
    const key = `${bookId}/${rangeKey}/${shown[0]?.index}/${shown.length}/${requestedIndex}`;
    if (!rangesReady || shown.length === 0 || scrolledFor.current === key) return;
    scrolledFor.current = key;
    quietUntil.current = Date.now() + 1200;
    const i = requestedIndex ? Math.max(0, shown.findIndex((p) => p.index === requestedIndex)) : 0;
    setCurrent(i);
    if (i > 0) document.getElementById(`pg-${shown[i].index}`)?.scrollIntoView({ block: "start" });
    else window.scrollTo({ top: 0 });
  }, [bookId, rangeKey, shown, requestedIndex, rangesReady]);

  // Which page is in the middle of the screen.
  useEffect(() => {
    if (shown.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setCurrent(Number((e.target as HTMLElement).dataset.i));
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    document.querySelectorAll("[data-i]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [shown, rangesReady]);

  const currentPage = shown[current];

  function changeZoom(step: number) {
    const z = Math.min(WIDTHS.length - 1, Math.max(0, zoom + step));
    setZoom(z);
    localStorage.setItem(ZOOM_KEY, String(z));
  }

  function scrollToIndex(i: number) {
    const p = shown[i];
    if (!p) return;
    quietUntil.current = Date.now() + 1200;
    document.getElementById(`pg-${p.index}`)?.scrollIntoView({ block: "start" });
  }

  // Left / right arrows: previous / next page (up and down scroll as usual).
  const nav = useRef({ current, scrollToIndex });
  nav.current = { current, scrollToIndex };
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      // An open answer key or video keeps the arrows (the video player seeks with them).
      if (document.querySelector('[aria-modal="true"]')) return;
      if (e.key === "ArrowRight") nav.current.scrollToIndex(nav.current.current + 1);
      else if (e.key === "ArrowLeft") nav.current.scrollToIndex(nav.current.current - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // A track chip plays the track and brings its label into view.
  function playChip(id: string) {
    setTrackId(id);
    quietUntil.current = Date.now() + 1200;
    document.querySelector(`[data-track="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "center" });
  }

  // Kids: the tracks printed on this part's pages (their labels: src/lib/hotspots.ts).
  const sectionTracks = useMemo(() => {
    if (!sections) return [];
    const ids = new Set(shown.flatMap((p) => (spots.get(p.index) ?? []).map(([id]) => id)));
    return [...ids].map((id) => ({ id, title: "", duration_sec: null }));
  }, [sections, shown, spots]);
  const tracks = sections ? sectionTracks : (unitDetail?.tracks ?? []);
  // The playing track's unit, for the player's colour and second line: from the track itself
  // (Kids track ids are "57", not "unit.track": FRONTEND_TASKS_5 §3), else from a Headway id
  // while it loads (the same query as the player's, so no second request).
  const playing = useQuery({ ...trackQuery(bookId, trackId ?? ""), enabled: trackId !== null }).data;
  const playUnit = sections
    ? (section?.number ?? null)
    : (playing?.unit ?? (trackId?.includes(".") ? Number(trackId.split(".")[0]) || null : unit));
  const partName = section ? (section.kind === "unit" ? `Unit ${section.number}` : section.kind === "starter" ? "Starter" : section.title) : null;
  const videos = unit ? (unitDetail?.videos ?? []) : [];
  // Videos whose printed icon was found get a button on the page (tools/hotspots/videos.js);
  // the others get a card above the unit's first page.
  const kindsOnPages = useMemo(() => {
    const kinds = new Set<VideoSummary["kind"]>();
    for (const list of Object.values(hotspots?.videos ?? {})) for (const s of list) if (s[1] === unit) kinds.add(s[0]);
    return kinds;
  }, [hotspots, unit]);
  const cardVideos = videos.filter((v) => !kindsOnPages.has(v.kind));
  const openVideoSpot = useCallback((u: number, kind: VideoSummary["kind"]) => setVideo({ unit: u, kind }), []);
  const answers = unitDetail ? unitDetail.sections.flatMap((s) => s.exercises).filter(hasKey).length : 0;
  const around = shown.length ? unitsAround(ranges, shown[0].index, shown[shown.length - 1].index) : { prev: null, next: null };
  const keyRange = unit !== null ? unitInfo?.answer_pages : null;
  const noUnits = book?.units_count === 0;
  const notFound = pagesQ.error instanceof ApiError && pagesQ.error.status === 404;
  const width = WIDTHS[zoom];

  return (
    <div className="reader">
      {/* A floating card like headway-4th: the buttons, then the unit's videos and tracks in one
          line. It tucks itself away after a few seconds untouched (revealHead). */}
      <header
        ref={headRef}
        className={headHidden ? "reader-head is-hidden" : "reader-head"}
        inert={headHidden}
        onPointerEnter={() => {
          hovering.current = true;
          showHead();
        }}
        onPointerLeave={() => {
          hovering.current = false;
          showHead();
        }}
        onPointerDown={showHead}
        onFocus={showHead}
      >
        {/* As wide as the pages (at least room for its buttons), like headway-4th */}
        <div className="reader-card" style={{ maxWidth: Math.max(width + 2 * SIDE, 680) }}>
        <div className="reader-head-row">
          <Link
            className="head-btn"
            to={noUnits && !sections ? "/" : `/books/${bookId}`}
            aria-label={noUnits && !sections ? "All books" : "Back to the book"}
          >
            <Icon name="arrowLeft" size={18} />
          </Link>
          <span className="unit-badge" style={{ background: unitGradient(sections ? (section?.number ?? null) : unit) }}>
            {(sections ? section?.number : unit) ?? <Icon name="book" size={16} />}
          </span>
          <div className="reader-head-text">
            <strong>
              {section ? (
                section.kind === "extra" ? (
                  section.title
                ) : (
                  <>
                    <span className="muted">{partName} · </span>
                    {section.title}
                  </>
                )
              ) : unit ? (
                unitInfo?.title ? (
                  <>
                    <span className="muted">Unit {unit} · </span>
                    {unitInfo.title}
                  </>
                ) : (
                  `Unit ${unit}`
                )
              ) : (
                (book?.title ?? bookId)
              )}
            </strong>
            <span className="reader-meta">
              {currentPage && (
                <span>
                  {pageLabel(currentPage)}
                  {/* The last page's number, when it has one (Kids books: not every page does). */}
                  {shown.length > 1 && shown[shown.length - 1].page !== null && (
                    <span className="muted"> / {shown[shown.length - 1].page}</span>
                  )}
                  {shown.length > 1 && !numbered && <span className="muted"> / {shown.length}</span>}
                </span>
              )}
              {tracks.length > 0 && (
                <span>
                  <Icon name="headphones" size={13} /> {tracks.length}
                </span>
              )}
              {answers > 0 && (
                <span>
                  <Icon name="check" size={13} /> {answers}
                </span>
              )}
              {book && <span className="reader-meta-book">{`${levelName(book.level)} · ${PART_NAME[book.part]}`}</span>}
            </span>
          </div>
          <div className="reader-actions">
            {/* Workbooks: the unit's answers are the Answer key pages at the back of the book. */}
            {keyRange && (
              <button
                type="button"
                className="head-pill icon-narrow"
                onClick={() => setKeyPages(true)}
                aria-label="Answers"
                title="This unit's answers: the Answer key pages"
              >
                <Icon name="check" size={16} />
                <span>Answers</span>
              </button>
            )}
            {/* The way to the unit page (the book page's cards open the reader). */}
            {(unit !== null || sections) && (
              <Link
                className="head-btn"
                to={sections ? `/books/${bookId}` : `/books/${bookId}/units/${unit}`}
                aria-label={sections ? "All units" : "Unit list"}
                title={sections ? "All the units of this book" : "The unit's exercises and audio as a list"}
              >
                <Icon name="layers" size={18} />
              </Link>
            )}
            {/* Under 900 px the page fills the screen at every size: no zoom there. */}
            <div className="zoom reader-hide-narrow" role="group" aria-label="Page size">
              <button type="button" className="head-btn" onClick={() => changeZoom(-1)} disabled={zoom === 0} aria-label="Smaller pages" title="Smaller pages">
                <Icon name="minus" size={18} />
              </button>
              <button type="button" className="head-btn" onClick={() => changeZoom(1)} disabled={zoom === WIDTHS.length - 1} aria-label="Bigger pages" title="Bigger pages">
                <Icon name="plus" size={18} />
              </button>
            </div>
            <FullscreenToggle />
            <button
              type="button"
              className="head-btn"
              aria-label="Log out"
              title="Log out"
              onClick={() => void signOut()}
            >
              <Icon name="logout" size={18} />
            </button>
          </div>
        </div>
        {(videos.length > 0 || tracks.length > 0) && (
          <ChipRow label={section ? `${sectionHeading(section)}: audio` : `Unit ${unit} video and audio`}>
            {videos.map((v) => (
              <button
                key={`video-${v.id}`}
                type="button"
                className="chip-video"
                onClick={() => setVideo({ unit: v.unit, id: v.id })}
                title={v.title ? `Video: ${v.title}` : "Video"}
              >
                <Icon name="film" size={14} />
                {v.kind === "opener" ? "Opener" : v.title || "Video"}
              </button>
            ))}
            {videos.length > 0 && tracks.length > 0 && <span className="chips-divider" aria-hidden="true" />}
            {tracks.map((t) => {
              const active = t.id === trackId;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={active ? "chip-play is-active" : "chip-play"}
                  onClick={() => playChip(t.id)}
                  title={t.title || undefined}
                  aria-label={`Play track ${t.id}`}
                >
                  {active ? <Icon name="bars" size={12} /> : listened.has(t.id) && <span className="chip-heard"><Icon name="check" size={13} /></span>}
                  {t.id}
                </button>
              );
            })}
          </ChipRow>
        )}
        </div>
      </header>
      {/* While the header is away: a small tab to bring it back */}
      {headHidden && currentPage && (
        <button type="button" className="reader-tab" onClick={showHead} aria-label="Show the header">
          {partName ? `${partName} · ` : unit ? `Unit ${unit} · ` : ""}
          {pageLabel(currentPage)}
          <Icon name="chevronDown" size={14} />
        </button>
      )}

      {pagesQ.isPending || (pagesQ.isSuccess && !rangesReady) ? (
        <p className="muted reader-msg">Loading the book…</p>
      ) : notFound || (pagesQ.data && pages.length === 0) ? (
        <p className="error-box reader-msg">Pages are not added for this book yet.</p>
      ) : pagesQ.error ? (
        <div className="error-box reader-msg" role="alert">
          <p>Could not load the pages: {pagesQ.error.message}</p>
          <button type="button" className="btn" onClick={() => pagesQ.refetch()}>
            Try again
          </button>
        </div>
      ) : (
        <main className="reader-column" style={{ maxWidth: width + 2 * SIDE }}>
          {cardVideos.length > 0 && <UnitVideos videos={cardVideos} onPlay={(v) => setVideo({ unit: v.unit, id: v.id })} />}
          {shown.map((p, i) => (
            <PageView
              key={p.index}
              page={p}
              label={pageLabel(p)}
              i={i}
              near={Math.abs(i - current) <= NEAR}
              spots={spots.get(p.index) ?? null}
              videoSpots={hotspots?.videos?.[String(p.index)] ?? null}
              onVideo={openVideoSpot}
              sections={p.page !== null ? (index.byPage.get(p.page)?.sections ?? null) : null}
              exercises={exercises}
              placed={placed}
              bookId={bookId}
              activeTrack={trackId}
              listened={listened}
              onTrack={setTrackId}
              onAnswer={setSheet}
            />
          ))}
          {(around.prev || around.next) && (
            <nav className="unit-nav-cards">
              {around.prev ? <UnitNavCard bookId={bookId} unit={around.prev} section={sections?.[around.prev - 1]} dir="prev" /> : <span />}
              {around.next ? <UnitNavCard bookId={bookId} unit={around.next} section={sections?.[around.next - 1]} dir="next" /> : <span />}
            </nav>
          )}
        </main>
      )}

      {trackId && (
        <PlayerBar
          key={trackId}
          bookId={bookId}
          trackId={trackId}
          unit={playUnit}
          subtitle={book ? `${levelName(book.level)} · ${partName ?? (playUnit ? `Unit ${playUnit}` : "Audio")}` : undefined}
          width={Math.max(width + 2 * SIDE, 680)}
          onClose={() => setTrackId(null)}
        />
      )}
      {sheet && <AnswerSheet key={sheet.id} exerciseId={sheet.id} title={sheet.title} onClose={() => setSheet(null)} />}
      {keyPages && unit !== null && keyRange && (
        <AnswerKeySheet bookId={bookId} unit={unit} pages={keyRange} onClose={() => setKeyPages(false)} />
      )}
      {video && <ReaderVideoSheet bookId={bookId} open={video} onClose={() => setVideo(null)} />}
    </div>
  );
}

/** A video to open: by id (chips, cards) or by kind (a printed icon knows its unit and kind). */
type VideoOpen = { unit: number; id?: number; kind?: VideoSummary["kind"] };

/** The video panel for any unit's video (a printed icon may name a unit other than the open one). */
function ReaderVideoSheet({ bookId, open, onClose }: { bookId: string; open: VideoOpen; onClose: () => void }) {
  const videos = useUnit(bookId, open.unit).data?.videos;
  if (!videos?.length) return null;
  const start = videos.find((v) => (open.id !== undefined ? v.id === open.id : v.kind === open.kind)) ?? videos[0];
  return <VideoSheet videos={videos} startId={start.id} unit={open.unit} onClose={onClose} />;
}

/** The unit's videos above its first page, where the printed icons were not found. */
function UnitVideos({ videos, onPlay }: { videos: VideoSummary[]; onPlay: (v: VideoSummary) => void }) {
  return (
    <div className="unit-videos" role="group" aria-label="Videos of this unit">
      {videos.map((v) => (
        <button key={v.id} type="button" className="video-card" onClick={() => onPlay(v)}>
          <span className="video-card-play" aria-hidden="true">
            <Icon name="play" size={20} />
          </span>
          <span className="video-card-text">
            <span className="video-card-kind">
              {v.kind === "opener" ? "Opener" : "Video"}
              {v.duration_sec !== null && ` · ${duration(v.duration_sec)}`}
            </span>
            <strong>{v.title || "Video"}</strong>
          </span>
        </button>
      ))}
    </div>
  );
}

/** The previous or next unit (a Kids book: its previous or next part) below the pages. */
function UnitNavCard({ bookId, unit, section, dir }: { bookId: string; unit: number; section?: KidsSection; dir: "prev" | "next" }) {
  const info = useUnits(bookId).data?.find((u) => u.number === unit);
  const to = section ? `/books/${bookId}/read?section=${section.key}` : `/books/${bookId}/read?unit=${unit}`;
  return (
    <Link className={`unit-nav-card is-${dir}`} to={to}>
      <span className="unit-nav-kicker">
        {dir === "prev" && <Icon name="arrowLeft" size={16} />}
        {dir === "prev" ? "Previous" : "Next"}
        {dir === "next" && <Icon name="arrowRight" size={16} />}
      </span>
      <strong>
        {section ? (
          sectionHeading(section)
        ) : (
          <>
            Unit {unit}
            {info?.title ? ` · ${info.title}` : ""}
          </>
        )}
      </strong>
    </Link>
  );
}

type PageViewProps = {
  page: BookPage;
  label: string;
  i: number;
  near: boolean;
  spots: Hotspot[] | null;
  sections: Section[] | null;
  exercises: Map<number, KeyedExercise>;
  placed: ReadonlySet<number>;
  bookId: string;
  activeTrack: string | null;
  listened: ReadonlySet<string>;
  onTrack: (id: string) => void;
  onAnswer: (s: Sheet) => void;
  videoSpots: VideoSpot[] | null;
  onVideo: (unit: number, kind: VideoSummary["kind"]) => void;
};

/** A ✓ on the page: an exercise's answers, at the centre of its printed number (x, y in %). */
type Dot = { x: number; y: number; sheet: Sheet };

/**
 * One page, like headway-4th: the printed track labels are outlined buttons (red; green once
 * heard; filled while playing), the printed video icons dark ones, and a small see-through ✓
 * sits just left of each exercise number with answers. Exercises with no place on the page and
 * videos the book does not print get a chip above the page.
 */
const PageView = memo(function PageView({ page, label, i, near, spots, sections, exercises, placed, bookId, activeTrack, listened, onTrack, onAnswer, videoSpots, onVideo }: PageViewProps) {
  // ✓ (answers or a Teacher's Book note) at the printed exercise number where the API found it;
  // for exercises it placed nowhere, just left of their track label, else above the section's page.
  const dots: Dot[] = [];
  for (const pos of page.exercises ?? []) {
    const known = exercises.get(pos.id);
    if (known && hasKey(known.exercise)) dots.push({ x: pos.x, y: pos.y, sheet: known.sheet });
  }
  const loose: Sheet[] = [];
  for (const s of sections ?? []) {
    for (const e of s.exercises) {
      if (!hasKey(e) || placed.has(e.id)) continue;
      const sheet = { id: e.id, title: `${s.title} · Exercise ${e.number}` };
      const mark = spots?.find(([t]) => e.track_ids.includes(t));
      if (mark) dots.push({ x: mark[1], y: mark[2] + mark[4] / 2, sheet });
      else if (e.page === page.page) loose.push(sheet);
    }
  }
  // A spot without a size is a video the book does not print (Advanced's unit openers): its
  // button goes above the page, like the ✓ of an exercise without a place.
  const printed = videoSpots?.filter((s) => s[4] > 0) ?? [];
  const unprinted = videoSpots?.filter((s) => s[4] === 0) ?? [];

  return (
    <section id={`pg-${page.index}`} data-i={i} className="book-page">
      {(loose.length > 0 || unprinted.length > 0) && (
        <div className="page-tools">
          {unprinted.map(([kind, unit]) => (
            <button key={`${kind}-${unit}`} type="button" className="chip-video" onClick={() => onVideo(unit, kind)}>
              <Icon name="play" size={14} />
              {kind === "opener" ? "Watch the video introduction" : "Watch the video"}
            </button>
          ))}
          {loose.map((a) => (
            <button key={a.id} type="button" className="chip-check" onClick={() => onAnswer(a)} aria-label={`Answers: ${a.title}`}>
              <Icon name="check" size={14} />
              <span className="chip-check-text">{a.title}</span>
            </button>
          ))}
        </div>
      )}
      <div className="page-frame" style={{ aspectRatio: `${page.width} / ${page.height}` }}>
        {near && <PageImage page={page} bookId={bookId} />}
        {near &&
          spots?.map(([t, x, y, w, h], k) => {
            const state = t === activeTrack ? " is-active" : listened.has(t) ? " is-heard" : "";
            return (
              <button
                key={`${t}@${k}`}
                type="button"
                data-track={t}
                className={`hotspot${state}`}
                style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}
                onClick={() => onTrack(t)}
                aria-label={`Play track ${t}`}
                title={`Track ${t}`}
              />
            );
          })}
        {near &&
          printed.map(([kind, unit, x, y, w, h]) => (
            <button
              key={`${kind}-${unit}`}
              type="button"
              className="video-spot"
              style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}
              onClick={() => onVideo(unit, kind)}
              aria-label={kind === "opener" ? `Play the Unit ${unit} opener video` : `Play the Unit ${unit} video`}
              title={kind === "opener" ? "Video introduction" : "Video"}
            />
          ))}
        {near &&
          dots.map(({ x, y, sheet }) => (
            <button
              key={`key-${sheet.id}`}
              type="button"
              className="answer-dot"
              style={{ left: `max(2px, calc(${x}% - 12px))`, top: `${y}%` }}
              onClick={() => onAnswer(sheet)}
              aria-label={`Answers: ${sheet.title}`}
              title={sheet.title}
            >
              <Icon name="check" size={11} />
            </button>
          ))}
        <span className="page-badge">{label.replace("p. ", "")}</span>
      </div>
    </section>
  );
});

function FullscreenToggle() {
  const [on, setOn] = useState(() => document.fullscreenElement !== null);
  useEffect(() => {
    const sync = () => setOn(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  if (!document.fullscreenEnabled) return null;
  return (
    <button
      type="button"
      className="head-btn"
      aria-label={on ? "Exit full screen" : "Full screen"}
      title={on ? "Exit full screen" : "Full screen"}
      onClick={() => (on ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}
    >
      <Icon name={on ? "minimize" : "maximize"} size={18} />
    </button>
  );
}

/**
 * The header's video and track chips on one line, without a scrollbar: swipe it, or turn the
 * mouse wheel over it, to see the rest (a fade at the right end shows there is more).
 */
function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return; // a sideways swipe scrolls by itself
      const max = el.scrollWidth - el.clientWidth;
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY; // lines (Firefox) → px
      // At either end the wheel scrolls the page as usual.
      if (max <= 0 || (dy > 0 && el.scrollLeft >= max - 1) || (dy < 0 && el.scrollLeft <= 0)) return;
      e.preventDefault();
      el.scrollLeft += dy;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);
  return (
    <div className="reader-chips">
      <div ref={ref} className="reader-chips-scroll" role="group" aria-label={label}>
        {children}
      </div>
    </div>
  );
}
