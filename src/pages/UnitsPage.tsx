import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import { ApiError } from "../api/client";
import { unitQuery, useBooks, useUnits } from "../api/queries";
import { LESSON_LEVELS, type UnitDetail, type UnitSummary } from "../api/types";
import { coverUrl } from "../covers";
import { CEFR, levelName, PART_NAME, unitTitle } from "../format";
import { unitStartsFromHotspots, useHotspots } from "../lib/hotspots";
import { readLastVisit } from "../lib/lastVisit";
import { useListened } from "../lib/listened";
import { buildPageIndex } from "../lib/pageIndex";
import { Cover } from "../ui/Cover";
import { Icon } from "../ui/Icon";

/** One book's home: cover, numbers, Student's Book / Workbook switch, and its units. */
export function UnitsPage() {
  const { bookId = "" } = useParams();
  const books = useBooks().data;
  const book = books?.find((b) => b.id === bookId);
  const sibling = book ? books?.find((b) => b.level === book.level && b.part !== book.part) : undefined;
  const { data: units, error, isPending, refetch } = useUnits(bookId);

  // Unit pages are known only where the book has exercises (SB Beginner–Intermediate).
  const withExercises = book?.answers_available ?? false;
  const results = useQueries({
    queries: (units ?? []).map((u) => ({ ...unitQuery(bookId, u.number), enabled: withExercises })),
  });
  const loaded = results.map((r) => r.data).filter((d): d is UnitDetail => Boolean(d));
  const key = loaded.map((u) => u.number).join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const index = useMemo(() => buildPageIndex(loaded), [bookId, key]);

  // Books without exercises: where each unit starts comes from the audio labels on the pages.
  const hotspots = useHotspots(bookId).data ?? null;
  const hotStarts = useMemo(() => (hotspots ? unitStartsFromHotspots(hotspots) : null), [hotspots]);
  const listened = useListened(bookId);

  const last = readLastVisit();
  const continueHere = last?.bookId === bookId && last.page !== null ? last : null;
  const tracks = units?.reduce((n, u) => n + u.tracks_count, 0) ?? 0;
  const videos = units?.reduce((n, u) => n + u.videos_count, 0) ?? 0;
  // A unit's first printed page: its opener page where the tool found the openers (exact),
  // else its first exercise page.
  const openers = hotspots?.units;
  const startPage = (unit: number) => (openers ? (openers[String(unit)]?.[1] ?? undefined) : index.firstPage.get(unit));
  const firstPage = startPage(1);
  const readPath = `/books/${bookId}/read${firstPage ? `?unit=1&page=${firstPage}` : ""}`;

  return (
    <>
      <nav className="page-nav">
        <Link className="btn" to="/">
          <Icon name="arrowLeft" size={20} />
          All levels
        </Link>
      </nav>

      <header className="book-hero">
        {book && (
          <span className="book-hero-cover">
            <Cover src={coverUrl(book.id)} level={book.level} part={book.part} />
          </span>
        )}
        <div className="book-hero-text">
          {book && (
            <p className="book-hero-kicker">
              <span className="cefr">{CEFR[book.level]}</span>
              Headway 5th edition · {PART_NAME[book.part]}
            </p>
          )}
          <h1 className="hero-title hero-title-book">{book ? levelName(book.level) : bookId}</h1>
          {book && (
            <div className="stats">
              <span className="stat">
                <Icon name="layers" size={18} /> <b>{book.units_count}</b> units
              </span>
              {tracks > 0 && (
                <span className="stat">
                  <Icon name="headphones" size={18} /> <b>{tracks}</b> tracks
                </span>
              )}
              {videos > 0 && (
                <span className="stat">
                  <Icon name="film" size={18} /> <b>{videos}</b> videos
                </span>
              )}
              <span className={book.answers_available ? "stat" : "stat stat-off"}>
                <Icon name="check" size={18} /> {book.answers_available ? "Answer keys" : "No answer keys yet"}
              </span>
            </div>
          )}
          {book && (
            <div className="row-actions">
              {sibling && (
                <div className="tabs" role="tablist" aria-label="Book">
                  {[book, sibling]
                    .sort((a, b) => (a.part === "sb" ? -1 : b.part === "sb" ? 1 : 0))
                    .map((b) => (
                      <Link
                        key={b.id}
                        role="tab"
                        aria-selected={b.id === book.id}
                        className={b.id === book.id ? "tab is-active" : "tab"}
                        to={`/books/${b.id}`}
                      >
                        {PART_NAME[b.part]}
                      </Link>
                    ))}
                </div>
              )}
              {book.pages_available && (
                <Link className="btn btn-primary" to={readPath}>
                  <Icon name="book" size={20} />
                  Read the book
                </Link>
              )}
              {LESSON_LEVELS.includes(book.level) && (
                <Link className="btn" to={`/lessons/${book.level}`}>
                  <Icon name="calendar" size={20} />
                  Lesson plans
                </Link>
              )}
            </div>
          )}
        </div>
      </header>

      {continueHere && book && (
        <Link
          className="continue-card"
          to={`/books/${bookId}/read?${continueHere.unit ? `unit=${continueHere.unit}&` : ""}page=${continueHere.page}`}
        >
          <span className="unit-tile">{continueHere.unit ?? <Icon name="book" />}</span>
          <span className="continue-text">
            <span className="kicker">Continue reading</span>
            <strong>{continueHere.unit ? `Unit ${continueHere.unit}` : book.title}</strong>
            <span className="muted">Page {continueHere.page}</span>
          </span>
          <span className="continue-arrow" aria-hidden="true">
            <Icon name="arrowRight" />
          </span>
        </Link>
      )}

      <h2 className="section-title">Units</h2>
      {isPending && <p className="muted">Loading units…</p>}
      {error &&
        (error instanceof ApiError && error.status === 404 ? (
          <p className="error-box">This book does not exist.</p>
        ) : (
          <div className="error-box" role="alert">
            <p>Could not load the units: {error.message}</p>
            <button type="button" className="btn" onClick={() => refetch()}>
              Try again
            </button>
          </div>
        ))}
      {units && (
        <div className="unit-cards">
          {units.map((u) => {
            const from = startPage(u.number);
            const next = startPage(u.number + 1);
            return (
              <UnitCard
                key={u.number}
                bookId={bookId}
                unit={u}
                pages={from ? [from, next ? next - 1 : null] : null}
                readable={(book?.pages_available ?? false) && Boolean(from || hotStarts?.has(u.number))}
                heard={[...listened].filter((t) => t.startsWith(`${u.number}.`)).length}
              />
            );
          })}
        </div>
      )}
    </>
  );
}

type UnitCardProps = {
  bookId: string;
  unit: UnitSummary;
  pages: [number, number | null] | null;
  readable: boolean;
  heard: number;
};

/** Tap the card to open the book at the unit; "Audio & exercises" opens the unit's list. */
function UnitCard({ bookId, unit, pages, readable, heard }: UnitCardProps) {
  const listPath = `/books/${bookId}/units/${unit.number}`;
  const main = readable ? `/books/${bookId}/read?unit=${unit.number}${pages ? `&page=${pages[0]}` : ""}` : listPath;
  const pct = unit.tracks_count ? Math.round((Math.min(heard, unit.tracks_count) / unit.tracks_count) * 100) : 0;
  return (
    <article className="unit-card">
      <Link className="unit-card-main" to={main}>
        <span className="unit-tile">{unit.number}</span>
        <span className="unit-card-text">
          <strong>{unitTitle(unit.number, unit.title)}</strong>
          <span className="unit-card-meta">
            {unit.tracks_count > 0 && (
              <span>
                <Icon name="headphones" size={16} /> {unit.tracks_count}
              </span>
            )}
            {unit.videos_count > 0 && (
              <span>
                <Icon name="film" size={16} /> {unit.videos_count}
              </span>
            )}
            {pages && <span>pp. {pages[1] ? `${pages[0]}–${pages[1]}` : `${pages[0]}+`}</span>}
          </span>
          {unit.tracks_count > 0 && (
            <span className="unit-progress">
              <span className="unit-progress-bar">
                <span style={{ width: `${pct}%` }} />
              </span>
              <span className="unit-progress-text">
                {Math.min(heard, unit.tracks_count)}/{unit.tracks_count} listened
              </span>
            </span>
          )}
        </span>
      </Link>
      {main !== listPath && (
        <Link className="unit-card-sub" to={listPath}>
          Audio & exercises
        </Link>
      )}
    </article>
  );
}
