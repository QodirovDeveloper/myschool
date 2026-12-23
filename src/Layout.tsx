import { Suspense, useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router";
import { useMe } from "./api/queries";
import type { Role } from "./api/types";
import { signOut } from "./auth/session";
import { ErrorBoundary } from "./ErrorBoundary";
import { Icon, type IconName } from "./ui/Icon";
import { Logo } from "./ui/Logo";
import { SearchBox } from "./ui/SearchBox";

type MenuLink = { to: string; label: string; icon: IconName };

// The admin menu by role (docs/FRONTEND_TASKS_4.uz.md §3); everyone also has Profile.
const ADMIN_MENU: Record<Role, MenuLink[]> = {
  superadmin: [
    { to: "/admin/admins", label: "Admins", icon: "shield" },
    { to: "/admin/teachers", label: "Teachers", icon: "users" },
  ],
  admin: [{ to: "/admin/teachers", label: "My teachers", icon: "users" }],
  teacher: [],
};

const PROFILE: MenuLink = { to: "/profile", label: "Profile", icon: "user" };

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

  const adminMenu = (me.data && ADMIN_MENU[me.data.role]) ?? [];

  return (
    <>
      {!reading && (
        <header className="topnav">
          <Link to="/" className="topnav-logo" aria-label="MySchool: all levels">
            <Logo tone="dark" size={32} />
          </Link>
          <nav className="topnav-actions" aria-label="Main">
            {adminMenu.map((link) => (
              <MenuPill key={link.to} link={link} active={pathname.startsWith(link.to)} />
            ))}
            <SearchBox />
            <FullscreenButton />
            <MenuPill link={PROFILE} active={pathname === PROFILE.to} />
            {/* Logout stays on screen on every page: e-board PCs are shared. The labels hide on
                narrow screens, so the pills are named for screen readers too. */}
            <button
              type="button"
              className="nav-pill nav-tail"
              onClick={() => void signOut()}
              aria-label="Log out"
              title={me.data?.full_name || me.data?.username}
            >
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

function MenuPill({ link, active }: { link: MenuLink; active: boolean }) {
  return (
    <Link
      to={link.to}
      className={active ? "nav-pill is-active" : "nav-pill"}
      aria-label={link.label}
      aria-current={active ? "page" : undefined}
      title={link.label}
    >
      <Icon name={link.icon} size={18} />
      <span className="topnav-label">{link.label}</span>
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
    <button type="button" className="nav-pill nav-pill-icon nav-tail" onClick={toggle} aria-label={label} title={label}>
      <Icon name={on ? "minimize" : "maximize"} size={18} />
    </button>
  );
}
