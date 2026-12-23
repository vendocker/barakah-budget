import { createHmac, timingSafeEqual } from 'node:crypto';
import type { AuthUser } from '@barakah/shared';

/** What the browser keeps while the person is at the provider. */
export interface OAuthState {
  /** Must come back in the address: proves that this browser started the sign-in. */
  state: string;
  next: string;
  locale: AuthUser['locale'];
}

const mac = (payload: string, key: string) => createHmac('sha256', key).update(payload).digest();

/** A cookie value that cannot be changed without `key`. `expiresAt` in ms. */
export function sealState(state: OAuthState, key: string, expiresAt: number): string {
  const payload = Buffer.from(JSON.stringify({ ...state, exp: expiresAt })).toString('base64url');
  return `${payload}.${mac(payload, key).toString('base64url')}`;
}

/** The sealed state, or null if it is missing, changed or expired. */
export function openState(
  sealed: string | undefined,
  key: string,
  now = Date.now(),
): OAuthState | null {
  const [payload, signature] = (sealed ?? '').split('.');
  if (!payload || !signature) return null;
  const given = Buffer.from(signature, 'base64url');
  const expected = mac(payload, key);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const { exp, ...state } = JSON.parse(
    Buffer.from(payload, 'base64url').toString(),
  ) as OAuthState & { exp: number };
  return exp > now ? state : null;
}
