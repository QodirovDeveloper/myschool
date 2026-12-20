import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { ApiError } from "../api/client";
import { pagesQuery, queryClient, useBooks, useUnit } from "../api/queries";
import type { BookPage, Section } from "../api/types";
import { Exercises } from "../unit/Exercises";
import { AudioBar } from "../unit/Listening";
import { Icon } from "../ui/Icon";

const pageLabel = (p: BookPage) => (p.page !== null ? `Page ${p.page}` : p.index === 1 ? "Cover" : "Unnumbered page");

/**
 * Exercise `page` is where its section starts, and a section can run onto the next page:
 * a section is shown from its start page up to the start page of the next section.
 */
function sectionsOnPage(sections: Section[], page: number): Section[] {
  const starts = sections.map((s) => s.exercises.find((e) => e.page !== null)?.page ?? null);
  return sections.filter((_, i) => {
    const start = starts[i];
    if (start === null) return false;
    const nextStart = starts.slice(i + 1).find((p) => p !== null) ?? start + 1;
    return start <= page && page <= Math.max(start, nextStart);
  });
}

/**
 * Book pages as images. URL: /books/:bookId/read?page=30 (printed page) or ?index=33 (PDF order),
 * plus ?unit=3 to list that unit's exercises for the open page. Only the open page and its two
 * neighbours are loaded.
 */
export function BookReaderPage() {
  const { bookId = "" } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const unit = Number(params.get("unit")) || null;
  const book = useBooks().data?.find((b) => b.id === bookId);
  const { data, error, isPending, refetch } = useQuery(pagesQuery(bookId));
  const [fit, setFit] = useState<"page" | "width">("page");
  const [trackId, setTrackId] = useState<string | null>(null);
  const [jump, setJump] = useState("");
  const [jumpError, setJumpError] = useState<string | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const pages = data?.pages ?? [];
  const wantIndex = Number(params.get("index"));
  const wantPage = Number(params.get("page"));
  let i = wantIndex ? pages.findIndex((p) => p.index === wantIndex) : -1;
  if (i < 0 && wantPage) {
    i = pages.findIndex((p) => p.page === wantPage);
    if (i < 0) i = pages.findIndex((p) => p.page !== null && p.page > wantPage);
  }
  if (i < 0 && pages.length > 0) i = 0;
  const current = pages[i];
  const prev = i > 0 ? pages[i - 1] : undefined;
  const next = i >= 0 && i < pages.length - 1 ? pages[i + 1] : undefined;

  function go(target: BookPage | undefined) {
    if (!target) return;
    const q = new URLSearchParams();
    if (unit) q.set("unit", String(unit));
    q.set("index", String(target.index));
    // Replace: Back returns to the unit, not through every page turned.
    navigate(`/books/${bookId}/read?${q}`, { replace: true });
  }

  // Keyboard and e-board remotes: arrows and Page Up / Page Down.
  const goRef = useRef(go);
  goRef.current = go;
  const neighbours = useRef({ prev, next });
  neighbours.current = { prev, next };
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        goRef.current(neighbours.current.next);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        goRef.current(neighbours.current.prev);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Warm the cache for the two neighbours only (signed URLs stay the same for an hour).
  useEffect(() => {
    for (const p of [prev, next]) {
      if (!p) continue;
      const img = new Image();
      img.decoding = "async";
      img.src = p.image_url;
    }
  }, [prev?.image_url, next?.image_url]);

  function handleJump(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const n = Number(jump);
    const target = pages.find((p) => p.page === n);
    if (!target) {
      setJumpError(`There is no page ${jump || "?"} in this book.`);
      return;
    }
    setJumpError(null);
    setJump("");
    go(target);
  }

  // Horizontal swipe on the page turns it (touch e-boards).
  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    swipe.current = { x: e.clientX, y: e.clientY };
  }
  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (Math.abs(dx) > 80 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? next : prev);
  }

  const backPath = unit ? `/books/${bookId}/units/${unit}` : `/books/${bookId}`;
  const notFound = error instanceof ApiError && error.status === 404;

  return (
    <div className="reader">
      <div className="reader-bar">
        <Link className="btn btn-back" to={backPath}>
          <Icon name="arrowLeft" size={20} />
          {unit ? `Unit ${unit}` : "All units"}
        </Link>
        <div className="reader-title">
          <p className="eyebrow">
            <span className="dot" />
            {book?.title ?? bookId}
          </p>
          {current && (
            <p>
              <strong>{pageLabel(current)}</strong>
              <span className="muted">
                {" "}
                · {i + 1} / {pages.length}
              </span>
            </p>
          )}
        </div>
        {current && (
          <>
            <button type="button" className="btn btn-icon" onClick={() => go(prev)} disabled={!prev} aria-label="Previous page">
              <Icon name="arrowLeft" />
            </button>
            <button type="button" className="btn btn-icon" onClick={() => go(next)} disabled={!next} aria-label="Next page">
              <Icon name="arrowRight" />
            </button>
            <form className="reader-jump" onSubmit={handleJump}>
              <label>
                <span className="sr-only">Go to page</span>
                <input
                  value={jump}
                  onChange={(e) => setJump(e.target.value.replace(/\D/g, ""))}
                  inputMode="numeric"
                  placeholder="Page"
                  aria-label="Page number"
                />
              </label>
              <button type="submit" className="btn">
                Go
              </button>
            </form>
            <button type="button" className="btn" onClick={() => setFit(fit === "page" ? "width" : "page")}>
              <Icon name={fit === "page" ? "maximize" : "minimize"} size={20} />
              {fit === "page" ? "Fit width" : "Fit page"}
            </button>
          </>
        )}
      </div>
      {jumpError && (
        <p className="error reader-jump-error" role="alert">
          {jumpError}
        </p>
      )}

      {isPending ? (
        <p className="muted">Loading pages…</p>
      ) : notFound || (data && pages.length === 0) ? (
        <p className="error-box">Pages are not added for this book yet.</p>
      ) : error ? (
        <div className="error-box" role="alert">
          <p>Could not load the pages: {error.message}</p>
          <button type="button" className="btn" onClick={() => refetch()}>
            Try again
          </button>
        </div>
      ) : current ? (
        <div className={unit ? "reader-body with-panel" : "reader-body"}>
          <div className={`reader-stage fit-${fit}`} onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
            <button type="button" className="reader-arrow prev" onClick={() => go(prev)} disabled={!prev} aria-label="Previous page">
              <Icon name="arrowLeft" size={28} />
            </button>
            <PageImage key={current.index} page={current} bookId={bookId} />
            <button type="button" className="reader-arrow next" onClick={() => go(next)} disabled={!next} aria-label="Next page">
              <Icon name="arrowRight" size={28} />
            </button>
          </div>
          {unit && (
            <aside className="reader-panel">
              <PagePanel bookId={bookId} unit={unit} page={current.page} onPlayTrack={setTrackId} />
            </aside>
          )}
        </div>
      ) : null}

      {trackId && <AudioBar key={trackId} bookId={bookId} trackId={trackId} onClose={() => setTrackId(null)} />}
    </div>
  );
}

/** One page image. Space is reserved from width/height, so nothing jumps while it loads. */
function PageImage({ page, bookId }: { page: BookPage; bookId: string }) {
  const retried = useRef(false);
  const [failed, setFailed] = useState(false);

  // An expired signed link answers 403: fetch the page list again (new links) once.
  function renew() {
    void queryClient.invalidateQueries({ queryKey: pagesQuery(bookId).queryKey });
  }

  return (
    <>
      <img
        key={page.image_url}
        className="reader-img"
        src={page.image_url}
        width={page.width}
        height={page.height}
        alt={pageLabel(page)}
        decoding="async"
        fetchPriority="high"
        draggable={false}
        onLoad={() => {
          retried.current = false;
        }}
        onError={() => {
          if (!retried.current) {
            retried.current = true;
            renew();
          } else {
            setFailed(true);
          }
        }}
      />
      {failed && (
        <div className="error-box reader-img-error" role="alert">
          <p>Could not load this page. Check the internet connection.</p>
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

/** Exercises of the context unit that are on the open page, with Play and Show answer. */
function PagePanel({ bookId, unit, page, onPlayTrack }: { bookId: string; unit: number; page: number | null; onPlayTrack: (id: string) => void }) {
  const { data, error, isPending } = useUnit(bookId, unit);
  return (
    <>
      <div className="level-head">
        <h2>On this page</h2>
        <Link className="btn" to={`/books/${bookId}/units/${unit}`}>
          Unit {unit}
        </Link>
      </div>
      {isPending ? (
        <p className="muted">Loading exercises…</p>
      ) : error ? (
        <p className="error">Could not load Unit {unit}: {error.message}</p>
      ) : (
        <Exercises
          sections={page === null ? [] : sectionsOnPage(data.sections, page)}
          onPlayTrack={onPlayTrack}
          emptyText={`No exercises from Unit ${unit} on this page.`}
        />
      )}
    </>
  );
}
