import { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { ApiError } from "../api/client";
import { useBooks, useUnit } from "../api/queries";
import { hasKey, isKids } from "../api/types";
import { levelName } from "../format";
import { kidsSections, sectionHeading } from "../kids/sections";
import { useHotspots } from "../lib/hotspots";
import { AnswerKeySheet } from "../unit/AnswerKeySheet";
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
  const [keyOpen, setKeyOpen] = useState(false);
  const unitsPath = `/books/${bookId}`;
  // A Kids book's unit is its class audio: the track list alone, named by its title.
  const kids = book ? isKids(book.level) : false;

  const hotspots = useHotspots(bookId).data;
  const notFound = !valid || (error instanceof ApiError && error.status === 404);
  // Open the book where this unit starts: its opener page where the tool found it (the API
  // starts Student's Book units one page later), else its first page from the API, else its
  // first exercise page (exercise pages are section start pages).
  const firstPage =
    hotspots?.units?.[String(number)]?.[1] ??
    unit?.pages?.[0] ??
    unit?.sections.flatMap((s) => s.exercises).find((e) => e.page !== null)?.page;
  const readerPath = `${unitsPath}/read?unit=${number}&${firstPage ? `page=${firstPage}` : "index=1"}`;
  // Workbooks: the answers are the Answer key pages at the back of the book.
  const keyPages = unit?.answer_pages ?? null;
  // Kids audio: the tracks under the part of the book their label is printed in (Unit 1, Unit 2 …).
  const groups = useMemo(() => {
    const parts = kidsSections(bookId);
    if (!kids || !parts || !unit || !hotspots) return undefined;
    const pageOf = new Map<string, number>();
    for (const [index, spots] of Object.entries(hotspots.pages)) for (const [id] of spots) pageOf.set(id, Number(index));
    const out = parts
      .map((p) => ({ title: sectionHeading(p), tracks: unit.tracks.filter((t) => { const i = pageOf.get(t.id); return i !== undefined && i >= p.from && i <= p.to; }) }))
      .filter((g) => g.tracks.length > 0);
    const placed = new Set(out.flatMap((g) => g.tracks.map((t) => t.id)));
    const rest = unit.tracks.filter((t) => !placed.has(t.id));
    return rest.length ? [...out, { title: "More tracks", tracks: rest }] : out;
  }, [bookId, kids, unit, hotspots]);

  return (
    <>
      <nav className="unit-nav">
        <Link className="btn btn-back" to={unitsPath}>
          <Icon name="arrowLeft" size={20} />
          {kids ? "Back to the book" : "All units"}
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
        {keyPages && (
          <button type="button" className="btn btn-soft nav-end" onClick={() => setKeyOpen(true)}>
            <Icon name="check" size={20} />
            Answers
          </button>
        )}
        {valid && book?.pages_available && (
          <Link className={keyPages ? "btn btn-primary" : "btn btn-primary nav-end"} to={readerPath}>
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
        {kids && unit?.title ? (
          unit.title
        ) : (
          <>
            Unit {valid ? number : "?"}
            {unit?.title ? `: ${unit.title}` : ""}
          </>
        )}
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
          answersAvailable={(book?.answers_available ?? true) || keyPages !== null}
          readerUnit={book?.pages_available ? number : undefined}
          unit={number}
          audioOnly={kids}
          groups={groups}
          playerSubtitle={book ? `${levelName(book.level)} · ${kids ? unit.title || "Audio" : `Unit ${number}`}` : undefined}
          allAnswersPath={
            (book?.answers_available ?? true) && unit.sections.some((s) => s.exercises.some(hasKey))
              ? `${unitsPath}/units/${number}/answers`
              : undefined
          }
        />
      )}
      {keyOpen && keyPages && <AnswerKeySheet bookId={bookId} unit={number} pages={keyPages} onClose={() => setKeyOpen(false)} />}
    </>
  );
}
