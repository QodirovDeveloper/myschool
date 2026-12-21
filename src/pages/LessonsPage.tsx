import { Link, useParams } from "react-router";
import { ApiError } from "../api/client";
import { useLessons } from "../api/queries";
import { LESSON_LEVELS, type Level, type LessonSummary } from "../api/types";
import { levelName } from "../format";
import { Icon } from "../ui/Icon";

export function LessonsPage() {
  const { level = "" } = useParams();
  const known = LESSON_LEVELS.includes(level as Level);
  const { data: lessons, error, isPending, refetch } = useLessons(level);

  const byUnit = new Map<number, LessonSummary[]>();
  for (const lesson of lessons ?? []) {
    byUnit.set(lesson.unit, [...(byUnit.get(lesson.unit) ?? []), lesson]);
  }

  return (
    <>
      <nav className="unit-nav">
        <Link className="btn btn-back" to="/lessons">
          <Icon name="arrowLeft" size={20} />
          All levels
        </Link>
      </nav>
      <p className="eyebrow">
        <span className="dot" />
        Lesson plans
      </p>
      <h1>{known ? levelName(level as Level) : "Lesson plans"}</h1>

      {!known || (error instanceof ApiError && error.status === 404) ? (
        <p className="error-box">There are no lesson plans for this level.</p>
      ) : error ? (
        <div className="error-box" role="alert">
          <p>Could not load the lesson plans: {error.message}</p>
          <button type="button" className="btn" onClick={() => refetch()}>
            Try again
          </button>
        </div>
      ) : isPending ? (
        <p className="muted">Loading lesson plans…</p>
      ) : (
        <div className="lesson-units">
          {[...byUnit].map(([unit, unitLessons]) => (
            <section key={unit} className="lesson-unit" aria-label={`Unit ${unit}`}>
              <h2 className="lesson-unit-head">
                <span className="unit-tile">{unit}</span>
                <span>
                  <span className="lesson-unit-kicker">Unit {unit}</span>
                  {unitLessons[0].title || `Unit ${unit}`}
                </span>
              </h2>
              <div className="lesson-links">
                {unitLessons.map((lesson) => (
                  <Link key={lesson.number} className="lesson-link" to={`/lessons/${level}/${lesson.number}`}>
                    <strong>Lesson {lesson.number}</strong>
                    {lesson.sb_pages && <span className="muted">SB p. {lesson.sb_pages}</span>}
                    <Icon name="arrowRight" size={18} />
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
