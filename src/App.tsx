import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { queryClient } from "./api/queries";
import { RequireAuth } from "./auth/RequireAuth";
import { ErrorBoundary } from "./ErrorBoundary";
import { Layout } from "./Layout";
import { AdminTeachersPage } from "./pages/AdminTeachersPage";
import { BooksPage } from "./pages/BooksPage";
import { LessonPage } from "./pages/LessonPage";
import { LessonsIndexPage } from "./pages/LessonsIndexPage";
import { LessonsPage } from "./pages/LessonsPage";
import { LoginPage } from "./pages/LoginPage";
import { UnitAnswersPage } from "./pages/UnitAnswersPage";
import { UnitPage } from "./pages/UnitPage";
import { UnitsPage } from "./pages/UnitsPage";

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
