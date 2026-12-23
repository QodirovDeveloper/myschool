// API client: auth tokens, single-flight refresh and error handling.
// Shared e-board PCs: the access token lives in memory only, the refresh token in
// sessionStorage (gone when the browser closes).

export const API_URL: string =
  import.meta.env.VITE_API_URL ?? "https://api.myschool.memortech.uz/api/v1";

const REFRESH_KEY = "refresh_token";

/** Error from the API (`{ error: { code, message } }`) or from the network (status 0). */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

type Tokens = { access_token: string; refresh_token: string };

let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;

// --- Session state, readable from React with useSyncExternalStore ---

const listeners = new Set<() => void>();

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True while a refresh token is stored; the access token can always be renewed from it. */
export function hasSession(): boolean {
  return sessionStorage.getItem(REFRESH_KEY) !== null;
}

function notify() {
  listeners.forEach((listener) => listener());
}

function saveTokens(tokens: Tokens) {
  const wasSignedIn = hasSession();
  accessToken = tokens.access_token;
  sessionStorage.setItem(REFRESH_KEY, tokens.refresh_token);
  if (!wasSignedIn) notify();
}

function clearTokens() {
  const wasSignedIn = hasSession();
  accessToken = null;
  sessionStorage.removeItem(REFRESH_KEY);
  if (wasSignedIn) notify();
}

// --- Low-level fetch ---

async function send(path: string, init: RequestInit, token: string | null): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);
  try {
    return await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, "network_error", "Cannot reach the server. Check the internet connection.");
  }
}

async function toError(res: Response): Promise<ApiError> {
  const body = await res.json().catch(() => null);
  const error = body?.error;
  return new ApiError(
    res.status,
    typeof error?.code === "string" ? error.code : "http_error",
    typeof error?.message === "string" ? error.message : `HTTP ${res.status}`,
  );
}

// --- Auth ---

export async function login(username: string, password: string): Promise<void> {
  const res = await send("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  }, null);
  if (!res.ok) throw await toError(res);
  saveTokens(await res.json());
}

/**
 * Refresh tokens are single-use: two parallel refreshes would log the teacher out,
 * so every caller shares the one refresh in flight.
 * Resolves false when the session is gone; throws ApiError on network or server failure
 * (the refresh token is kept then, so a later retry can still work).
 */
function refreshOnce(): Promise<boolean> {
  refreshing ??= (async () => {
    const refresh_token = sessionStorage.getItem(REFRESH_KEY);
    if (!refresh_token) return false;
    const res = await send("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refresh_token }),
    }, null);
    // A server error says nothing about the token: keep it and let the caller retry later.
    if (res.status >= 500) throw await toError(res);
    if (!res.ok) {
      clearTokens();
      return false;
    }
    saveTokens(await res.json());
    return true;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/** Ends the session on the server (best effort) and always forgets both tokens. */
export async function logout(): Promise<void> {
  const refresh_token = sessionStorage.getItem(REFRESH_KEY);
  const token = accessToken;
  clearTokens();
  if (!refresh_token) return;
  try {
    await send("/auth/logout", {
      method: "POST",
      body: JSON.stringify({ refresh_token }),
      keepalive: true,
    }, token);
  } catch {
    // Tokens are already forgotten locally; nothing else to do.
  }
}

// --- Authorized requests ---

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  // After a page reload only the refresh token is left: renew the access token first.
  if (!accessToken && !(await refreshOnce())) {
    throw new ApiError(401, "unauthorized", "Your session has ended. Please log in again.");
  }

  const usedToken = accessToken;
  let res = await send(path, init, usedToken);

  if (res.status === 401) {
    // Another request may have refreshed already while this one was in flight.
    const renewed = accessToken !== usedToken || (await refreshOnce());
    if (renewed) res = await send(path, init, accessToken);
    if (res.status === 401) clearTokens();
  }

  if (!res.ok) throw await toError(res);
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/**
 * Changes the user's own password (profile page). The server ends every other session and
 * answers with a new token pair, which replaces ours so this tab stays signed in.
 * 400: the current password is wrong; 429: too many attempts.
 */
export async function changePassword(current_password: string, new_password: string): Promise<void> {
  saveTokens(
    await api<Tokens>("/auth/me/password", {
      method: "POST",
      body: JSON.stringify({ current_password, new_password }),
    }),
  );
}
