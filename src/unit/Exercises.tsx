import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { trackQuery, useExercise } from "../api/queries";
import { type ExerciseDetail, type ExerciseSummary, hasKey, type Section } from "../api/types";
import { Icon } from "../ui/Icon";

type PlayTrack = (trackId: string) => void;

type Mode = "answer" | "notes";

function AnswerPanel({ id, mode }: { id: number; mode: Mode }) {
  const { data, error, isPending, refetch } = useExercise(id);

  if (isPending) return <p className="muted answer-panel">Loading…</p>;
  if (error) {
    return (
      <div className="error-box answer-panel" role="alert">
        <p>Could not load the exercise: {error.message}</p>
        <button type="button" className="btn" onClick={() => refetch()}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="answer-panel">
      <AnswerContent exercise={data} mode={mode} />
    </div>
  );
}

/**
 * Answers, note (with the transcript when the answer is in an audioscript) and Teacher's Book
 * notes. "notes" mode (exercises without written answers) opens the Teacher's notes at once.
 */
export function AnswerContent({ exercise, mode = "answer" }: { exercise: ExerciseDetail; mode?: Mode }) {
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
      {audioscriptTracks(exercise.note).map((trackId) => (
        <TranscriptAnswer key={trackId} bookId={exercise.book_id} trackId={trackId} />
      ))}
      {mode === "answer" && exercise.answers.length === 0 && !exercise.note && (
        <p className="muted">No written answer for this exercise.</p>
      )}
      {exercise.instruction && (
        <details className="teacher-notes" open={mode === "notes"}>
          <summary>Teacher's notes</summary>
          <p>{exercise.instruction}</p>
        </details>
      )}
    </>
  );
}

type PageHref = (page: number) => string;

function ExerciseItem({ exercise, onPlayTrack, pageHref }: { exercise: ExerciseSummary; onPlayTrack: PlayTrack; pageHref?: PageHref }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="exercise">
      <div className="exercise-row">
        <span className="exercise-name">Exercise {exercise.number}</span>
        {exercise.page !== null &&
          (pageHref ? (
            <Link className="page-link" to={pageHref(exercise.page)} title="Open this page of the book">
              <Icon name="book" size={18} />p. {exercise.page}
            </Link>
          ) : (
            <span className="muted">p. {exercise.page}</span>
          ))}
        <span className="exercise-actions">
          {exercise.track_ids.map((trackId) => (
            <button key={trackId} type="button" className="btn btn-chip" onClick={() => onPlayTrack(trackId)}>
              <Icon name="play" size={16} />
              {trackId}
            </button>
          ))}
          {/* A note ("answers are in the audioscript", `has_note`) counts as an answer; without
              either there can still be Teacher's Book notes: offer them, loaded on demand too. */}
          {hasKey(exercise) ? (
            <button type="button" className="btn btn-soft" aria-expanded={open} onClick={() => setOpen(!open)}>
              <Icon name="eye" size={20} />
              {open ? "Hide answer" : "Show answer"}
            </button>
          ) : (
            <button type="button" className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>
              <Icon name="text" size={20} />
              {open ? "Hide notes" : "Notes"}
            </button>
          )}
        </span>
      </div>
      {open && <AnswerPanel id={exercise.id} mode={hasKey(exercise) ? "answer" : "notes"} />}
    </li>
  );
}

type ExercisesProps = { sections: Section[]; onPlayTrack: PlayTrack; emptyText: string; pageHref?: PageHref };

export function Exercises({ sections, onPlayTrack, emptyText, pageHref }: ExercisesProps) {
  const filled = sections.filter((s) => s.exercises.length > 0);
  if (filled.length === 0) return <p className="muted">{emptyText}</p>;

  return (
    <>
      {filled.map((section, i) => (
        <section key={i} className="unit-section">
          <h3>{section.title}</h3>
          <ul className="exercise-list">
            {section.exercises.map((exercise) => (
              <ExerciseItem key={exercise.id} exercise={exercise} onPlayTrack={onPlayTrack} pageHref={pageHref} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

/** "The answers are in the audioscript of track 1.3.": the answer is that track's transcript. */
export function audioscriptTracks(note: string | null): string[] {
  if (!note || !/audioscript/i.test(note)) return [];
  return [...new Set(note.match(/\b\d+\.\d+\b/g) ?? [])];
}

/** Transcript shown in place of the answer; loaded only when the teacher opens it. */
export function TranscriptAnswer({ bookId, trackId }: { bookId: string; trackId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="transcript-answer">
      <button type="button" className="btn btn-soft" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="text" size={20} />
        {open ? `Hide transcript ${trackId}` : `Open transcript ${trackId}`}
      </button>
      {open && <TranscriptText bookId={bookId} trackId={trackId} />}
    </div>
  );
}

function TranscriptText({ bookId, trackId }: { bookId: string; trackId: string }) {
  const { data, error, isPending } = useQuery(trackQuery(bookId, trackId));
  if (isPending) return <p className="muted">Loading transcript…</p>;
  if (error) return <p className="error">Could not load track {trackId}: {error.message}</p>;
  return data.transcript ? (
    <div className="transcript">{data.transcript}</div>
  ) : (
    <p className="muted">Track {trackId} has no transcript yet.</p>
  );
}
