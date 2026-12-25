import { type AppEnv, SESSION_COOKIE_NAME } from '@barakah/shared';
import type { CookieResponse } from './auth-request.js';

export const SESSION_COOKIE = SESSION_COOKIE_NAME;

export interface SessionCookieOptions {
  httpOnly: true;
  sameSite: 'lax';
  secure: boolean;
  path: '/';
  maxAge: number;
}

/** Value of one cookie from a `Cookie` header, or undefined if absent, empty or badly encoded. */
export function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1 || part.slice(0, eq).trim() !== name) continue;
    const raw = part.slice(eq + 1).trim();
    if (!raw) return undefined;
    try {
      return decodeURIComponent(raw);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

/** Session cookie flags: never readable by scripts; Secure wherever the site is served over HTTPS. */
export function sessionCookieOptions(env: AppEnv, maxAgeMs: number): SessionCookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env === 'staging' || env === 'production',
    path: '/',
    maxAge: maxAgeMs,
  };
}

/** Hands the browser the token of a new session. */
export function setSessionCookie(
  res: CookieResponse,
  env: AppEnv,
  session: { token: string; maxAgeMs: number },
): void {
  res.cookie(SESSION_COOKIE, session.token, sessionCookieOptions(env, session.maxAgeMs));
}
