import { QueryClient, queryOptions, useQuery } from "@tanstack/react-query";
import { api, ApiError } from "./client";
import type { Account, Book, BookPages, ExerciseDetail, Me, Track, UnitDetail, UnitSummary, Video } from "./types";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 60 * 1000, // content rarely changes during the day
      gcTime: 60 * 60 * 1000,
      refetchOnWindowFocus: false,
      // Retry only network and server errors, never 4xx.
      retry: (count, error) =>
        count < 2 && (!(error instanceof ApiError) || error.status === 0 || error.status >= 500),
    },
  },
});

const enc = encodeURIComponent;

export const meKey = ["me"] as const;

export const useMe = () => useQuery({ queryKey: meKey, queryFn: () => api<Me>("/auth/me") });

export const useBooks = () =>
  useQuery({ queryKey: ["books"], queryFn: () => api<Book[]>("/books") });

export const unitsQuery = (bookId: string) =>
  queryOptions({
    queryKey: ["books", bookId, "units"],
    queryFn: () => api<UnitSummary[]>(`/books/${enc(bookId)}/units`),
  });

export const useUnits = (bookId: string) => useQuery(unitsQuery(bookId));

export const unitQuery = (bookId: string, unit: number) =>
  queryOptions({
    queryKey: ["books", bookId, "units", unit],
    queryFn: () => api<UnitDetail>(`/books/${enc(bookId)}/units/${unit}`),
    enabled: Number.isInteger(unit) && unit > 0,
  });

export const useUnit = (bookId: string, unit: number) => useQuery(unitQuery(bookId, unit));

/** All exercises of a unit with their answers; also fills the single-exercise cache. */
export const useUnitAnswers = (bookId: string, unit: number) =>
  useQuery({
    queryKey: ["books", bookId, "units", unit, "answers"],
    queryFn: async () => {
      const list = await api<ExerciseDetail[]>(`/books/${enc(bookId)}/units/${unit}/answers`);
      for (const exercise of list) queryClient.setQueryData(["exercises", exercise.id], exercise);
      return list;
    },
    enabled: Number.isInteger(unit) && unit > 0,
  });

export const useExercise = (id: number) =>
  useQuery({ queryKey: ["exercises", id], queryFn: () => api<ExerciseDetail>(`/exercises/${id}`) });

// Signed stream URLs live 2 hours: never keep them longer than ~1.5 hours.
const STREAM_STALE = 60 * 60 * 1000;
const STREAM_GC = 90 * 60 * 1000;

export const trackQuery = (bookId: string, trackId: string) =>
  queryOptions({
    queryKey: ["books", bookId, "tracks", trackId],
    queryFn: () => api<Track>(`/books/${enc(bookId)}/tracks/${enc(trackId)}`),
    staleTime: STREAM_STALE,
    gcTime: STREAM_GC,
  });

export const videoQuery = (videoId: number) =>
  queryOptions({
    queryKey: ["videos", videoId],
    queryFn: () => api<Video>(`/videos/${videoId}`),
    staleTime: STREAM_STALE,
    gcTime: STREAM_GC,
  });

// Page images are signed like stream_url: same cache rules.
export const pagesQuery = (bookId: string) =>
  queryOptions({
    queryKey: ["books", bookId, "pages"],
    queryFn: () => api<BookPages>(`/books/${enc(bookId)}/pages`),
    staleTime: STREAM_STALE,
    gcTime: STREAM_GC,
  });

// Fresh signed URLs, e.g. after the old one expired (media `error` event).
export const freshTrackUrl = async (bookId: string, trackId: string) =>
  (await queryClient.fetchQuery({ ...trackQuery(bookId, trackId), staleTime: 0 })).stream_url;

export const freshVideoUrl = async (videoId: number) =>
  (await queryClient.fetchQuery({ ...videoQuery(videoId), staleTime: 0 })).stream_url;

// Accounts (admin pages). Always refetched when a page opens; kept a few minutes only so that
// going back and forth between Admins and Teachers shows the last list at once meanwhile.
export const accountsKey = ["admin", "users"] as const;

/** The superadmin's filters; an admin always gets only the teachers they added. */
export type AccountFilter = { role?: Account["role"]; created_by?: number };

export const useAccounts = (filter: AccountFilter = {}) =>
  useQuery({
    queryKey: [...accountsKey, filter],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filter.role) params.set("role", filter.role);
      if (filter.created_by !== undefined) params.set("created_by", String(filter.created_by));
      const query = params.toString();
      return api<Account[]>(`/admin/users${query ? `?${query}` : ""}`);
    },
    staleTime: 0,
    gcTime: 5 * 60 * 1000,
  });
