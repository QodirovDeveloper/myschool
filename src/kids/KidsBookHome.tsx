import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { pagesQuery, unitsQuery } from "../api/queries";
import type { Book, BookPage } from "../api/types";
import { coverUrl } from "../covers";
import { levelName, PART_NAME, seriesName, unitGradient } from "../format";
import { trackSpots, useHotspots } from "../lib/hotspots";
import { Cover } from "../ui/Cover";
import { Icon } from "../ui/Icon";
import { type KidsSection, kidsSections } from "./sections";

/** "pp. 20–25" from the printed numbers of the part's pages ("p. 26" for one, "" when none was read). */
function pagesText(pages: BookPage[], s: KidsSection): string {
  const printed = pages.filter((p) => p.index >= s.from && p.index <= s.to && p.page !== null).map((p) => p.page as number);
  if (printed.length === 0) return "";
  const first = printed[0], last = printed[printed.length - 1];
  return first === last ? `p. ${first}` : `pp. ${first}–${last}`;
}

/**
 * A Kids book's home: its units as cards (Starter first), then its other parts (Fluency Time,
 * Review, Culture …) as small links, each opening the reader at that part. The parts come from
 * the book itself (src/kids/sections.ts): the API has none for Kids books yet.
 */
export function KidsBookHome({ book }: { book: Book }) {
  const sections = kidsSections(book.id) ?? [];
  const units = sections.filter((s) => s.kind !== "extra");
  const extras = sections.filter((s) => s.kind === "extra");
  const pages = useQuery(pagesQuery(book.id)).data?.pages ?? [];
  // Audio (only Kids 5 Class Book so far): the API's one "Class audio" unit holds every track;
  // which part a track belongs to comes from the page its label is printed on.
  const apiUnits = useQuery({ ...unitsQuery(book.id), enabled: book.units_count > 0 }).data;
  const totalTracks = apiUnits?.reduce((n, u) => n + u.tracks_count, 0) ?? 0;
  const hotspots = useHotspots(book.id).data ?? null;
  const trackCount = useMemo(() => {
    const spots = trackSpots(pages, hotspots);
    return (s: KidsSection) => {
      let n = 0;
      for (const [index, list] of spots) if (index >= s.from && index <= s.to) n += list.length;
      return n;
    };
  }, [pages, hotspots]);
  const read = (s: KidsSection) => `/books/${book.id}/read?section=${s.key}`;

  return (
    <>
      <nav className="page-nav">
        <Link className="btn" to="/kids">
          <Icon name="arrowLeft" size={20} />
          Kids books
        </Link>
      </nav>

      <header className="book-hero">
        <span className="book-hero-cover">
          <Cover src={coverUrl(book.id)} level={book.level} part={book.part} />
        </span>
        <div className="book-hero-text">
          <p className="book-hero-kicker">
            {seriesName(book)} · {PART_NAME[book.part]}
          </p>
          <h1 className="hero-title hero-title-book">{levelName(book.level)}</h1>
          <div className="stats">
            <span className="stat">
              <Icon name="layers" size={18} /> <b>{units.filter((s) => s.kind === "unit").length}</b> units
            </span>
            {totalTracks > 0 && (
              <span className="stat">
                <Icon name="headphones" size={18} /> <b>{totalTracks}</b> tracks
              </span>
            )}
          </div>
          <div className="row-actions">
            {book.pages_available && (
              <Link className="btn btn-primary" to={`/books/${book.id}/read?index=1`}>
                <Icon name="book" size={20} />
                Read the book
              </Link>
            )}
            {totalTracks > 0 && (
              <Link className="btn" to={`/books/${book.id}/units/${apiUnits?.[0]?.number ?? 1}`}>
                <Icon name="headphones" size={20} />
                All audio
              </Link>
            )}
          </div>
        </div>
      </header>

      <h2 className="section-title">Units</h2>
      <div className="unit-cards">
        {units.map((s) => {
          const tracks = trackCount(s);
          const where = pagesText(pages, s);
          return (
            <Link key={s.key} className="unit-card" to={read(s)}>
              <span className="unit-tile" style={s.number ? { background: unitGradient(s.number) } : undefined}>
                {s.number ?? <Icon name="book" size={20} />}
              </span>
              <span className="unit-card-text">
                <strong>{s.title}</strong>
                <span className="unit-card-meta">
                  <span>{s.kind === "starter" ? "Starter" : `Unit ${s.number}`}</span>
                  {where && <span>{where}</span>}
                  {tracks > 0 && (
                    <span>
                      <Icon name="headphones" size={15} /> {tracks}
                    </span>
                  )}
                </span>
              </span>
            </Link>
          );
        })}
      </div>

      {extras.length > 0 && (
        <>
          <h2 className="section-title">More in this book</h2>
          <div className="extra-links">
            {extras.map((s) => {
              const where = pagesText(pages, s);
              const tracks = trackCount(s);
              return (
                <Link key={s.key} className="extra-link" to={read(s)}>
                  <strong>{s.title}</strong>
                  <span className="muted">
                    {where}
                    {tracks > 0 && (
                      <>
                        {where && " · "}
                        <Icon name="headphones" size={13} /> {tracks}
                      </>
                    )}
                  </span>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
