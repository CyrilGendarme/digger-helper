/** HTTP helpers shared by the services that call Discogs and YouTube from the phone. */

import { t } from '../i18n';

export const REQUEST_TIMEOUT_MS = 15_000;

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

/** A non-2xx answer. `status` lets callers explain 401s and rate limits. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

/**
 * GET (or other) JSON with a timeout. `label` names the service in errors:
 * "Discogs timed out", "Discogs failed (429)".
 */
export async function getJson<T>(
  url: string,
  label: string,
  init: RequestInit = {},
  timeoutMs: number = REQUEST_TIMEOUT_MS,
): Promise<T> {
  let response: Response;
  try {
    response = await fetchWithTimeout(url, init, timeoutMs);
  } catch (e: unknown) {
    if (isAbortError(e)) {
      if (init.signal?.aborted) throw e;
      throw new Error(t('error.timedOut', { service: label }));
    }
    throw new Error(t('error.unreachable', { service: label }));
  }
  if (!response.ok) {
    throw new HttpError(response.status, t('error.failed', { service: label, status: response.status }));
  }
  return (await response.json()) as T;
}
