import { Suspense, useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router";
import { logout } from "./api/client";
import { queryClient, useMe } from "./api/queries";
import { ErrorBoundary } from "./ErrorBoundary";
import { Icon } from "./ui/Icon";
import { Logo } from "./ui/Logo";
import { SearchBox } from "./ui/SearchBox";

export function Layout() {
  const me = useMe();
  const { pathname } = useLocation();
  // The book reader has its own compact header (more room for the pages).
  const reading = /^\/books\/[^/]+\/read$/.test(pathname);

  // After the first screen: fetch the pages teachers open next, when the PC is idle.
  useEffect(() => {
    const load = () => {
      void import("./pages/UnitsPage");
      void import("./pages/BookReaderPage");
    };
    // Older e-board browsers may lack requestIdleCallback.
    const w = window as Window & { requestIdleCallback?: Window["requestIdleCallback"] };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(load, { timeout: 5000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(load, 2000);
    return () => clearTimeout(id);
  }, []);

  async function handleLogout() {
    await logout();
    queryClient.clear();
  }

  const isActive = (prefix: string) => (prefix === "/" ? pathname === "/" || pathname.startsWith("/books") : pathname.startsWith(prefix));

  return (
    <>
      {!reading && (
        <header className="topnav">
          <Link to="/" className="topnav-logo" aria-label="MySchool: all levels">
            <Logo tone="dark" size={36} />
          </Link>
          <nav className="topnav-actions" aria-label="Main">
            <Link to="/lessons" className={isActive("/lessons") ? "nav-pill is-active" : "nav-pill"}>
              <Icon name="calendar" size={18} />
              <span className="topnav-label">Lesson plans</span>
            </Link>
            {me.data?.role === "admin" && (
              <Link to="/admin/teachers" className={isActive("/admin") ? "nav-pill is-active" : "nav-pill"}>
                <Icon name="users" size={18} />
                <span className="topnav-label">Teachers</span>
              </Link>
            )}
            <SearchBox />
            <FullscreenButton />
            {/* Logout stays on screen on every page: e-board PCs are shared. */}
            <button type="button" className="nav-pill" onClick={handleLogout} title={me.data?.full_name || me.data?.username}>
              <Icon name="logout" size={18} />
              <span className="topnav-label">Log out</span>
            </button>
          </nav>
        </header>
      )}
      <main className={reading ? "page-reader" : "page"}>
        {/* Keyed by page: a crash on one page doesn't stick after navigating away. */}
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<p className="page-loading">Loading…</p>}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
    </>
  );
}

/** Classroom mode: hide the browser's bars on the e-board. */
function FullscreenButton() {
  const [on, setOn] = useState(() => document.fullscreenElement !== null);

  useEffect(() => {
    const sync = () => setOn(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  if (!document.fullscreenEnabled) return null;

  function toggle() {
    const request = on ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    request.catch(() => {});
  }

  const label = on ? "Exit full screen" : "Full screen";
  return (
    <button type="button" className="nav-pill nav-pill-icon" onClick={toggle} aria-label={label} title={label}>
      <Icon name={on ? "minimize" : "maximize"} size={18} />
    </button>
  );
}
