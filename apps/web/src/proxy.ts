import { SESSION_COOKIE_NAME } from '@barakah/shared';
import { type NextRequest, NextResponse } from 'next/server';
import { PATH_HEADER, signInPath } from './lib/signin-path';

/**
 * Fast redirect for signed-out visitors. Only checks the cookie exists; the API still validates
 * the session on every request (pages redirect to /signin if it's stale).
 */
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname + request.nextUrl.search;
  // A redirect here would lose a server action, and the page would only learn that saving failed.
  // The action itself sends them to sign in (lib/server-api.ts).
  const isAction = request.headers.has('next-action');
  if (!isAction && !request.cookies.has(SESSION_COOKIE_NAME)) {
    return NextResponse.redirect(new URL(signInPath(path), request.url));
  }
  // Pages cannot read their own address; they need it to come back after signing in again.
  const headers = new Headers(request.headers);
  headers.set(PATH_HEADER, path);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ['/ledger/:path*', '/settings/:path*', '/onboarding', '/invite/:path*'],
};
