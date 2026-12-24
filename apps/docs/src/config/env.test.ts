import { describe, expect, it } from 'vitest';
import { loadDocsEnv } from './env';

describe('loadDocsEnv', () => {
  it('defaults the port to 3002', () => {
    expect(
      loadDocsEnv({ SITE_URL: 'https://site.example', APP_URL: 'https://app.example' }).PORT,
    ).toBe(3002);
  });

  it('rejects a missing SITE_URL', () => {
    expect(() => loadDocsEnv({ APP_URL: 'https://app.example' })).toThrow();
  });
});
