import { memo, type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router";
import { ApiError, logout } from "../api/client";
import { pagesQuery, queryClient, unitQuery, useBooks, useUnit, useUnits } from "../api/queries";
import type { BookPage, Section, UnitDetail, VideoSummary } from "../api/types";
import { duration, levelName, PART_NAME } from "../format";
import { type Hotspot, type VideoSpot, unitOpeners, unitStartsFromHotspots, useHotspots } from "../lib/hotspots";
import { useListened } from "../lib/listened";
import { buildPageIndex } from "../lib/pageIndex";
import { AnswerSheet } from "../unit/AnswerSheet";
import { PlayerBar } from "../unit/PlayerBar";
import { VideoSheet } from "../unit/VideoSheet";
import { Icon } from "../ui/Icon";

// Page width steps (CSS px); the teacher picks one with − / +, remembered on this PC.
const WIDTHS = [560, 660, 760, 880, 1020, 1200];
const ZOOM_KEY = "reader-zoom";
// Pages with a loaded image around the one on screen (the rest are empty frames).
const NEAR = 2;
// Room on each side of the page for the margin buttons (keep in step with .reader-column).
const RAIL = 132;

type Sheet = { id: number; title: string };

const pageLabel = (p: BookPage) => (p.page !== null ? `p. ${p.page}` : p.index === 1 ? "Cover" : "—");
const unitOfTrack = (t: string) => Number(t.split(".")[0]) || null;

/**
 * The book, one unit at a time, as a column of pages scrolled up and down (like headway-4th).
 * Audio buttons sit on the track labels of the page (positions from tools/hotspots) and ✓ next
 * to them opens the answer key. URL: /books/:bookId/read?unit=3 (&page=30 printed or &index=33).
 * Books whose units can't be placed on pages show all their pages.
 */
export function BookReaderPage() {
  const { bookId = "" } = useParams();
  const [params] = useSearchParams();
  const book = useBooks().data?.find((b) => b.id === bookId);
  const pagesQ = useQuery(pagesQuery(bookId));
  const unitsQ = useUnits(bookId);
  const hotspotsQ = useHotspots(bookId);
  const hotspots = hotspotsQ.data ?? null;
  const listened = useListened(bookId);

  // Books with exercises (SB Beginner–Intermediate): all units, to know each page's exercises.
  const withExercises = book?.answers_available ?? false;
  const unitResults = useQueries({
    queries: (unitsQ.data ?? []).map((u) => ({ ...unitQuery(bookId, u.number), enabled: withExercises })),
  });
  const loaded = unitResults.map((r) => r.data).filter((d): d is UnitDetail => Boolean(d));
  const loadedKey = loaded.map((u) => u.number).join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const index = useMemo(() => buildPageIndex(loaded), [bookId, loadedKey]);

  const pages = pagesQ.data?.pages ?? [];

  // Unit → first PDF page index: the unit opener pages where the tool found them (exact), else
  // the first exercise page, else the first audio label.
  const starts = useMemo(() => {
    if (hotspotsQ.isPending) return new Map<number, number>();
    const openers = unitOpeners(hotspots);
    if (openers.size > 0) return openers;
    const byPrinted = new Map(pages.map((p) => [p.page, p.index]));
    const fromExercises = new Map<number, number>();
    for (const [unit, printed] of index.firstPage) {
      const i = byPrinted.get(printed);
      if (i) fromExercises.set(unit, i);
    }
    if (fromExercises.size > 0) return fromExercises;
    return hotspots ? unitStartsFromHotspots(hotspots) : new Map<number, number>();
  }, [pages, index, hotspots, hotspotsQ.isPending]);

  // Which unit: ?unit=, else the one holding the requested page.
  const wantIndex = Number(params.get("index")) || null;
  const wantPage = Number(params.get("page")) || null;
  const requestedIndex = wantIndex ?? (wantPage ? pages.find((p) => p.page === wantPage)?.index : undefined) ?? null;
  const unitStarts = [...starts.entries()].sort((a, b) => a[1] - b[1]);
  const unitAt = (i: number) => {
    let found: number | null = null;
    for (const [u, s] of unitStarts) if (s <= i) found = u;
    return found;
  };
  const unit = Number(params.get("unit")) || (requestedIndex ? unitAt(requestedIndex) : null);

  // The unit's pages: from its start to the page before the next unit (the last unit gets a
  // typical unit's length, and at least its video icons).
  const range = useMemo<[number, number] | null>(() => {
    if (!unit || !starts.has(unit) || pages.length === 0) return null;
    const from = starts.get(unit)!;
    const later = unitStarts.filter(([, s]) => s > from).map(([, s]) => s);
    if (later.length) return [from, later[0] - 1];
    const lengths = unitStarts.slice(1).map(([, s], i) => s - unitStarts[i][1]);
    const typical = lengths.length ? lengths.sort((a, b) => a - b)[Math.floor(lengths.length / 2)] : 10;
    const videoPages = Object.entries(hotspots?.videos ?? {})
      .filter(([, list]) => list.some((s) => s[1] === unit))
      .map(([index]) => Number(index));
    return [from, Math.min(pages[pages.length - 1].index, Math.max(from + typical - 1, ...videoPages))];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unit, starts, pages, hotspots]);
  const shown = range ? pages.filter((p) => p.index >= range[0] && p.index <= range[1]) : pages;

  const unitInfo = unitsQ.data?.find((u) => u.number === unit);
  const unitDetail = useUnit(bookId, unit ?? 0).data;
  const [current, setCurrent] = useState(0);
  const [zoom, setZoom] = useState(() => {
    const z = Number(localStorage.getItem(ZOOM_KEY));
    return Number.isInteger(z) && z >= 0 && z < WIDTHS.length ? z : 2;
  });
  const [trackId, setTrackId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [video, setVideo] = useState<VideoOpen | null>(null);
  const [headHidden, setHeadHidden] = useState(false);
  const scrolledFor = useRef<string | null>(null);

  // Open at the requested page (or the top of the unit) once the frames exist.
  useLayoutEffect(() => {
    const key = `${bookId}/${unit}/${shown.length}`;
    if (shown.length === 0 || scrolledFor.current === key) return;
    scrolledFor.current = key;
    const i = requestedIndex ? Math.max(0, shown.findIndex((p) => p.index === requestedIndex)) : 0;
    setCurrent(i);
    if (i > 0) document.getElementById(`pg-${shown[i].index}`)?.scrollIntoView({ block: "start" });
    else window.scrollTo({ top: 0 });
  }, [bookId, unit, shown, requestedIndex]);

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
  }, [shown]);

  // The header steps aside while scrolling down and comes back on the way up.
  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        if (Math.abs(y - last) < 8) return;
        setHeadHidden(y > last && y > 140);
        last = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const currentPage = shown[current];

  function changeZoom(step: number) {
    const z = Math.min(WIDTHS.length - 1, Math.max(0, zoom + step));
    setZoom(z);
    localStorage.setItem(ZOOM_KEY, String(z));
  }

  function scrollToIndex(i: number) {
    const p = shown[i];
    if (p) document.getElementById(`pg-${p.index}`)?.scrollIntoView({ block: "start" });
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
    document.querySelector(`[data-track="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "center" });
  }

  const tracks = unitDetail?.tracks ?? [];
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
  const answers = unitDetail ? unitDetail.sections.flatMap((s) => s.exercises).filter((e) => e.has_answers).length : 0;
  const prevUnit = unit && starts.has(unit - 1) ? unit - 1 : null;
  const nextUnit = unit && starts.has(unit + 1) ? unit + 1 : null;
  const notFound = pagesQ.error instanceof ApiError && pagesQ.error.status === 404;
  const width = WIDTHS[zoom];

  return (
    <div className="reader">
      {/* Two rows on every screen: the buttons, then the unit's videos and tracks in one line. */}
      <header className={headHidden ? "reader-head is-hidden" : "reader-head"} onPointerEnter={() => setHeadHidden(false)}>
        <div className="reader-head-row">
          <Link className="btn btn-icon" to={`/books/${bookId}`} aria-label="Back to the book">
            <Icon name="arrowLeft" size={20} />
          </Link>
          <span className="unit-badge">{unit ?? <Icon name="book" size={18} />}</span>
          <div className="reader-head-text">
            <strong>
              {unit ? (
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
                  {shown.length > 1 && <span className="muted"> / {pageLabel(shown[shown.length - 1]).replace("p. ", "")}</span>}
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
            {/* The way to the unit page (the book page's cards open the reader): icon-only on
                narrow screens. */}
            {unit !== null && (
              <Link
                className="btn reader-unit-list"
                to={`/books/${bookId}/units/${unit}`}
                aria-label="Unit list"
                title="The unit's exercises and audio as a list"
              >
                <Icon name="layers" size={18} />
                <span>Unit list</span>
              </Link>
            )}
            {/* Under 900 px the page fills the screen at every size: no zoom there. */}
            <div className="zoom reader-hide-narrow" role="group" aria-label="Page size">
              <button type="button" className="btn btn-icon" onClick={() => changeZoom(-1)} disabled={zoom === 0} aria-label="Smaller pages">
                <Icon name="minus" size={20} />
              </button>
              <button type="button" className="btn btn-icon" onClick={() => changeZoom(1)} disabled={zoom === WIDTHS.length - 1} aria-label="Bigger pages">
                <Icon name="plus" size={20} />
              </button>
            </div>
            <FullscreenToggle />
            <button
              type="button"
              className="btn btn-icon"
              aria-label="Log out"
              title="Log out"
              onClick={async () => {
                await logout();
                queryClient.clear();
              }}
            >
              <Icon name="logout" size={20} />
            </button>
          </div>
        </div>
        {(videos.length > 0 || tracks.length > 0) && (
          <ChipRow label={`Unit ${unit} video and audio`}>
            {videos.map((v) => (
              <button
                key={`video-${v.id}`}
                type="button"
                className="chip-video"
                onClick={() => setVideo({ unit: v.unit, id: v.id })}
                title={v.title ? `Video: ${v.title}` : "Video"}
              >
                <Icon name="film" size={15} />
                {v.kind === "opener" ? "Opener" : v.title || "Video"}
              </button>
            ))}
            {videos.length > 0 && tracks.length > 0 && <span className="chips-divider" aria-hidden="true" />}
            {tracks.map((t) => (
              <button
                key={t.id}
                type="button"
                className={t.id === trackId ? "chip-play is-active" : "chip-play"}
                onClick={() => playChip(t.id)}
                title={t.title || undefined}
              >
                {listened.has(t.id) && t.id !== trackId ? <Icon name="check" size={13} /> : <Icon name="play" size={13} />}
                {t.id}
              </button>
            ))}
          </ChipRow>
        )}
      </header>
      {headHidden && currentPage && (
        <button type="button" className="reader-tab" onClick={() => setHeadHidden(false)}>
          {unit ? `Unit ${unit} · ` : ""}
          {pageLabel(currentPage)}
          <Icon name="arrowRight" size={14} />
        </button>
      )}

      {pagesQ.isPending ? (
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
        <main className="reader-column" style={{ maxWidth: width + 2 * RAIL }}>
          {cardVideos.length > 0 && <UnitVideos videos={cardVideos} onPlay={(v) => setVideo({ unit: v.unit, id: v.id })} />}
          {shown.map((p, i) => (
            <PageView
              key={p.index}
              page={p}
              i={i}
              near={Math.abs(i - current) <= NEAR}
              spots={hotspots?.pages[String(p.index)] ?? null}
              videoSpots={hotspots?.videos?.[String(p.index)] ?? null}
              onVideo={openVideoSpot}
              sections={p.page !== null ? (index.byPage.get(p.page)?.sections ?? null) : null}
              bookId={bookId}
              activeTrack={trackId}
              listened={listened}
              onTrack={setTrackId}
              onAnswer={setSheet}
            />
          ))}
          {(prevUnit || nextUnit) && (
            <nav className="unit-nav-cards">
              {prevUnit ? <UnitNavCard bookId={bookId} unit={prevUnit} dir="prev" /> : <span />}
              {nextUnit ? <UnitNavCard bookId={bookId} unit={nextUnit} dir="next" /> : <span />}
            </nav>
          )}
        </main>
      )}

      {trackId && (
        <PlayerBar key={trackId} bookId={bookId} trackId={trackId} unit={unitOfTrack(trackId)} onClose={() => setTrackId(null)} />
      )}
      {sheet && <AnswerSheet key={sheet.id} exerciseId={sheet.id} title={sheet.title} onClose={() => setSheet(null)} />}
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

function UnitNavCard({ bookId, unit, dir }: { bookId: string; unit: number; dir: "prev" | "next" }) {
  const info = useUnits(bookId).data?.find((u) => u.number === unit);
  return (
    <Link className={`unit-nav-card is-${dir}`} to={`/books/${bookId}/read?unit=${unit}`}>
      <span className="unit-nav-kicker">
        {dir === "prev" && <Icon name="arrowLeft" size={16} />}
        {dir === "prev" ? "Previous" : "Next"}
        {dir === "next" && <Icon name="arrowRight" size={16} />}
      </span>
      <strong>
        Unit {unit}
        {info?.title ? ` · ${info.title}` : ""}
      </strong>
    </Link>
  );
}

type PageViewProps = {
  page: BookPage;
  i: number;
  near: boolean;
  spots: Hotspot[] | null;
  sections: Section[] | null;
  bookId: string;
  activeTrack: string | null;
  listened: ReadonlySet<string>;
  onTrack: (id: string) => void;
  onAnswer: (s: Sheet) => void;
  videoSpots: VideoSpot[] | null;
  onVideo: (unit: number, kind: VideoSummary["kind"]) => void;
};

/** Buttons in the page margin, on the row of the label or icon they belong to. */
type RailRow = { side: "left" | "right"; y: number; items: ReactNode[] };

/**
 * One page: the image (only near the screen) with nothing drawn over the print: the track labels
 * and video icons are tappable as printed, and their buttons (▶ track, ✓ answers, video) sit in
 * the margin beside the same row, so they never cover the text. Exercises with answers but no
 * label, and videos the book does not print, get a chip above the page.
 */
const PageView = memo(function PageView({ page, i, near, spots, sections, bookId, activeTrack, listened, onTrack, onAnswer, videoSpots, onVideo }: PageViewProps) {
  // Exercises with answers: beside their track label, else above the page.
  const answersOf = new Map<string, Sheet[]>();
  const loose: Sheet[] = [];
  for (const s of sections ?? []) {
    for (const e of s.exercises) {
      if (!e.has_answers) continue;
      const sheet = { id: e.id, title: `${s.title} · Exercise ${e.number}` };
      const track = spots?.find(([t]) => e.track_ids.includes(t))?.[0];
      if (track) answersOf.set(track, [...(answersOf.get(track) ?? []), sheet]);
      else if (e.page === page.page) loose.push(sheet);
    }
  }
  // A spot without a size is a video the book does not print (Advanced's unit openers): its
  // button goes above the page, like the ✓ of an exercise without a label.
  const printed = videoSpots?.filter((s) => s[4] > 0) ?? [];
  const unprinted = videoSpots?.filter((s) => s[4] === 0) ?? [];

  // The margin rails: beside the half of the page the label is on, one row per line of print.
  const rows: RailRow[] = [];
  const place = (x: number, y: number, item: ReactNode) => {
    const side = x < 50 ? "left" : "right";
    const row = rows.find((r) => r.side === side && Math.abs(r.y - y) < 1.2);
    if (row) row.items.push(item);
    else rows.push({ side, y, items: [item] });
  };
  const shown = new Set<number>(); // a label printed twice gets the ✓ once
  spots?.forEach(([t, x, y, w, h], k) => {
    const answers = (answersOf.get(t) ?? []).filter((a) => !shown.has(a.id));
    answers.forEach((a) => shown.add(a.id));
    const playing = t === activeTrack;
    place(
      x + w / 2,
      y + h / 2,
      <span key={`${t}@${k}`} className="rail-group">
        <button
          type="button"
          className={playing ? "rail-btn rail-track is-active" : "rail-btn rail-track"}
          onClick={() => onTrack(t)}
          aria-label={`Play track ${t}`}
        >
          <Icon name={listened.has(t) && !playing ? "check" : "play"} size={14} />
          {t}
        </button>
        {answers.map((a) => (
          <button key={a.id} type="button" className="rail-btn rail-check" onClick={() => onAnswer(a)} aria-label={`Answers: ${a.title}`} title={a.title}>
            <Icon name="check" size={16} />
          </button>
        ))}
      </span>,
    );
  });
  printed.forEach(([kind, unit, x, y, w, h]) =>
    place(
      x + w / 2,
      y + h / 2,
      <button
        key={`${kind}-${unit}`}
        type="button"
        className="rail-btn rail-video"
        onClick={() => onVideo(unit, kind)}
        aria-label={kind === "opener" ? `Play the Unit ${unit} opener video` : `Play the Unit ${unit} video`}
      >
        <Icon name="film" size={14} />
        {kind === "opener" ? "Intro" : "Video"}
      </button>,
    ),
  );

  return (
    <section id={`pg-${page.index}`} data-i={i} className="book-page">
      {(loose.length > 0 || unprinted.length > 0) && (
        <div className="page-tools">
          {unprinted.map(([kind, unit]) => (
            <button key={`${kind}-${unit}`} type="button" className="chip-video" onClick={() => onVideo(unit, kind)}>
              <Icon name="play" size={15} />
              {kind === "opener" ? "Watch the video introduction" : "Watch the video"}
            </button>
          ))}
          {loose.map((a) => (
            <button key={a.id} type="button" className="chip-check" onClick={() => onAnswer(a)} aria-label={`Answers: ${a.title}`}>
              <Icon name="check" size={15} />
              <span className="chip-check-text">{a.title}</span>
            </button>
          ))}
        </div>
      )}
      <div className="page-stage">
        <div className="page-frame" style={{ aspectRatio: `${page.width} / ${page.height}` }}>
          {near && <PageImage page={page} bookId={bookId} />}
          {/* The print itself is tappable: invisible areas over the labels and video icons
              (their buttons for keyboards and screen readers are in the rails). */}
          {near &&
            spots?.map(([t, x, y, w, h], k) => (
              <button
                key={`${t}@${k}`}
                type="button"
                data-track={t}
                className={t === activeTrack ? "hotspot is-active" : "hotspot"}
                style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}
                onClick={() => onTrack(t)}
                tabIndex={-1}
                aria-hidden="true"
              />
            ))}
          {near &&
            printed.map(([kind, unit, x, y, w, h]) => (
              <button
                key={`${kind}-${unit}`}
                type="button"
                className="video-spot"
                style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}
                onClick={() => onVideo(unit, kind)}
                tabIndex={-1}
                aria-hidden="true"
              />
            ))}
          <span className="page-badge">{pageLabel(page)}</span>
        </div>
        {near &&
          rows.map((r) => (
            <div key={`${r.side}${r.y}`} className={`rail rail-${r.side}`} style={{ top: `${r.y}%` }}>
              {r.items}
            </div>
          ))}
      </div>
    </section>
  );
});

function PageImage({ page, bookId }: { page: BookPage; bookId: string }) {
  const retried = useRef(false);
  const [failed, setFailed] = useState(false);
  const renew = () => void queryClient.invalidateQueries({ queryKey: pagesQuery(bookId).queryKey });
  return (
    <>
      <img
        key={page.image_url}
        src={page.image_url}
        width={page.width}
        height={page.height}
        alt={page.page !== null ? `Page ${page.page}` : "Book page"}
        decoding="async"
        draggable={false}
        onLoad={() => {
          retried.current = false;
        }}
        onError={() => {
          // An expired signed link answers 403: get the page list again (new links) once.
          if (!retried.current) {
            retried.current = true;
            renew();
          } else {
            setFailed(true);
          }
        }}
      />
      {failed && (
        <div className="page-error error-box" role="alert">
          <p>Could not load this page.</p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setFailed(false);
              renew();
            }}
          >
            Try again
          </button>
        </div>
      )}
    </>
  );
}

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
      className="btn btn-icon"
      aria-label={on ? "Exit full screen" : "Full screen"}
      title={on ? "Exit full screen" : "Full screen"}
      onClick={() => (on ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}
    >
      <Icon name={on ? "minimize" : "maximize"} size={20} />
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
