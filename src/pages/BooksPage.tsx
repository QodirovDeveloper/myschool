import type { ReactNode } from "react";
import { Link } from "react-router";
import { useBooks } from "../api/queries";
import { LEVELS, type Book } from "../api/types";
import { coverUrl, readingCoverUrl } from "../covers";
import { levelName } from "../format";
import { Cover } from "../ui/Cover";
import { Icon, type IconName } from "../ui/Icon";

type ShelfProps = {
  id: string;
  icon: IconName;
  title: string;
  subtitle: string;
  soon?: boolean;
  children: ReactNode;
};

/** One row of the shelf: label on the left, covers in level order (columns line up across rows). */
function Shelf({ id, icon, title, subtitle, soon, children }: ShelfProps) {
  return (
    <section className="shelf" aria-labelledby={id}>
      <div className="shelf-label">
        <span className="shelf-icon">
          <Icon name={icon} size={30} />
        </span>
        <div>
          <h2 id={id}>
            {title}
            {soon && <span className="soon soon-light">Soon</span>}
          </h2>
          <p>{subtitle}</p>
        </div>
      </div>
      <div className="shelf-books">{children}</div>
    </section>
  );
}

function BookLink({ book }: { book: Book }) {
  return (
    <Link className="cover-link" to={`/books/${book.id}`} title={book.title}>
      <Cover src={coverUrl(book.id)} level={book.level} part={book.part} />
    </Link>
  );
}

export function BooksPage() {
  const { data: books, error, isPending, refetch } = useBooks();

  const byPart = (part: Book["part"]) =>
    LEVELS.map((level) => books?.find((b) => b.level === level && b.part === part) ?? null);

  return (
    <>
      <header className="page-head">
        <p className="eyebrow">
          <span className="dot" />
          English books
        </p>
        <h1 className="display">
          Select <span className="accent">Book</span>
        </h1>
        <p className="lead">Choose a book to open its units, audio, video and answers.</p>
      </header>

      {isPending ? (
        <p className="muted">Loading books…</p>
      ) : error ? (
        <div className="error-box" role="alert">
          <p>Could not load the books: {error.message}</p>
          <button type="button" className="btn" onClick={() => refetch()}>
            Try again
          </button>
        </div>
      ) : (
        <>
          <Shelf id="shelf-sb" icon="book" title="Student's Book" subtitle="Learn with confidence">
            {byPart("sb").map((book, i) =>
              book ? <BookLink key={book.id} book={book} /> : <span key={i} className="cover-slot" />,
            )}
          </Shelf>
          <Shelf id="shelf-wb" icon="pencil" title="Workbook" subtitle="Practice more effectively">
            {byPart("wb").map((book, i) =>
              book ? <BookLink key={book.id} book={book} /> : <span key={i} className="cover-slot" />,
            )}
          </Shelf>
          {/* Not in the API yet: covers only, not clickable. */}
          <Shelf id="shelf-reading" icon="layers" title="My Reading Book" subtitle="Read and enjoy" soon>
            {LEVELS.map((level) => {
              const src = readingCoverUrl(level);
              return src ? (
                <span key={level} className="cover-link is-soon" title={`My Reading Book ${levelName(level)}: coming soon`}>
                  <Cover src={src} level={level} part="reading" />
                </span>
              ) : (
                <span key={level} className="cover-slot" />
              );
            })}
          </Shelf>
        </>
      )}
    </>
  );
}
