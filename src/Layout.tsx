import { Suspense, useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router";
import { logout } from "./api/client";
import { queryClient, useMe } from "./api/queries";
import { ErrorBoundary } from "./ErrorBoundary";
import { Icon, type IconName } from "./ui/Icon";
import { Logo } from "./ui/Logo";
import { SearchBox } from "./ui/SearchBox";

export function Layout() {
  const me = useMe();
  const { pathname } = useLocation();
  const name = me.data?.full_name || me.data?.username || "";

  // After the first screen: fetch the pages teachers open next, when the PC is idle.
  useEffect(() => {
    const load = () => {
      void import("./pages/UnitsPage");
      void import("./pages/UnitPage");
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

  return (
    <div className="app">
      <aside className="sidebar">
        <Link to="/" className="sidebar-logo" aria-label="MySchool: select a book">
          <Logo tone="light" />
        </Link>

        <nav className="side-nav" aria-label="Main">
          <SideLink to="/" icon="home" label="Select Book" active={pathname === "/" || pathname.startsWith("/books")} />
          <SideLink to="/lessons" icon="calendar" label="Lesson plans" active={pathname.startsWith("/lessons")} />
          {me.data?.role === "admin" && (
            <SideLink to="/admin/teachers" icon="users" label="Teachers" active={pathname.startsWith("/admin")} />
          )}
          <span className="side-link is-disabled" aria-disabled="true" title="Tests are not in the system yet">
            <Icon name="clipboard" />
            <span className="side-label">Tests</span>
            <span className="soon">Soon</span>
          </span>
        </nav>

        {/* Logout stays on screen on every page: e-board PCs are shared. */}
        <div className="side-bottom">
          {name && (
            <div className="side-user" title={name}>
              <span className="avatar" aria-hidden="true">
                {name.trim()[0]?.toUpperCase()}
              </span>
              <span className="side-user-text">
                <strong>{name}</strong>
                <span>{me.data?.role === "admin" ? "Administrator" : "Teacher"}</span>
              </span>
            </div>
          )}
          <FullscreenButton />
          <button type="button" className="side-btn" onClick={handleLogout} aria-label="Log out">
            <Icon name="logout" />
            <span className="side-label">Log out</span>
          </button>
        </div>
      </aside>

      <div className="content">
        <header className="content-top">
          <div className="segmented" role="group" aria-label="Book series">
            <Link to="/" className="segment is-active" aria-current="true">
              <Icon name="users" size={20} />
              Students
            </Link>
            <span className="segment is-disabled" aria-disabled="true" title="Kids books are not in the system yet">
              <Icon name="cap" size={20} />
              Kids
              <span className="soon">Soon</span>
            </span>
          </div>
          <SearchBox />
        </header>
        <main className="page">
          {/* Keyed by page: a crash on one page doesn't stick after navigating away. */}
          <ErrorBoundary key={pathname}>
            <Suspense fallback={<p className="muted">Loading…</p>}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}

function SideLink({ to, icon, label, active }: { to: string; icon: IconName; label: string; active: boolean }) {
  return (
    <Link
      to={to}
      className={active ? "side-link is-active" : "side-link"}
      aria-current={active ? "page" : undefined}
      aria-label={label}
    >
      <Icon name={icon} />
      <span className="side-label">{label}</span>
    </Link>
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
    <button type="button" className="side-btn" onClick={toggle} aria-label={label}>
      <Icon name={on ? "minimize" : "maximize"} />
      <span className="side-label">{label}</span>
    </button>
  );
}
