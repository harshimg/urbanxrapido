import 'server-only';
import { redirect, unstable_rethrow } from 'next/navigation';
import { getToken } from './session';

export const API_URL = process.env.API_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: { method?: string; body?: unknown; token?: string | null }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method: init.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(0, 'network', `Can't reach the API at ${API_URL}. Is it running?`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? 'error', data.message ?? 'Request failed');
  return data as T;
}

/** Data Access Layer: every admin read/write goes through here, authorised with the session cookie. */
export async function adminApi<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = await getToken();
  if (!token) redirect('/login');
  try {
    return await call<T>(path, { ...init, token });
  } catch (e) {
    // expired/invalid token, or a non-admin token: back to login
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) redirect('/logout?expired=1');
    throw e;
  }
}

export type Loaded<T> = { ok: true; data: T } | { ok: false; error: unknown };

/**
 * adminApi() for Server Components: returns the data or the error instead of throwing, so pages can
 * render an error note. Next.js control-flow errors (redirect to login, notFound) are re-thrown.
 */
export async function load<T>(path: string): Promise<Loaded<T>> {
  try {
    return { ok: true, data: await adminApi<T>(path) };
  } catch (error) {
    unstable_rethrow(error);
    return { ok: false, error };
  }
}

/** Unauthenticated calls (login only). */
export function publicApi<T>(path: string, body: unknown): Promise<T> {
  return call<T>(path, { method: 'POST', body });
}
