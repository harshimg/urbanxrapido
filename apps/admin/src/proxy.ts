import { NextResponse, type NextRequest } from 'next/server';

// Optimistic check only: no cookie → login page. The real authorisation happens on every
// API call (the API verifies the token and the admin role).
export function proxy(request: NextRequest) {
  const hasSession = request.cookies.has('uxr_admin');
  const { pathname } = request.nextUrl;
  if (!hasSession && pathname !== '/login' && pathname !== '/logout') {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  if (hasSession && pathname === '/login') {
    return NextResponse.redirect(new URL('/', request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
