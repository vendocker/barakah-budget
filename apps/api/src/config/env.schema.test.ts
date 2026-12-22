import { EnvValidationError } from '@barakah/shared';
import { describe, expect, test } from 'vitest';
import { loadApiEnv } from './env.schema.js';

const valid = {
  APP_ENV: 'development',
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  CORS_ORIGIN: 'http://a, http://b',
};

describe('loadApiEnv', () => {
  test('applies defaults and splits CORS_ORIGIN', () => {
    const env = loadApiEnv(valid);
    expect(env.PORT).toBe(4000);
    expect(env.APP_VERSION).toBe('dev');
    expect(env.CORS_ORIGIN).toEqual(['http://a', 'http://b']);
  });

  test('reports missing APP_ENV and DATABASE_URL', () => {
    try {
      loadApiEnv({});
      expect.fail('should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(EnvValidationError);
      const keys = (e as EnvValidationError).issues.map((i) => i.key);
      expect(keys).toEqual(expect.arrayContaining(['APP_ENV', 'DATABASE_URL']));
    }
  });
});
