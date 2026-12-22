import { describe, expect, test } from 'vitest';
import { serializePublicConfig } from './public-config';

describe('serializePublicConfig', () => {
  test('serializePublicConfig escapes', () => {
    const cfg = { apiUrl: '</script><script>alert(1)</script>\u2028&', appEnv: 'staging' as const };
    const s = serializePublicConfig(cfg);
    expect(s).not.toMatch(/[<>&\u2028\u2029]/);
    expect(JSON.parse(s)).toEqual(cfg);
  });
});
