import { lazy } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { queryClient } from "./api/queries";
import { RequireAuth } from "./auth/RequireAuth";
import { ErrorBoundary } from "./ErrorBoundary";
import { Layout } from "./Layout";
import { BooksPage } from "./pages/BooksPage";
import { LoginPage } from "./pages/LoginPage";

// Only the login and books pages are in the first download (slow e-board PCs and internet).
// Every other page is its own chunk; Layout prefetches the likely next ones when the PC is idle.
const UnitsPage = lazy(() => import("./pages/UnitsPage").then((m) => ({ default: m.UnitsPage })));
const UnitPage = lazy(() => import("./pages/UnitPage").then((m) => ({ default: m.UnitPage })));
const UnitAnswersPage = lazy(() => import("./pages/UnitAnswersPage").then((m) => ({ default: m.UnitAnswersPage })));
const BookReaderPage = lazy(() => import("./pages/BookReaderPage").then((m) => ({ default: m.BookReaderPage })));
const LessonsIndexPage = lazy(() => import("./pages/LessonsIndexPage").then((m) => ({ default: m.LessonsIndexPage })));
const LessonsPage = lazy(() => import("./pages/LessonsPage").then((m) => ({ default: m.LessonsPage })));
const LessonPage = lazy(() => import("./pages/LessonPage").then((m) => ({ default: m.LessonPage })));
const AdminTeachersPage = lazy(() =>
  import("./pages/AdminTeachersPage").then((m) => ({ default: m.AdminTeachersPage })),
);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              element={
                <RequireAuth>
                  <Layout />
                </RequireAuth>
              }
            >
              <Route index element={<BooksPage />} />
              <Route path="books/:bookId" element={<UnitsPage />} />
              <Route path="books/:bookId/read" element={<BookReaderPage />} />
              <Route path="books/:bookId/units/:unit" element={<UnitPage />} />
              <Route path="books/:bookId/units/:unit/answers" element={<UnitAnswersPage />} />
              <Route path="lessons" element={<LessonsIndexPage />} />
              <Route path="lessons/:level" element={<LessonsPage />} />
              <Route path="lessons/:level/:number" element={<LessonPage />} />
              <Route path="admin/teachers" element={<AdminTeachersPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ErrorBoundary>
    </QueryClientProvider>
  );
}
