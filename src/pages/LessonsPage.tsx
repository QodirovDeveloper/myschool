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
        [...byUnit].map(([unit, unitLessons]) => (
          <section key={unit} className="level">
            <h2>
              Unit {unit}
              {unitLessons[0].title ? `: ${unitLessons[0].title}` : ""}
            </h2>
            <div className="unit-grid">
              {unitLessons.map((lesson) => (
                <Link key={lesson.number} className="unit" to={`/lessons/${level}/${lesson.number}`}>
                  <span className="unit-number">{lesson.number}</span>
                  <div>
                    <h3>Lesson {lesson.number}</h3>
                    {lesson.sb_pages && <p className="muted">SB p. {lesson.sb_pages}</p>}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ))
      )}
    </>
  );
}
