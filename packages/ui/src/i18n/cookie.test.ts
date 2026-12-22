import { expect, test } from 'vitest';
import { localeCookieString } from './cookie';

test('host-only cookie when no domain', () => {
  expect(localeCookieString('bn', { secure: false })).toBe(
    'barakah_lang=bn; path=/; max-age=31536000; samesite=lax',
  );
});

test('domain and secure appended', () => {
  expect(localeCookieString('en', { secure: true, domain: '.mydomain.com' })).toBe(
    'barakah_lang=en; path=/; max-age=31536000; samesite=lax; domain=.mydomain.com; secure',
  );
});
