import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE } from '@/lib/session';

/** Clears a stale or expired session cookie, then shows the login page. */
export function GET(request: NextRequest) {
  const expired = request.nextUrl.searchParams.get('expired') === '1';
  const res = NextResponse.redirect(new URL(expired ? '/login?expired=1' : '/login', request.url));
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
