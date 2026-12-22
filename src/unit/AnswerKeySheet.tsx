import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { pagesQuery } from "../api/queries";
import type { PageRange } from "../api/types";
import { Icon } from "../ui/Icon";
import { PageImage } from "./PageImage";

type Props = { bookId: string; unit: number; pages: PageRange; onClose: () => void };

/**
 * A Workbook unit's answers: the Answer key pages from the back of the book (images, so
 * nothing is misread), over the page the teacher is on. "Open in the book" shows them in the
 * reader, with zoom.
 */
export function AnswerKeySheet({ bookId, unit, pages: [from, to], onClose }: Props) {
  const { data, error, isPending, refetch } = useQuery(pagesQuery(bookId));
  const shown = data?.pages.filter((p) => p.page !== null && p.page >= from && p.page <= to) ?? [];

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

  return (
    <div className="sheet-layer">
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet sheet-wide" role="dialog" aria-modal="true" aria-labelledby="key-pages-title">
        <header className="sheet-head">
          <div className="sheet-head-text">
            <p className="sheet-kicker">
              <Icon name="check" size={16} />
              Answer key
            </p>
            <h2 id="key-pages-title">Unit {unit} answers</h2>
            <p className="muted">
              {from === to ? `Page ${from}` : `Pages ${from}–${to}`} · other units' answers can be on the same page
            </p>
          </div>
          <Link className="btn icon-narrow" to={`/books/${bookId}/read?page=${from}`} onClick={onClose} aria-label="Open in the book">
            <Icon name="book" size={18} />
            <span>Open in the book</span>
          </Link>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </header>
        <div className="sheet-body">
          {isPending ? (
            <p className="muted">Loading…</p>
          ) : error ? (
            <div className="error-box" role="alert">
              <p>Could not load the pages: {error.message}</p>
              <button type="button" className="btn" onClick={() => refetch()}>
                Try again
              </button>
            </div>
          ) : shown.length === 0 ? (
            <p className="muted">The Answer key pages are not in this book's page images.</p>
          ) : (
            shown.map((p) => (
              <div key={p.index} className="page-frame" style={{ aspectRatio: `${p.width} / ${p.height}` }}>
                <PageImage page={p} bookId={bookId} />
                <span className="page-badge">p. {p.page}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
