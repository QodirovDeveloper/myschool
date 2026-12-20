import { useEffect, useState } from "react";
import { useExercise } from "../api/queries";
import { Icon } from "../ui/Icon";
import { audioscriptTracks, TranscriptAnswer } from "./Exercises";

type Props = { exerciseId: number; title: string; onClose: () => void };

/**
 * The answer key over the book page. Each answer stays hidden until the teacher taps it,
 * so answers can be checked one by one with the class; "Show all" opens them together.
 */
export function AnswerSheet({ exerciseId, title, onClose }: Props) {
  const { data, error, isPending, refetch } = useExercise(exerciseId);
  const [shown, setShown] = useState<ReadonlySet<number>>(new Set());

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const answers = data?.answers ?? [];
  const allShown = answers.length > 0 && answers.every((_, i) => shown.has(i));
  const toggle = (i: number) =>
    setShown((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  return (
    <div className="sheet-layer">
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <header className="sheet-head">
          <div className="sheet-head-text">
            <p className="sheet-kicker">
              <Icon name="check" size={16} />
              Answer key
            </p>
            <h2 id="sheet-title">{title}</h2>
            {data?.page != null && <p className="muted">Page {data.page}</p>}
          </div>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </header>

        <div className="sheet-body">
          {isPending ? (
            <p className="muted">Loading…</p>
          ) : error ? (
            <div className="error-box" role="alert">
              <p>Could not load the answers: {error.message}</p>
              <button type="button" className="btn" onClick={() => refetch()}>
                Try again
              </button>
            </div>
          ) : (
            <>
              {answers.length > 0 && (
                <ul className="key-list">
                  {answers.map((a, i) => (
                    <li key={i}>
                      <button
                        type="button"
                        className={shown.has(i) ? "key-row is-shown" : "key-row"}
                        onClick={() => toggle(i)}
                        aria-pressed={shown.has(i)}
                      >
                        {a.item !== null && <span className="answer-item">{a.item}</span>}
                        <span className="key-text">{a.text}</span>
                        <Icon name={shown.has(i) ? "eyeOff" : "eye"} size={20} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {data.note && <p className="answer-note">{data.note}</p>}
              {audioscriptTracks(data.note).map((trackId) => (
                <TranscriptAnswer key={trackId} bookId={data.book_id} trackId={trackId} />
              ))}
              {answers.length === 0 && !data.note && <p className="muted">No written answer for this exercise.</p>}
              {data.instruction && (
                <details className="teacher-notes">
                  <summary>Teacher's notes</summary>
                  <p>{data.instruction}</p>
                </details>
              )}
            </>
          )}
        </div>

        {answers.length > 0 && (
          <footer className="sheet-foot">
            <button
              type="button"
              className="btn btn-mint btn-block"
              onClick={() => setShown(allShown ? new Set() : new Set(answers.map((_, i) => i)))}
            >
              <Icon name={allShown ? "eyeOff" : "eye"} size={20} />
              {allShown ? "Hide all" : "Show all"}
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}
