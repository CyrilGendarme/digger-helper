import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

import { store } from '../store';
import { login, logout, restored } from '../store/slices/authSlice';

const FALLBACK_API_ORIGIN = 'http://localhost:8000';
const REQUEST_TIMEOUT_MS = 60_000;
const TOKEN_STORAGE_KEY = 'auth_token';

function normalizeApiBaseUrl(value: string): string {
  const withoutTrailingSlash = value.trim().replace(/\/+$/, '');

  if (/\/api\/v1$/i.test(withoutTrailingSlash)) {
    return withoutTrailingSlash;
  }

  return `${withoutTrailingSlash}/api/v1`;
}

/**
 * Origin of the Expo dev server the app was loaded from, e.g.
 * "http://192.168.1.42:8081" (LAN) or "https://abc-8081.exp.direct" (tunnel).
 * The dev server proxies /api/* to the backend (see metro.config.js), so this
 * address works wherever the bundle itself could be downloaded.
 */
export function devServerOrigin(hostUri: string | null | undefined): string | null {
  const host = (hostUri ?? '').trim().replace(/^[a-z]+:\/\//i, '').split('/')[0];
  if (!host) {
    return null;
  }
  // Tunnels are served on the default HTTPS port, so their hostUri has no port;
  // a LAN dev server always shows its port (8081 by default).
  return /:\d+$/.test(host) ? `http://${host}` : `https://${host}`;
}

export function resolveApiBaseUrl(explicitUrl: string | undefined, hostUri: string | null | undefined): string {
  if (explicitUrl && explicitUrl.trim()) {
    return normalizeApiBaseUrl(explicitUrl);
  }
  return normalizeApiBaseUrl(devServerOrigin(hostUri) ?? FALLBACK_API_ORIGIN);
}

export const API_BASE_URL = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL, Constants.expoConfig?.hostUri);

export function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

let _token: string | null = null;

export function setAuthToken(token: string | null): void {
  _token = token;
}

export function getAuthHeaders(): Record<string, string> {
  return _token ? { Authorization: `Bearer ${_token}` } : {};
}

/** Seconds-since-epoch `exp` claim of a JWT, or null if it can't be read. */
export function tokenExpiry(token: string): number | null {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const exp = JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, '='))).exp;
    return typeof exp === 'number' ? exp : null;
  } catch {
    return null;
  }
}

// ── Session: in-memory token + device keychain + Redux auth state ───────────

/** Called after a successful login: remember the token across app launches. */
export async function startSession(token: string): Promise<void> {
  setAuthToken(token);
  store.dispatch(login(token));
  try {
    await SecureStore.setItemAsync(TOKEN_STORAGE_KEY, token);
  } catch {
    // Persisting is best-effort; the session still works until the app closes.
  }
}

export async function endSession(): Promise<void> {
  setAuthToken(null);
  store.dispatch(logout());
  try {
    await SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY);
  } catch {
    // Nothing else to do — the in-memory session is already cleared.
  }
}

/** At startup: reuse a stored token unless it has expired. */
export async function restoreSession(): Promise<void> {
  let token: string | null = null;
  try {
    token = await SecureStore.getItemAsync(TOKEN_STORAGE_KEY);
  } catch {
    token = null;
  }
  const exp = token ? tokenExpiry(token) : null;
  if (token && exp !== null && exp * 1000 > Date.now()) {
    setAuthToken(token);
    store.dispatch(restored(token));
    return;
  }
  store.dispatch(restored(null));
  if (token) {
    try {
      await SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY);
    } catch {
      // Expired token left behind is harmless — it is re-checked on next launch.
    }
  }
}

/** `fetch` that aborts (rejecting with an AbortError) after `timeoutMs`. */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs: number = REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const callerSignal = init.signal;
  const abortFromCaller = () => controller.abort();
  callerSignal?.addEventListener('abort', abortFromCaller, { once: true });
  if (callerSignal?.aborted) abortFromCaller();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener('abort', abortFromCaller);
  }
}

export function isAbortError(e: unknown): boolean {
  return e instanceof Error && e.name === 'AbortError';
}

/**
 * Human-readable detail from an error body: FastAPI's `{"detail": "..."}` when
 * present (validation errors carry a list of `{msg}`), otherwise the raw text.
 */
export function errorDetail(body: string): string {
  try {
    const detail = JSON.parse(body)?.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
      const msgs = detail.map((d) => d?.msg).filter((m): m is string => typeof m === 'string');
      if (msgs.length) return msgs.join('; ');
    }
  } catch {
    // Not JSON — use the text as is.
  }
  return body;
}

/**
 * Authenticated JSON request with a timeout. Throws `${label} failed (status): detail`
 * on non-2xx responses; a 401 also ends the session so the user lands back on the
 * passcode screen instead of seeing repeated errors with an expired token.
 */
export async function apiRequest<T>(path: string, label: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetchWithTimeout(buildApiUrl(path), {
      ...init,
      headers: { ...getAuthHeaders(), ...init.headers },
    });
  } catch (e: unknown) {
    if (isAbortError(e)) {
      if (init.signal?.aborted) throw e;
      throw new Error(`${label} timed out. Check the backend is reachable.`);
    }
    throw e;
  }
  if (!response.ok) {
    if (response.status === 401) {
      await endSession();
    }
    const detail = errorDetail(await response.text());
    throw new Error(`${label} failed (${response.status}): ${detail}`);
  }
  return (await response.json()) as T;
}
