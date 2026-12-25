import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useQueries } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { unitsQuery, useBooks } from "../api/queries";
import { ALL_LEVELS, type Book, isKids } from "../api/types";
import { bookPath, levelName, PART_NAME, unitHeading } from "../format";
import { Icon } from "./Icon";

type Result = { key: string; path: string; title: string; detail: string; kind: "book" | "unit" };

const MAX_BOOKS = 4;
const MAX_UNITS = 8;

const normalize = (s: string) => s.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
const PARTS: Book["part"][] = ["sb", "cb", "wb", "tb", "rb"];
const bookOrder = (b: Book) => ALL_LEVELS.indexOf(b.level) * PARTS.length + PARTS.indexOf(b.part);

/** Every word must match: numbers match a unit number exactly ("unit 3" is not "unit 13"). */
function matches(tokens: string[], text: string, unitNumber?: number): boolean {
  return tokens.every((t) => (/^\d+$/.test(t) ? unitNumber === Number(t) : text.includes(t)));
}

/**
 * Find a book or a unit by level, part, unit number or title. Ctrl+K focuses it.
 * Unit lists are fetched only after the first focus (12 small requests, then cached).
 */
export function SearchBox() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [used, setUsed] = useState(false);

  const booksData = useBooks().data;
  const books = useMemo(() => [...(booksData ?? [])].sort((a, b) => bookOrder(a) - bookOrder(b)), [booksData]);
  // Reading books have no units: nothing to fetch for them.
  const unitLists = useQueries({ queries: books.map((b) => ({ ...unitsQuery(b.id), enabled: used && b.units_count > 0 })) });
  const loadingUnits = used && unitLists.some((q) => q.isPending);

  useEffect(() => {
    function onKey(e: globalThis.KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const tokens = normalize(query).split(" ").filter(Boolean);

  const results: Result[] = [];
  if (tokens.length > 0) {
    for (const book of books) {
      if (results.length >= MAX_BOOKS) break;
      const text = normalize(`${book.title} ${levelName(book.level)} ${PART_NAME[book.part]} ${book.part}`);
      if (matches(tokens, text)) {
        results.push({
          key: book.id,
          path: bookPath(book),
          title: book.title,
          detail: book.units_count > 0 && !isKids(book.level) ? `${book.units_count} units` : PART_NAME[book.part],
          kind: "book",
        });
      }
    }
    let units = 0;
    books.forEach((book, i) => {
      for (const unit of unitLists[i]?.data ?? []) {
        if (units >= MAX_UNITS) return;
        const text = normalize(`unit ${unit.title} ${book.title} ${levelName(book.level)} ${PART_NAME[book.part]}`);
        if (matches(tokens, text, unit.number)) {
          units++;
          results.push({
            key: `${book.id}/${unit.number}`,
            path: `/books/${book.id}/units/${unit.number}`,
            title: unitHeading(book, unit.number, unit.title),
            detail: book.title,
            kind: "unit",
          });
        }
      }
    });
  }

  const showList = open && tokens.length > 0;
  const current = Math.min(active, results.length - 1);

  function go(result: Result) {
    navigate(result.path);
    setQuery("");
    setOpen(false);
    inputRef.current?.blur();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (results.length === 0) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((current + step + results.length) % results.length);
    } else if (e.key === "Enter" && results[current]) {
      e.preventDefault();
      go(results[current]);
    } else if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    }
  }

  return (
    <div className="search">
      <label className="search-field">
        <Icon name="search" size={20} />
        <span className="sr-only">Search books and units</span>
        <input
          ref={inputRef}
          type="search"
          value={query}
          placeholder="Find a book or unit…"
          autoComplete="off"
          spellCheck={false}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && results[current] ? `${listId}-${current}` : undefined}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => {
            setUsed(true);
            setOpen(true);
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={handleKeyDown}
        />
        <kbd className="kbd">Ctrl K</kbd>
      </label>

      {showList && (
        <ul className="search-results" id={listId} role="listbox">
          {results.map((result, i) => (
            <li key={result.key} id={`${listId}-${i}`} role="option" aria-selected={i === current}>
              <button
                type="button"
                className={i === current ? "search-row is-active" : "search-row"}
                // Keep the input focused (no blur) until the click lands.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(result)}
              >
                <span className="search-icon">
                  <Icon name={result.kind === "book" ? "book" : "layers"} size={20} />
                </span>
                <span className="search-text">
                  <strong>{result.title}</strong>
                  <span>{result.detail}</span>
                </span>
              </button>
            </li>
          ))}
          {loadingUnits && <li className="search-empty">Searching units…</li>}
          {!loadingUnits && results.length === 0 && <li className="search-empty">Nothing found.</li>}
        </ul>
      )}
    </div>
  );
}
