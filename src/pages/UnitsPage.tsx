import { Link, useParams } from "react-router";
import { ApiError } from "../api/client";
import { useBooks, useUnits } from "../api/queries";
import { LESSON_LEVELS, type UnitSummary } from "../api/types";
import { coverUrl } from "../covers";
import { unitTitle } from "../format";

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
  const cover = coverUrl(bookId);

  return (
    <>
      <nav className="unit-nav">
        <Link className="btn btn-back" to="/">
          ← Books
        </Link>
        {book && LESSON_LEVELS.includes(book.level) && (
          <Link className="btn" to={`/lessons/${book.level}`}>
            Lesson plans
          </Link>
        )}
      </nav>
      <div className="book-head">
        {cover && <img className="cover cover-small" src={cover} alt="" width={90} height={126} />}
        <div>
          <h1>{book?.title ?? bookId}</h1>
          {book && !book.answers_available && <p className="muted">Answers are not added for this book yet.</p>}
        </div>
      </div>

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
