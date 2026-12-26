import { expect, test } from 'vitest';
import { loadWebEnv } from './env';

const baseEnv = {
  APP_ENV: 'test',
  API_INTERNAL_URL: 'http://localhost:4000/api',
  API_PUBLIC_URL: 'http://localhost:4000/api',
};

test('empty COOKIE_DOMAIN is unset', () => {
  expect(loadWebEnv({ ...baseEnv, COOKIE_DOMAIN: '' }).COOKIE_DOMAIN).toBeUndefined();
});

test('valid COOKIE_DOMAIN is preserved', () => {
  expect(loadWebEnv({ ...baseEnv, COOKIE_DOMAIN: '.mydomain.com' }).COOKIE_DOMAIN).toBe(
    '.mydomain.com',
  );
});

test.each(['mydomain.com', 'https://mydomain.com'])('invalid domain %s is rejected', (domain) => {
  expect(() => loadWebEnv({ ...baseEnv, COOKIE_DOMAIN: domain })).toThrow(/COOKIE_DOMAIN/);
});

test('religious content is shown only once it is turned on', () => {
  const enabled = (value?: string) =>
    loadWebEnv({ ...baseEnv, RELIGIOUS_CONTENT_ENABLED: value }).RELIGIOUS_CONTENT_ENABLED;
  expect(enabled()).toBe(false);
  expect(enabled('')).toBe(false);
  expect(enabled('false')).toBe(false);
  expect(enabled('true')).toBe(true);
  expect(() => enabled('yes')).toThrow(/RELIGIOUS_CONTENT_ENABLED/);
});
