import { Link } from "react-router";
import { LESSON_LEVELS } from "../api/types";
import { coverUrl } from "../covers";
import { levelName } from "../format";
import { Cover } from "../ui/Cover";
import { Icon } from "../ui/Icon";

/** Levels that have MySchool lesson plans (Beginner to Intermediate). */
export function LessonsIndexPage() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">
          <span className="dot" />
          MySchool lesson plans
        </p>
        <h1 className="display">
          Lesson <span className="accent">plans</span>
        </h1>
        <p className="lead">Pages, audio, video and exercises for every lesson, in order.</p>
      </header>
      <div className="level-cards">
        {LESSON_LEVELS.map((level) => (
          <Link key={level} className="level-card" to={`/lessons/${level}`}>
            <span className="level-frame">
              <Cover src={coverUrl(`${level}-sb`)} level={level} part="sb" />
            </span>
            <span className="level-card-text">
              <strong className="level-card-name">{levelName(level)}</strong>
              <span className="level-card-meta">
                <span>
                  Open lessons <Icon name="arrowRight" size={16} />
                </span>
              </span>
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
