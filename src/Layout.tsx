import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { logout } from "./api/client";
import { queryClient, useMe } from "./api/queries";
import { ErrorBoundary } from "./ErrorBoundary";

export function Layout() {
  const me = useMe();
  const { pathname } = useLocation();

  async function handleLogout() {
    await logout();
    queryClient.clear();
  }

  return (
    <>
      <header className="topbar">
        <Link className="brand" to="/">
          MySchool Headway
        </Link>
        {me.data?.role === "admin" && (
          <NavLink className="btn" to="/admin/teachers">
            Teachers
          </NavLink>
        )}
        <span className="user">{me.data?.full_name || me.data?.username}</span>
        <FullscreenButton />
        <button type="button" className="btn btn-logout" onClick={handleLogout}>
          Log out
        </button>
      </header>
      <main className="page">
        {/* Keyed by page: a crash on one page doesn't stick after navigating away. */}
        <ErrorBoundary key={pathname}>
          <Outlet />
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

  return (
    <button type="button" className="btn" onClick={toggle}>
      {on ? "Exit full screen" : "Full screen"}
    </button>
  );
}
