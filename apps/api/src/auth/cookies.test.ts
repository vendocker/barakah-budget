import { describe, expect, test } from 'vitest';
import { readCookie, SESSION_COOKIE, sessionCookieOptions } from './cookies.js';

describe('readCookie', () => {
  test('finds a cookie among several', () => {
    expect(readCookie(`a=1; ${SESSION_COOKIE}=tok-en_1; b=2`, SESSION_COOKIE)).toBe('tok-en_1');
  });

  test.each([undefined, '', 'a=1', `${SESSION_COOKIE}=`, `x${SESSION_COOKIE}=nope`])(
    'returns undefined for %j',
    (header) => {
      expect(readCookie(header, SESSION_COOKIE)).toBeUndefined();
    },
  );

  test('decodes percent-encoding and ignores malformed encoding', () => {
    expect(readCookie('k=a%20b', 'k')).toBe('a b');
    expect(readCookie('k=%E0%A4%A', 'k')).toBeUndefined();
  });
});

describe('sessionCookieOptions', () => {
  test('httpOnly, lax, root path, maxAge in ms', () => {
    expect(sessionCookieOptions('development', 1000)).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      path: '/',
      maxAge: 1000,
    });
  });

  test.each([
    ['staging', true],
    ['production', true],
    ['development', false],
    ['test', false],
  ] as const)('secure on %s is %s', (env, secure) => {
    expect(sessionCookieOptions(env, 1).secure).toBe(secure);
  });
});
