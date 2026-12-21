import { Link, useParams } from "react-router";
import { ApiError } from "../api/client";
import { useBooks, useUnitAnswers } from "../api/queries";
import type { ExerciseDetail } from "../api/types";
import { AnswerContent } from "../unit/Exercises";
import { Icon } from "../ui/Icon";

type Group = { title: string; exercises: ExerciseDetail[] };

/** Keeps the API (book) order; a new group starts whenever the section changes. */
function groupBySection(exercises: ExerciseDetail[]): Group[] {
  const groups: Group[] = [];
  for (const exercise of exercises) {
    const last = groups[groups.length - 1];
    if (last && last.title === exercise.section) last.exercises.push(exercise);
    else groups.push({ title: exercise.section, exercises: [exercise] });
  }
  return groups;
}

export function UnitAnswersPage() {
  const { bookId = "", unit = "" } = useParams();
  const number = Number(unit);
  const valid = Number.isInteger(number) && number > 0;
  const book = useBooks().data?.find((b) => b.id === bookId);
  const { data, error, isPending, refetch } = useUnitAnswers(bookId, number);
  const notFound = !valid || (error instanceof ApiError && error.status === 404);

  const withAnswers = (data ?? []).filter((e) => e.answers.length > 0 || e.note);
  const withoutAnswers = (data?.length ?? 0) - withAnswers.length;

  return (
    <>
      <nav className="unit-nav">
        <Link className="btn btn-back" to={`/books/${bookId}/units/${unit}`}>
          <Icon name="arrowLeft" size={20} />
          Unit {valid ? number : ""}
        </Link>
      </nav>
      <p className="eyebrow">
        <span className="dot" />
        {book?.title ?? bookId}
      </p>
      <h1>Unit {valid ? number : "?"}: all answers</h1>

      {notFound ? (
        <p className="error-box">This unit does not exist.</p>
      ) : error ? (
        <div className="error-box" role="alert">
          <p>Could not load the answers: {error.message}</p>
          <button type="button" className="btn" onClick={() => refetch()}>
            Try again
          </button>
        </div>
      ) : isPending ? (
        <p className="muted">Loading answers…</p>
      ) : withAnswers.length === 0 ? (
        <p className="muted">Answers are not added for this unit yet.</p>
      ) : (
        <>
          {groupBySection(withAnswers).map((group, i) => (
            <section key={i} className="unit-section">
              <h3>{group.title}</h3>
              <ul className="exercise-list answer-cards">
                {group.exercises.map((exercise) => (
                  <li key={exercise.id} className="exercise">
                    <div className="exercise-row">
                      <span className="exercise-name">Exercise {exercise.number}</span>
                      {exercise.page !== null && <span className="muted">p. {exercise.page}</span>}
                    </div>
                    <div className="answer-panel">
                      <AnswerContent exercise={exercise} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {withoutAnswers > 0 && (
            <p className="muted">
              {withoutAnswers} more exercise{withoutAnswers === 1 ? " has" : "s have"} no written answer.
            </p>
          )}
        </>
      )}
    </>
  );
}
