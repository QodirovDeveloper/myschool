import { Link, useParams } from "react-router";
import { ApiError } from "../api/client";
import { useBooks, useLesson, useLessons, useUnit } from "../api/queries";
import { LESSON_LEVELS, type Lesson, type Level, type Section } from "../api/types";
import { Materials } from "../unit/Materials";
import { Icon } from "../ui/Icon";
import { levelName } from "../format";

export function LessonPage() {
  const { level = "", number = "" } = useParams();
  // Fresh state (player closed, answers hidden) for every lesson.
  return <LessonView key={`${level}/${number}`} level={level} number={Number(number)} />;
}

function LessonView({ level, number }: { level: string; number: number }) {
  const valid = LESSON_LEVELS.includes(level as Level) && Number.isInteger(number) && number > 0;
  const { data: lesson, error, isPending, refetch } = useLesson(level, number);
  const lessons = useLessons(level).data;
  const listPath = `/lessons/${level}`;
  const hasNext = lessons?.some((l) => l.number === number + 1);
  const notFound = !valid || (error instanceof ApiError && error.status === 404);

  return (
    <>
      <nav className="unit-nav">
        <Link className="btn btn-back" to={listPath}>
          <Icon name="arrowLeft" size={20} />
          All lessons
        </Link>
        {valid && number > 1 && (
          <Link className="btn" to={`${listPath}/${number - 1}`}>
            <Icon name="arrowLeft" size={20} />
            Lesson {number - 1}
          </Link>
        )}
        {valid && hasNext && (
          <Link className="btn" to={`${listPath}/${number + 1}`}>
            Lesson {number + 1}
            <Icon name="arrowRight" size={20} />
          </Link>
        )}
      </nav>

      {LESSON_LEVELS.includes(level as Level) && (
        <p className="eyebrow">
          <span className="dot" />
          {levelName(level as Level)} lesson plan
        </p>
      )}
      <h1>
        Lesson {Number.isInteger(number) && number > 0 ? number : "?"}
        {lesson?.title ? `: ${lesson.title}` : ""}
      </h1>

      {notFound ? (
        <p className="error-box">This lesson does not exist.</p>
      ) : error ? (
        <div className="error-box" role="alert">
          <p>Could not load the lesson: {error.message}</p>
          <button type="button" className="btn" onClick={() => refetch()}>
            Try again
          </button>
        </div>
      ) : isPending ? (
        <p className="muted">Loading lesson…</p>
      ) : (
        <>
          <LessonInfo lesson={lesson} />
          <LessonMaterials lesson={lesson} />
        </>
      )}
    </>
  );
}

function LessonInfo({ lesson }: { lesson: Lesson }) {
  const books = useBooks().data;
  const hasPages = (id: string) => books?.find((b) => b.id === id)?.pages_available ?? false;
  // "9-15" → open the book at page 9 (Teacher's Book pages are not in the system).
  const readerLink = (bookId: string, range: string | null, unit?: number) => {
    const first = parseInt(range ?? "", 10);
    if (!range || Number.isNaN(first) || !hasPages(bookId)) return null;
    return `/books/${bookId}/read?${unit ? `unit=${unit}&` : ""}page=${first}`;
  };
  const pages: [string, string | null, string | null][] = [
    ["Student's Book", lesson.sb_pages, readerLink(`${lesson.level}-sb`, lesson.sb_pages, lesson.unit)],
    ["Teacher's Book", lesson.tb_pages, null],
    ["Workbook homework", lesson.wb_homework_pages, readerLink(`${lesson.level}-wb`, lesson.wb_homework_pages)],
  ];
  return (
    <section className="lesson-info">
      <Link className="btn" to={`/books/${lesson.level}-sb/units/${lesson.unit}`}>
        Open Unit {lesson.unit}
        <Icon name="arrowRight" size={20} />
      </Link>
      <dl className="lesson-pages">
        {pages
          .filter(([, value]) => value)
          .map(([label, value, href]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {href ? (
                  <Link className="page-link" to={href} title="Open these pages of the book">
                    <Icon name="book" size={20} />p. {value}
                  </Link>
                ) : (
                  <>p. {value}</>
                )}
              </dd>
            </div>
          ))}
      </dl>
      {lesson.extra.length > 0 && (
        <ul className="lesson-extra">
          {lesson.extra.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The lesson gives ids only: take the exercises, tracks and videos from its SB unit. */
function LessonMaterials({ lesson }: { lesson: Lesson }) {
  const bookId = `${lesson.level}-sb`;
  const book = useBooks().data?.find((b) => b.id === bookId);
  const { data: unit, error, isPending, refetch } = useUnit(bookId, lesson.unit);

  if (isPending) return <p className="muted">Loading exercises and audio…</p>;
  if (error) {
    return (
      <div className="error-box" role="alert">
        <p>Could not load the lesson content: {error.message}</p>
        <button type="button" className="btn" onClick={() => refetch()}>
          Try again
        </button>
      </div>
    );
  }

  const exerciseIds = new Set(lesson.exercise_ids);
  const trackIds = new Set(lesson.track_ids);
  const videoIds = new Set(lesson.video_ids);
  const sections: Section[] = unit.sections
    .map((s) => ({ ...s, exercises: s.exercises.filter((e) => exerciseIds.has(e.id)) }))
    .filter((s) => s.exercises.length > 0);
  const tracks = unit.tracks.filter((t) => trackIds.has(t.id));
  const videos = unit.videos.filter((v) => videoIds.has(v.id));
  const shown = sections.reduce((n, s) => n + s.exercises.length, 0) + tracks.length + videos.length;
  const missing = exerciseIds.size + trackIds.size + videoIds.size - shown;

  return (
    <>
      {missing > 0 && (
        <p className="muted notice">
          {missing} item{missing === 1 ? "" : "s"} of this lesson {missing === 1 ? "is" : "are"} not in Unit{" "}
          {lesson.unit}.
        </p>
      )}
      <Materials
        bookId={bookId}
        sections={sections}
        tracks={tracks}
        videos={videos}
        answersAvailable={book?.answers_available ?? true}
        scope="lesson"
        readerUnit={book?.pages_available ? lesson.unit : undefined}
      />
    </>
  );
}
