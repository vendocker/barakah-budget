import { createHash, randomBytes } from 'node:crypto';

/** A new random session token (32 bytes, base64url). Sent only to the browser. */
export function newSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

/** What the database stores for a token: its SHA-256, hex. */
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
