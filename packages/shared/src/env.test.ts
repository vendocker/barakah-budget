import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import { AppEnvSchema, EnvValidationError, parseEnv } from './env.js';

describe('parseEnv', () => {
  test('parseEnv returns typed values', () => {
    const s = z.object({ PORT: z.coerce.number(), APP_ENV: AppEnvSchema });
    expect(parseEnv(s, { PORT: '4000', APP_ENV: 'staging' })).toEqual({
      PORT: 4000,
      APP_ENV: 'staging',
    });
  });

  test('parseEnv reports every missing key at once', () => {
    const s = z.object({ A: z.string(), B: z.string() });
    try {
      parseEnv(s, {});
      expect.fail('should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(EnvValidationError);
      expect((e as EnvValidationError).issues.map((i) => i.key)).toEqual(['A', 'B']);
      expect((e as Error).message).toContain('A:');
    }
  });
});
