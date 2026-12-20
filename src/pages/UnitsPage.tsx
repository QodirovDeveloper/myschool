import { Link, useParams } from "react-router";
import { ApiError } from "../api/client";
import { useBooks, useUnits } from "../api/queries";
import { LESSON_LEVELS, type UnitSummary } from "../api/types";
import { coverUrl } from "../covers";
import { levelName, PART_NAME, unitTitle } from "../format";
import { Cover } from "../ui/Cover";
import { Icon } from "../ui/Icon";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function UnitCard({ bookId, unit }: { bookId: string; unit: UnitSummary }) {
  const media = [
    unit.tracks_count > 0 && plural(unit.tracks_count, "track"),
    unit.videos_count > 0 && plural(unit.videos_count, "video"),
  ].filter(Boolean);
  return (
    <Link className="unit" to={`/books/${bookId}/units/${unit.number}`}>
      <span className="unit-number">{unit.number}</span>
      <div>
        <h3>{unitTitle(unit.number, unit.title)}</h3>
        {media.length > 0 && <p className="muted">{media.join(" · ")}</p>}
      </div>
    </Link>
  );
}

export function UnitsPage() {
  const { bookId = "" } = useParams();
  const book = useBooks().data?.find((b) => b.id === bookId);
  const { data: units, error, isPending, refetch } = useUnits(bookId);

  return (
    <>
      <nav className="unit-nav">
        <Link className="btn btn-back" to="/">
          <Icon name="arrowLeft" size={20} />
          All books
        </Link>
      </nav>

      <header className="book-hero">
        {book && <Cover src={coverUrl(book.id)} level={book.level} part={book.part} />}
        <div className="book-hero-text">
          {book && (
            <p className="eyebrow">
              <span className="dot" />
              {levelName(book.level)} · {PART_NAME[book.part]}
            </p>
          )}
          <h1>{book?.title ?? bookId}</h1>
          {book && (
            <p className="book-meta">
              <span className="chip">{book.units_count} units</span>
              <span className={book.answers_available ? "chip" : "chip chip-off"}>
                {book.answers_available ? "Answers" : "No answers yet"}
              </span>
              {book.transcripts_available && <span className="chip">Transcripts</span>}
            </p>
          )}
          {book && (book.pages_available || LESSON_LEVELS.includes(book.level)) && (
            <div className="row-actions">
              {book.pages_available && (
                <Link className="btn btn-primary" to={`/books/${book.id}/read`}>
                  <Icon name="book" size={20} />
                  Open book
                </Link>
              )}
              {LESSON_LEVELS.includes(book.level) && (
                <Link className={book.pages_available ? "btn" : "btn btn-primary"} to={`/lessons/${book.level}`}>
                  <Icon name="calendar" size={20} />
                  Lesson plans
                </Link>
              )}
            </div>
          )}
        </div>
      </header>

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
        <>
          {units.every((u) => u.tracks_count === 0 && u.videos_count === 0) && (
            <p className="muted notice">This book has no audio or video yet.</p>
          )}
          <div className="unit-grid">
            {units.map((unit) => (
              <UnitCard key={unit.number} bookId={bookId} unit={unit} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
