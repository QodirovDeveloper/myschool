import { useMemo } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import { ApiError } from "../api/client";
import { unitQuery, unitsQuery, useBooks } from "../api/queries";
import type { PageRange, UnitDetail, UnitSummary } from "../api/types";
import { coverUrl } from "../covers";
import { levelName, PART_NAME, seriesName, unitTitle } from "../format";
import { unitStartsFromHotspots, useHotspots } from "../lib/hotspots";
import { KidsBookHome } from "../kids/KidsBookHome";
import { kidsSections } from "../kids/sections";
import { buildPageIndex } from "../lib/pageIndex";
import { Cover } from "../ui/Cover";
import { Icon } from "../ui/Icon";

/**
 * One book's home: cover, numbers and its units (Student's Book and Workbook are separate
 * books). Reading books have no units: only "Read the book". A Kids book's units are its audio
 * ("Class audio", tracks "1" … "117"): shown as Audio, without unit or answer numbers.
 */
export function UnitsPage() {
  const { bookId = "" } = useParams();
  const book = useBooks().data?.find((b) => b.id === bookId);
  // Kids books: their units come from the books themselves (the API has none for them yet).
  if (kidsSections(bookId)) return book ? <KidsBookHome book={book} /> : <p className="muted">Loading…</p>;
  return <BookHome bookId={bookId} />;
}

function BookHome({ bookId }: { bookId: string }) {
  const book = useBooks().data?.find((b) => b.id === bookId);
  const noUnits = book?.units_count === 0;
  const { data: units, error, isPending, refetch } = useQuery({ ...unitsQuery(bookId), enabled: !noUnits });

  // Each unit's printed pages come from the API. Without them, they are known only from the
  // exercises (SB Beginner–Intermediate) or the tools' openers and audio labels.
  const fromApi = units?.some((u) => u.pages) ?? false;
  const withExercises = (book?.answers_available ?? false) && units !== undefined && !fromApi;
  const results = useQueries({
    queries: (units ?? []).map((u) => ({ ...unitQuery(bookId, u.number), enabled: withExercises })),
  });
  const loaded = results.map((r) => r.data).filter((d): d is UnitDetail => Boolean(d));
  const key = loaded.map((u) => u.number).join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const index = useMemo(() => buildPageIndex(loaded), [bookId, key]);
  const hotspots = useHotspots(bookId).data ?? null;
  const hotStarts = useMemo(() => (hotspots ? unitStartsFromHotspots(hotspots) : null), [hotspots]);

  const tracks = units?.reduce((n, u) => n + u.tracks_count, 0) ?? 0;
  const videos = units?.reduce((n, u) => n + u.videos_count, 0) ?? 0;
  const answerKey = units?.some((u) => u.answer_pages) ?? false;
  // A unit's printed pages: from its opener page where the tool found the openers (Student's
  // Books: the API starts a unit one page after it) to the page before the next opener; else
  // the API's; else from its first exercise page.
  const openers = hotspots?.units;
  const opener = (unit: number) => openers?.[String(unit)]?.[1] ?? undefined;
  const pagesOf = (u: UnitSummary): [number, number | null] | null => {
    const from = opener(u.number);
    if (from !== undefined) {
      const next = opener(u.number + 1);
      if (next !== undefined) return [from, next - 1];
      return u.pages ? [from, Math.max(from, u.pages[1] - (u.pages[0] - from))] : [from, null];
    }
    if (u.pages) return u.pages;
    const first = index.firstPage.get(u.number);
    const nextFirst = index.firstPage.get(u.number + 1);
    return first ? [first, nextFirst ? nextFirst - 1 : null] : null;
  };
  const firstPage = units?.[0] ? pagesOf(units[0])?.[0] : undefined;
  // A unit without known pages: the whole book from page 1.
  const readPath = noUnits || !units?.[0]
    ? `/books/${bookId}/read?index=1`
    : `/books/${bookId}/read?unit=${units[0].number}&${firstPage ? `page=${firstPage}` : "index=1"}`;

  return (
    <>
      <nav className="page-nav">
        <Link className="btn" to="/">
          <Icon name="arrowLeft" size={20} />
          All books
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
              {seriesName(book)} · {PART_NAME[book.part]}
            </p>
          )}
          <h1 className="hero-title hero-title-book">{book ? levelName(book.level) : bookId}</h1>
          {book && !noUnits && (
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
              <span className={book.answers_available || answerKey ? "stat" : "stat stat-off"}>
                <Icon name="check" size={18} />
                {book.answers_available ? "Answer keys" : answerKey ? "Answer key pages" : "No answer keys yet"}
              </span>
            </div>
          )}
          {book?.pages_available && (
            <Link className="btn btn-primary" to={readPath}>
              <Icon name="book" size={20} />
              Read the book
            </Link>
          )}
        </div>
      </header>

      {!noUnits && (
        <>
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
                const pages = pagesOf(u);
                return (
                  <UnitCard
                    key={u.number}
                    bookId={bookId}
                    unit={u}
                    pages={pages}
                    readable={(book?.pages_available ?? false) && Boolean(pages || hotStarts?.has(u.number))}
                  />
                );
              })}
            </div>
          )}
        </>
      )}
    </>
  );
}

type UnitCardProps = {
  bookId: string;
  unit: UnitSummary;
  pages: PageRange | [number, number | null] | null;
  readable: boolean;
};

/** Tap the card to open the book at the unit (the unit's list when the book can't be read). */
function UnitCard({ bookId, unit, pages, readable }: UnitCardProps) {
  const to = readable
    ? `/books/${bookId}/read?unit=${unit.number}${pages ? `&page=${pages[0]}` : ""}`
    : `/books/${bookId}/units/${unit.number}`;
  return (
    <Link className="unit-card" to={to}>
      <span className="unit-tile">{unit.number}</span>
      <span className="unit-card-text">
        <strong>{unitTitle(unit.number, unit.title)}</strong>
        <span className="unit-card-meta">
          {unit.tracks_count > 0 && (
            <span>
              <Icon name="headphones" size={15} /> {unit.tracks_count}
            </span>
          )}
          {unit.videos_count > 0 && (
            <span>
              <Icon name="film" size={15} /> {unit.videos_count}
            </span>
          )}
          {pages && <span>pp. {pages[1] ? `${pages[0]}–${pages[1]}` : `${pages[0]}+`}</span>}
        </span>
      </span>
    </Link>
  );
}
