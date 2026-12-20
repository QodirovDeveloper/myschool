import { Link, useParams } from "react-router";
import { ApiError } from "../api/client";
import { useBooks, useUnit } from "../api/queries";
import { Materials } from "../unit/Materials";
import { Icon } from "../ui/Icon";

export function UnitPage() {
  const { bookId = "", unit = "" } = useParams();
  // Fresh state (player closed, answers hidden) for every unit.
  return <UnitView key={`${bookId}/${unit}`} bookId={bookId} number={Number(unit)} />;
}

function UnitView({ bookId, number }: { bookId: string; number: number }) {
  const book = useBooks().data?.find((b) => b.id === bookId);
  const valid = Number.isInteger(number) && number > 0;
  const { data: unit, error, isPending, refetch } = useUnit(bookId, number);
  const unitsPath = `/books/${bookId}`;

  const notFound = !valid || (error instanceof ApiError && error.status === 404);
  // Open the book where this unit starts (exercise pages are section start pages).
  const firstPage = unit?.sections.flatMap((s) => s.exercises).find((e) => e.page !== null)?.page;
  const readerPath = `${unitsPath}/read?unit=${number}${firstPage ? `&page=${firstPage}` : ""}`;

  return (
    <>
      <nav className="unit-nav">
        <Link className="btn btn-back" to={unitsPath}>
          <Icon name="arrowLeft" size={20} />
          All units
        </Link>
        {valid && number > 1 && (
          <Link className="btn" to={`${unitsPath}/units/${number - 1}`}>
            <Icon name="arrowLeft" size={20} />
            Unit {number - 1}
          </Link>
        )}
        {valid && book && number < book.units_count && (
          <Link className="btn" to={`${unitsPath}/units/${number + 1}`}>
            Unit {number + 1}
            <Icon name="arrowRight" size={20} />
          </Link>
        )}
        {valid && book?.pages_available && (
          <Link className="btn btn-primary nav-end" to={readerPath}>
            <Icon name="book" size={20} />
            Open book
          </Link>
        )}
      </nav>

      <p className="eyebrow">
        <span className="dot" />
        {book?.title ?? bookId}
      </p>
      <h1>
        Unit {valid ? number : "?"}
        {unit?.title ? `: ${unit.title}` : ""}
      </h1>

      {notFound ? (
        <p className="error-box">This unit does not exist.</p>
      ) : error ? (
        <div className="error-box" role="alert">
          <p>Could not load the unit: {error.message}</p>
          <button type="button" className="btn" onClick={() => refetch()}>
            Try again
          </button>
        </div>
      ) : isPending ? (
        <p className="muted">Loading unit…</p>
      ) : (
        <Materials
          bookId={bookId}
          sections={unit.sections}
          tracks={unit.tracks}
          videos={unit.videos}
          answersAvailable={book?.answers_available ?? true}
          scope="unit"
          readerUnit={book?.pages_available ? number : undefined}
          allAnswersPath={
            (book?.answers_available ?? true) && unit.sections.some((s) => s.exercises.some((e) => e.has_answers))
              ? `${unitsPath}/units/${number}/answers`
              : undefined
          }
        />
      )}
    </>
  );
}
