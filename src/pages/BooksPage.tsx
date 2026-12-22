import { useQueries } from "@tanstack/react-query";
import { Link } from "react-router";
import { unitsQuery, useBooks } from "../api/queries";
import { LEVELS, type Book } from "../api/types";
import { coverUrl, readingCoverUrl } from "../covers";
import { bookPath, levelName } from "../format";
import { Cover } from "../ui/Cover";
import { Icon } from "../ui/Icon";

type Media = { tracks: number; videos: number };

/**
 * Start page: the Student's Books, the Workbooks and MySchool's My Reading Books, one cover
 * per level (like headway-4th). Reading books open straight in the reader (pages only).
 */
export function BooksPage() {
  const { data: books, error, isPending, refetch } = useBooks();
  // Audio and video counts come from each book's unit list (small; the book page reuses it).
  const lists = useQueries({ queries: (books ?? []).map((b) => ({ ...unitsQuery(b.id), enabled: b.units_count > 0 })) });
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
  // Reading covers we have but the API has no book for yet.
  const soon = books ? LEVELS.filter((level) => readingCoverUrl(level) && !books.some((b) => b.part === "rb" && b.level === level)) : [];

  return (
    <>
      <header className="hero">
        <p className="kicker">MySchool · Headway 5th edition</p>
        <h1 className="hero-title">
          Headway
          <span>from Beginner to Advanced</span>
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
          <Shelf id="rb" title="My Reading Book" books={shelf("rb")} media={media} />
        </>
      )}

      {soon.length > 0 && (
        <section className="soon-section" aria-labelledby="soon-title">
          <h2 id="soon-title" className="shelf-title">
            Coming soon
          </h2>
          <p className="muted">More My Reading Books and the Kids books will appear here when they are added to the system.</p>
          <div className="soon-grid">
            {soon.map((level) => (
              <div key={level} className="soon-card" title={`My Reading Book ${levelName(level)}: coming soon`}>
                <Cover src={readingCoverUrl(level)} level={level} part="rb" />
                <span className="soon-lock">
                  <Icon name="book" size={16} /> Soon
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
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
  const reading = book.units_count === 0;
  return (
    <Link className="level-card" to={bookPath(book)}>
      <span className="level-frame">
        <Cover src={coverUrl(book.id)} level={book.level} part={book.part} />
      </span>
      <span className="level-card-text">
        <strong className="level-card-name">{levelName(book.level)}</strong>
        <span className="level-card-meta">
          <span>{reading ? "Pages to read" : `${book.units_count} units`}</span>
        </span>
        {media && !reading && (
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
