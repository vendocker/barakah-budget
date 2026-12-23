import type { AuthUser } from '@barakah/shared';

/** The slice of the HTTP request the auth code reads (keeps Express types out of the app). */
export interface AuthRequest {
  headers: { cookie?: string; 'user-agent'?: string };
  user?: AuthUser;
}

/** The slice of the HTTP response the auth code writes. */
export interface CookieResponse {
  cookie(name: string, value: string, options: object): unknown;
  clearCookie(name: string, options: object): unknown;
  redirect(status: number, url: string): void;
}
