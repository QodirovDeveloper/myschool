import { useState } from "react";
import { useExercise } from "../api/queries";
import type { ExerciseDetail, ExerciseSummary, Section } from "../api/types";
import { Icon } from "../ui/Icon";

type PlayTrack = (trackId: string) => void;

function AnswerPanel({ id }: { id: number }) {
  const { data, error, isPending, refetch } = useExercise(id);

  if (isPending) return <p className="muted answer-panel">Loading answer…</p>;
  if (error) {
    return (
      <div className="error-box answer-panel" role="alert">
        <p>Could not load the answer: {error.message}</p>
        <button type="button" className="btn" onClick={() => refetch()}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="answer-panel">
      <AnswerContent exercise={data} />
    </div>
  );
}

/** Answers, note and (collapsed) Teacher's Book notes of one exercise. */
export function AnswerContent({ exercise }: { exercise: ExerciseDetail }) {
  return (
    <>
      {exercise.answers.length > 0 && (
        <ul className="answers">
          {exercise.answers.map((answer, i) => (
            <li key={i}>
              {answer.item !== null && <strong className="answer-item">{answer.item}</strong>}
              <span>{answer.text}</span>
            </li>
          ))}
        </ul>
      )}
      {exercise.note && <p className="answer-note">{exercise.note}</p>}
      {exercise.answers.length === 0 && !exercise.note && (
        <p className="muted">No written answer for this exercise.</p>
      )}
      {exercise.instruction && (
        <details className="teacher-notes">
          <summary>Teacher's notes</summary>
          <p>{exercise.instruction}</p>
        </details>
      )}
    </>
  );
}

function ExerciseItem({ exercise, onPlayTrack }: { exercise: ExerciseSummary; onPlayTrack: PlayTrack }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="exercise">
      <div className="exercise-row">
        <span className="exercise-name">Exercise {exercise.number}</span>
        {exercise.page !== null && <span className="muted">p. {exercise.page}</span>}
        <span className="exercise-actions">
          {exercise.track_ids.map((trackId) => (
            <button key={trackId} type="button" className="btn btn-chip" onClick={() => onPlayTrack(trackId)}>
              <Icon name="play" size={16} />
              {trackId}
            </button>
          ))}
          {exercise.has_answers && (
            <button type="button" className="btn btn-soft" aria-expanded={open} onClick={() => setOpen(!open)}>
              <Icon name="eye" size={20} />
              {open ? "Hide answer" : "Show answer"}
            </button>
          )}
        </span>
      </div>
      {open && <AnswerPanel id={exercise.id} />}
    </li>
  );
}

type ExercisesProps = { sections: Section[]; onPlayTrack: PlayTrack; emptyText: string };

export function Exercises({ sections, onPlayTrack, emptyText }: ExercisesProps) {
  const filled = sections.filter((s) => s.exercises.length > 0);
  if (filled.length === 0) return <p className="muted">{emptyText}</p>;

  return (
    <>
      {filled.map((section, i) => (
        <section key={i} className="unit-section">
          <h3>{section.title}</h3>
          <ul className="exercise-list">
            {section.exercises.map((exercise) => (
              <ExerciseItem key={exercise.id} exercise={exercise} onPlayTrack={onPlayTrack} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
