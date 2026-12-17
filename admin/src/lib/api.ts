import { serverErrorAr } from '../locales/serverErrors.ar';
import { ar } from '../locales/ar';
import { en } from '../locales/en';

/** All calls go to /api, which Vite (dev) and the reverse proxy (production) forward to the .NET API. */
export class ApiError extends Error {
  readonly status: number;
  readonly missing?: string[];
  /** The whole problem body, for endpoints that add their own members (e.g. a publish 409's `clashes`). */
  readonly problem: Record<string, unknown>;

  constructor(status: number, message: string, missing?: string[], problem: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.missing = missing;
    this.problem = problem;
  }
}

let accessToken: string | null = null;
let sessionEnded: () => void = () => {};
let refreshing: Promise<boolean> | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

export function onSessionEnded(handler: () => void) {
  sessionEnded = handler;
}

/** While an operator has a venue open, the access token is the acting token but the refresh cookie
 *  is still the operator's, so a 401 ends acting instead of refreshing. */
let acting = false;
let actingEnded: () => void = () => {};

export function setActing(on: boolean) {
  acting = on;
}

export function onActingEnded(handler: () => void) {
  actingEnded = handler;
}

const REMEMBER_KEY = 'mg-remember';

export function setRememberSession(remember: boolean) {
  try {
    if (remember) localStorage.removeItem(REMEMBER_KEY);
    else localStorage.setItem(REMEMBER_KEY, '0');
  } catch {
    /* storage blocked: the cookie just stays persistent */
  }
}

/** "Remember me" unticked → the API writes the session cookie without an expiry. Every call that
 *  rewrites the cookie must repeat it, or the next refresh would make the cookie persistent again. */
export function withRemember(url: string) {
  let forget = false;
  try {
    forget = localStorage.getItem(REMEMBER_KEY) === '0';
  } catch {
    /* storage blocked */
  }
  return forget ? `${url}${url.includes('?') ? '&' : '?'}remember=0` : url;
}

/** Trades the HttpOnly session cookie for a new access token. Concurrent callers share one request:
 *  refresh tokens are single-use, and spending one twice signs the user out everywhere. */
export function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const res = await fetch(withRemember('/api/auth/refresh'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      if (!res.ok) {
        accessToken = null;
        return false;
      }
      accessToken = ((await res.json()) as { accessToken: string }).accessToken;
      return true;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** A FormData body is sent as-is, so the browser sets the multipart boundary. */
type Options = { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: unknown };

/** Uploaded images come back as root-relative "/media/…" paths on the API. */
export const mediaUrl = (url: string) => '/api' + url;

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const form = options.body instanceof FormData;
  const send = () =>
    fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers: {
        ...(form ? {} : { 'Content-Type': 'application/json' }),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: options.body === undefined ? undefined : form ? (options.body as FormData) : JSON.stringify(options.body),
    });

  let res = await send();
  if (res.status === 401 && acting) {
    actingEnded();
    throw new ApiError(401, '');
  }
  if (res.status === 401 && accessToken !== null) {
    if (await refreshSession()) res = await send();
    else sessionEnded();
  }
  if (!res.ok) {
    const problem = (await res.json().catch(() => ({}))) as { title?: string; missing?: string[] } & Record<string, unknown>;
    throw new ApiError(res.status, problem.title ?? '', problem.missing, problem);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** What the user reads. Server validation titles (4xx) are specific, so they are kept, in Arabic from the
 *  catalog when the interface is Arabic; everything else gets a message in the interface language. */
export function errorText(error: unknown): string {
  const words = document.documentElement.lang === 'ar' ? ar : en;
  if (error instanceof ApiError) {
    if (error.status >= 500) return words.errServer;
    if (error.status === 403) return words.errForbidden;
    if (error.message) {
      if (words !== ar) return error.message;
      // Not in the catalog yet: the English stays one isolated run so it isn't scrambled inside Arabic text.
      return serverErrorAr(error.message) ?? `\u2068${error.message}\u2069`;
    }
    return error.status === 404 ? words.errNotFound : words.errGeneric;
  }
  // fetch rejects with a TypeError when the network or the API is down.
  if (error instanceof TypeError) return words.errNetwork;
  return error instanceof Error ? error.message : String(error);
}

/** The multipart body every upload endpoint takes: one field, `file`. */
export function fileBody(file: File): FormData {
  const body = new FormData();
  body.append('file', file);
  return body;
}
