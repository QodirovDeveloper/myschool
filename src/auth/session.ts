import { useSyncExternalStore } from "react";
import { hasSession, subscribeSession } from "../api/client";

/** True while the teacher is logged in (a refresh token is stored). */
export const useSignedIn = (): boolean => useSyncExternalStore(subscribeSession, hasSession);
