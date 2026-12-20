import { QueryClient, queryOptions, useQuery } from "@tanstack/react-query";
import { api, ApiError } from "./client";
import { LESSON_LEVELS, type Book, type BookPages, type ExerciseDetail, type Lesson, type LessonSummary, type Level, type Me, type Teacher, type Track, type UnitDetail, type UnitSummary, type Video } from "./types";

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

export const useMe = () =>
  useQuery({ queryKey: ["me"], queryFn: () => api<Me>("/auth/me") });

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

export const useLessons = (level: string) =>
  useQuery({
    queryKey: ["courses", level, "lessons"],
    queryFn: () => api<LessonSummary[]>(`/courses/${enc(level)}/lessons`),
    enabled: LESSON_LEVELS.includes(level as Level),
  });

export const useLesson = (level: string, number: number) =>
  useQuery({
    queryKey: ["courses", level, "lessons", number],
    queryFn: () => api<Lesson>(`/courses/${enc(level)}/lessons/${number}`),
    enabled: LESSON_LEVELS.includes(level as Level) && Number.isInteger(number) && number > 0,
  });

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

// Admin data must be fresh: no long cache.
export const teachersKey = ["admin", "teachers"] as const;

export const useTeachers = () =>
  useQuery({ queryKey: teachersKey, queryFn: () => api<Teacher[]>("/admin/teachers"), staleTime: 0, gcTime: 0 });
