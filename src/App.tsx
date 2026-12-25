import { lazy } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { queryClient } from "./api/queries";
import { RequireAuth } from "./auth/RequireAuth";
import { ErrorBoundary } from "./ErrorBoundary";
import { Layout } from "./Layout";
import { BooksPage, KidsPage } from "./pages/BooksPage";
import { LoginPage } from "./pages/LoginPage";

// Only the login and books pages (Headway and Kids) are in the first download (slow e-board PCs and internet).
// Every other page is its own chunk; Layout prefetches the likely next ones when the PC is idle.
const UnitsPage = lazy(() => import("./pages/UnitsPage").then((m) => ({ default: m.UnitsPage })));
const UnitPage = lazy(() => import("./pages/UnitPage").then((m) => ({ default: m.UnitPage })));
const UnitAnswersPage = lazy(() => import("./pages/UnitAnswersPage").then((m) => ({ default: m.UnitAnswersPage })));
const BookReaderPage = lazy(() => import("./pages/BookReaderPage").then((m) => ({ default: m.BookReaderPage })));
const AdminsPage = lazy(() => import("./pages/AdminsPage").then((m) => ({ default: m.AdminsPage })));
const TeachersPage = lazy(() => import("./pages/TeachersPage").then((m) => ({ default: m.TeachersPage })));
const ProfilePage = lazy(() => import("./pages/ProfilePage").then((m) => ({ default: m.ProfilePage })));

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
              <Route path="kids" element={<KidsPage />} />
              <Route path="books/:bookId" element={<UnitsPage />} />
              <Route path="books/:bookId/read" element={<BookReaderPage />} />
              <Route path="books/:bookId/units/:unit" element={<UnitPage />} />
              <Route path="books/:bookId/units/:unit/answers" element={<UnitAnswersPage />} />
              <Route path="admin/admins" element={<AdminsPage />} />
              <Route path="admin/teachers" element={<TeachersPage />} />
              <Route path="profile" element={<ProfilePage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ErrorBoundary>
    </QueryClientProvider>
  );
}
