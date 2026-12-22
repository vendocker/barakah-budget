import { SESSION_COOKIE_NAME } from '@barakah/shared';
import { type NextRequest, NextResponse } from 'next/server';

/**
 * Fast redirect for signed-out visitors. Only checks the cookie exists; the API still validates
 * the session on every request (the dashboard redirects to /login if it's stale).
 */
export function proxy(request: NextRequest) {
  if (!request.cookies.has(SESSION_COOKIE_NAME)) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/transactions/:path*', '/accounts/:path*', '/categories/:path*'],
};
