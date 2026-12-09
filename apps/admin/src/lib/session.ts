import 'server-only';
import { cookies } from 'next/headers';

// The admin's API token lives only in an httpOnly cookie: browser JavaScript can never read it,
// and every request to the API is made from the Next.js server.
export const SESSION_COOKIE = 'uxr_admin';
const MAX_AGE = 7 * 24 * 60 * 60; // matches the API's JWT lifetime

export async function getToken(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

export async function setToken(token: string) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export async function clearToken() {
  (await cookies()).delete(SESSION_COOKIE);
}
