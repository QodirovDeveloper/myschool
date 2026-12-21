import { Link } from "react-router";
import { useBooks } from "../api/queries";
import { LEVELS, type Book, type Level } from "../api/types";
import { coverUrl, readingCoverUrl } from "../covers";
import { CEFR, levelName, PART_NAME } from "../format";
import { readLastVisit } from "../lib/lastVisit";
import { Cover } from "../ui/Cover";
import { Icon } from "../ui/Icon";

/** Start page: every level as a book card, like headway-4th. */
export function BooksPage() {
  const { data: books, error, isPending, refetch } = useBooks();
  const last = readLastVisit();
  const lastBook = books?.find((b) => b.id === last?.bookId);

  const lastCover = lastBook ? coverUrl(lastBook.id) : null;

  return (
    <>
      <div className="home-top">
        <header className="hero">
          <p className="kicker">MySchool · Headway 5th edition</p>
          <h1 className="hero-title">
            Headway
            <span>from A1 to C1</span>
          </h1>
          <p className="hero-lead">
            Pick a level and open the book: <b>▶</b> plays the audio, <b>✓</b> shows the answers, and the unit's
            videos play right in the book.
          </p>
        </header>

        {lastBook && last && (
          <Link
            className="continue-card"
            to={`/books/${lastBook.id}/read?${last.unit ? `unit=${last.unit}&` : ""}${last.page ? `page=${last.page}` : ""}`}
          >
            {lastCover ? (
              <span className="continue-cover">
                <Cover src={lastCover} level={lastBook.level} part={lastBook.part} />
              </span>
            ) : (
              <span className="unit-tile">{CEFR[lastBook.level]}</span>
            )}
            <span className="continue-text">
              <span className="kicker">Continue reading</span>
              <strong>
                {levelName(lastBook.level)} {PART_NAME[lastBook.part]}
              </strong>
              <span className="muted">
                {[last.unit ? `Unit ${last.unit}` : null, last.page !== null ? `Page ${last.page}` : null]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            <span className="continue-arrow" aria-hidden="true">
              <Icon name="arrowRight" />
            </span>
          </Link>
        )}
      </div>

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
        <div className="level-grid">
          {LEVELS.map((level) => (
            <LevelCard key={level} level={level} books={books.filter((b) => b.level === level)} />
          ))}
        </div>
      )}

      <section className="soon-section" aria-labelledby="soon-title">
        <h2 id="soon-title" className="section-title">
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

function LevelCard({ level, books }: { level: Level; books: Book[] }) {
  const sb = books.find((b) => b.part === "sb");
  const main = sb ?? books[0];
  if (!main) return null;
  return (
    <Link className="level-card" to={`/books/${main.id}`}>
      <span className="level-frame">
        <Cover src={coverUrl(main.id)} level={level} part={main.part} />
      </span>
      <span className="level-card-text">
        <strong className="level-card-name">{levelName(level)}</strong>
        <span className="muted">
          <span className="cefr">{CEFR[level]}</span>
          {main.units_count} units
        </span>
      </span>
    </Link>
  );
}
