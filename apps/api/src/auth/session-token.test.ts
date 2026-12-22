import { describe, expect, test } from 'vitest';
import { hashSessionToken, newSessionToken } from './session-token.js';

describe('session tokens', () => {
  test('new tokens are 32 random bytes, base64url, and unique', () => {
    const a = newSessionToken();
    const b = newSessionToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(b);
  });

  test('hash is deterministic 64-char hex and differs from the token', () => {
    const t = newSessionToken();
    expect(hashSessionToken(t)).toBe(hashSessionToken(t));
    expect(hashSessionToken(t)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSessionToken(t)).not.toBe(t);
  });
});
