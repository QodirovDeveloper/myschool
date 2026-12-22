import { useRef, useState } from "react";
import { pagesQuery, queryClient } from "../api/queries";
import type { BookPage } from "../api/types";

/**
 * One book page image, filling its `.page-frame`. An expired signed link (403) gets the page
 * list again once (new links); after that, "Try again".
 */
export function PageImage({ page, bookId }: { page: BookPage; bookId: string }) {
  const retried = useRef(false);
  const [failed, setFailed] = useState(false);
  const renew = () => void queryClient.invalidateQueries({ queryKey: pagesQuery(bookId).queryKey });
  return (
    <>
      <img
        key={page.image_url}
        src={page.image_url}
        width={page.width}
        height={page.height}
        alt={page.page !== null ? `Page ${page.page}` : "Book page"}
        decoding="async"
        draggable={false}
        onLoad={() => {
          retried.current = false;
        }}
        onError={() => {
          if (!retried.current) {
            retried.current = true;
            renew();
          } else {
            setFailed(true);
          }
        }}
      />
      {failed && (
        <div className="page-error error-box" role="alert">
          <p>Could not load this page.</p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setFailed(false);
              renew();
            }}
          >
            Try again
          </button>
        </div>
      )}
    </>
  );
}
