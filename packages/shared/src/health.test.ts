import { expect, test } from 'vitest';
import { HealthResponseSchema } from './health.js';

test('HealthResponseSchema rejects unknown env', () => {
  expect(
    HealthResponseSchema.safeParse({ status: 'ok', version: '1', env: 'prod', db: 'up' }).success,
  ).toBe(false);
});

test('HealthResponseSchema accepts a valid payload', () => {
  expect(
    HealthResponseSchema.parse({ status: 'ok', version: '1.0.0', env: 'staging', db: 'down' }),
  ).toEqual({ status: 'ok', version: '1.0.0', env: 'staging', db: 'down' });
});
