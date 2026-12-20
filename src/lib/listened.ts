import { useSyncExternalStore } from "react";

// Tracks the teacher has played, per book (like headway-4th's "listened" marks), in localStorage.
const key = (bookId: string) => `listened:${bookId}`;
const cache = new Map<string, ReadonlySet<string>>();
const listeners = new Set<() => void>();

function read(bookId: string): ReadonlySet<string> {
  let set = cache.get(bookId);
  if (!set) {
    try {
      set = new Set<string>(JSON.parse(localStorage.getItem(key(bookId)) ?? "[]"));
    } catch {
      set = new Set<string>();
    }
    cache.set(bookId, set);
  }
  return set;
}

export function markListened(bookId: string, trackId: string) {
  const old = read(bookId);
  if (old.has(trackId)) return;
  const next = new Set(old).add(trackId);
  cache.set(bookId, next);
  try {
    localStorage.setItem(key(bookId), JSON.stringify([...next]));
  } catch {
    // Storage full or blocked: the marks just aren't kept.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Played track ids of a book; re-renders when one is added. */
export const useListened = (bookId: string) => useSyncExternalStore(subscribe, () => read(bookId));
