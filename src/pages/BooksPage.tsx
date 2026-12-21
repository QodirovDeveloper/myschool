import { useQueries } from "@tanstack/react-query";
import { Link } from "react-router";
import { unitsQuery, useBooks } from "../api/queries";
import { LEVELS, type Book } from "../api/types";
import { coverUrl, readingCoverUrl } from "../covers";
import { CEFR, levelName } from "../format";
import { Cover } from "../ui/Cover";
import { Icon } from "../ui/Icon";

type Media = { tracks: number; videos: number };

/** Start page: the Student's Books, then the Workbooks, one cover per level (like headway-4th). */
export function BooksPage() {
  const { data: books, error, isPending, refetch } = useBooks();
  // Audio and video counts come from each book's unit list (small; the book page reuses it).
  const lists = useQueries({ queries: (books ?? []).map((b) => unitsQuery(b.id)) });
  const media = new Map<string, Media | null>(
    (books ?? []).map((b, k) => {
      const units = lists[k]?.data;
      const counts = units
        ? { tracks: units.reduce((n, u) => n + u.tracks_count, 0), videos: units.reduce((n, u) => n + u.videos_count, 0) }
        : null;
      return [b.id, counts];
    }),
  );
  const shelf = (part: Book["part"]) =>
    LEVELS.map((level) => books?.find((b) => b.level === level && b.part === part)).filter((b): b is Book => Boolean(b));

  return (
    <>
      <header className="hero">
        <p className="kicker">MySchool · Headway 5th edition</p>
        <h1 className="hero-title">
          Headway
          <span>from A1 to C1</span>
        </h1>
        <p className="hero-lead">
          Pick a book and open it: <b>▶</b> plays the audio, <b>✓</b> shows the answers, and the unit's videos play
          right in the book.
        </p>
      </header>

      {isPending ? (
        <p className="muted">Loading books…</p>
      ) : error ? (
        <div className="error-box" role="alert">
          <p>Could not load the books: {error.message}</p>
          <button type="button" className="btn" onClick={() => refetch()}>
            Try again
          </button>
        </div>
      ) : (
        <>
          <Shelf id="sb" title="Student's Books" books={shelf("sb")} media={media} />
          <Shelf id="wb" title="Workbooks" books={shelf("wb")} media={media} />
        </>
      )}

      <section className="soon-section" aria-labelledby="soon-title">
        <h2 id="soon-title" className="shelf-title">
          Coming soon
        </h2>
        <p className="muted">My Reading Book and the Kids books will appear here when they are added to the system.</p>
        <div className="soon-grid">
          {LEVELS.map((level) => {
            const src = readingCoverUrl(level);
            return src ? (
              <div key={level} className="soon-card" title={`My Reading Book ${levelName(level)}: coming soon`}>
                <Cover src={src} level={level} part="reading" />
                <span className="soon-lock">
                  <Icon name="book" size={16} /> Soon
                </span>
              </div>
            ) : null;
          })}
        </div>
      </section>
    </>
  );
}

function Shelf({ id, title, books, media }: { id: string; title: string; books: Book[]; media: Map<string, Media | null> }) {
  if (books.length === 0) return null;
  return (
    <section className="shelf" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="shelf-title">
        {title}
      </h2>
      <div className="level-grid">
        {books.map((b) => (
          <BookCard key={b.id} book={b} media={media.get(b.id) ?? null} />
        ))}
      </div>
    </section>
  );
}

function BookCard({ book, media }: { book: Book; media: Media | null }) {
  return (
    <Link className="level-card" to={`/books/${book.id}`}>
      <span className="level-frame">
        <Cover src={coverUrl(book.id)} level={book.level} part={book.part} />
      </span>
      <span className="level-card-text">
        <strong className="level-card-name">{levelName(book.level)}</strong>
        <span className="level-card-meta">
          <span className="cefr">{CEFR[book.level]}</span>
          <span>{book.units_count} units</span>
        </span>
        {media && (
          <span className="level-card-meta">
            {media.tracks > 0 ? (
              <span>
                <Icon name="headphones" size={15} />
                {media.tracks} audio
              </span>
            ) : (
              <span>No audio</span>
            )}
            {media.videos > 0 && (
              <span>
                <Icon name="film" size={15} />
                {media.videos} video
              </span>
            )}
          </span>
        )}
      </span>
    </Link>
  );
}
