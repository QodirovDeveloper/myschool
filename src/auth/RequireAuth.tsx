import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { useSignedIn } from "./session";

export function RequireAuth({ children }: { children: ReactNode }) {
  const signedIn = useSignedIn();
  const location = useLocation();
  if (!signedIn) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}
