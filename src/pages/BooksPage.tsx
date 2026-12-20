import { Link } from "react-router";
import { useBooks } from "../api/queries";
import { LESSON_LEVELS, LEVELS, type Book } from "../api/types";
import { coverUrl } from "../covers";
import { levelName, PART_NAME } from "../format";

function BookCard({ book }: { book: Book }) {
  const cover = coverUrl(book.id);
  return (
    <Link className="book" to={`/books/${book.id}`}>
      {cover ? (
        <img className="cover" src={cover} alt="" width={180} height={252} loading="lazy" decoding="async" />
      ) : (
        <div className="cover cover-placeholder" aria-hidden="true">
          <span>{levelName(book.level)}</span>
          <span>{PART_NAME[book.part]}</span>
        </div>
      )}
      <h3>{book.title}</h3>
      <p className="muted">
        {book.units_count} units
        {book.answers_available && " · answers"}
        {book.transcripts_available && " · transcripts"}
      </p>
    </Link>
  );
}

export function BooksPage() {
  const { data: books, error, isPending, refetch } = useBooks();

  if (isPending) return <p className="muted">Loading books…</p>;
  if (error) {
    return (
      <div className="error-box" role="alert">
        <p>Could not load the books: {error.message}</p>
        <button type="button" className="btn" onClick={() => refetch()}>
          Try again
        </button>
      </div>
    );
  }

  const order = (b: Book) => (b.part === "sb" ? 0 : 1);
  const groups = LEVELS.map((level) => ({
    level,
    books: books.filter((b) => b.level === level).sort((a, b) => order(a) - order(b)),
  })).filter((g) => g.books.length > 0);

  return (
    <>
      <h1>Books</h1>
      {groups.map(({ level, books }) => (
        <section key={level} className="level">
          <div className="level-head">
            <h2>{levelName(level)}</h2>
            {LESSON_LEVELS.includes(level) && (
              <Link className="btn" to={`/lessons/${level}`}>
                Lesson plans
              </Link>
            )}
          </div>
          <div className="book-grid">
            {books.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
