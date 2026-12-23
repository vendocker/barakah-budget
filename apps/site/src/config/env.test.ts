import { describe, expect, test } from 'vitest';
import { loadSiteEnv } from './env.js';

const ok = {
  APP_ENV: 'development',
  API_INTERNAL_URL: 'http://localhost:4000/api',
  APP_URL: 'http://localhost:3000',
  DOCS_URL: 'http://localhost:3002',
  SITE_URL: 'http://localhost:3001',
};

describe('loadSiteEnv', () => {
  test('defaults port 3001 and treats empty COOKIE_DOMAIN as unset', () => {
    expect(loadSiteEnv({ ...ok, COOKIE_DOMAIN: '' })).toMatchObject({
      PORT: 3001,
      COOKIE_DOMAIN: undefined,
    });
  });

  test('rejects a missing APP_URL', () => {
    const { APP_URL: _, ...rest } = ok;
    expect(() => loadSiteEnv(rest)).toThrow(/APP_URL/);
  });
});
