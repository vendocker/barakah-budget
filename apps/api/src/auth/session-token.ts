import { createHash, randomBytes } from 'node:crypto';

/** A new random token (32 bytes, base64url) for a session cookie or a sign-in link. */
export function newToken(): string {
  return randomBytes(32).toString('base64url');
}

/** What the database stores for a token: its SHA-256, hex. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
