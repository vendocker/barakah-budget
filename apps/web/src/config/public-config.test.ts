import { afterEach, describe, expect, test, vi } from 'vitest';
import { getPublicConfig, type PublicConfig, serializePublicConfig } from './public-config';

describe('serializePublicConfig', () => {
  test('serializePublicConfig escapes', () => {
    const cfg: PublicConfig = {
      apiUrl: '</script><script>alert(1)</script>\u2028&',
      appEnv: 'staging',
      authMode: 'email',
      googleEnabled: false,
    };
    const s = serializePublicConfig(cfg);
    expect(s).not.toMatch(/[<>&\u2028\u2029]/);
    expect(JSON.parse(s)).toEqual(cfg);
  });
});

describe('getPublicConfig', () => {
  const env = (values: Record<string, string>) => {
    const all = {
      APP_ENV: 'test',
      API_INTERNAL_URL: 'http://api:4000/api',
      API_PUBLIC_URL: 'https://b.example/api',
      ...values,
    };
    for (const [k, v] of Object.entries(all)) vi.stubEnv(k, v);
  };
  afterEach(() => vi.unstubAllEnvs());

  test('email link without Google when nothing is set, also when compose passes empty values', () => {
    env({ AUTH_MODE: '', GOOGLE_CLIENT_ID: '' });
    expect(getPublicConfig()).toEqual({
      apiUrl: 'https://b.example/api',
      appEnv: 'test',
      authMode: 'email',
      googleEnabled: false,
    });
  });

  test('phone mode, and Google once its client id is set; the id itself stays on the server', () => {
    env({ AUTH_MODE: 'phone', GOOGLE_CLIENT_ID: 'the-id' });
    const config = getPublicConfig();
    expect(config).toMatchObject({ authMode: 'phone', googleEnabled: true });
    expect(JSON.stringify(config)).not.toContain('the-id');
  });
});
