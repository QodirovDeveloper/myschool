import { useSyncExternalStore } from "react";
import { hasSession, logout, subscribeSession } from "../api/client";
import { queryClient } from "../api/queries";

/** True while the teacher is logged in (a refresh token is stored). */
export const useSignedIn = (): boolean => useSyncExternalStore(subscribeSession, hasSession);

/** Logs out and forgets every cached answer: the next teacher on this shared PC starts clean. */
export async function signOut(): Promise<void> {
  await logout();
  queryClient.clear();
}
