import { existsSync } from 'node:fs';
import type { INestApplication } from '@nestjs/common';
import { createApp } from '../src/app.factory.js';
import { loadApiEnv } from '../src/config/env.schema.js';

if (existsSync('.env')) process.loadEnvFile('.env');

/** Boots the full API against the e2e test database (DATABASE_URL_TEST). */
export async function createTestApp(
  overrides: Record<string, string> = {},
): Promise<INestApplication> {
  const testUrl = process.env.DATABASE_URL_TEST;
  if (!testUrl) throw new Error('DATABASE_URL_TEST must be set for e2e tests');
  const env = loadApiEnv({ ...process.env, APP_ENV: 'test', DATABASE_URL: testUrl, ...overrides });
  const app = await createApp(env, false);
  await app.init();
  return app;
}
