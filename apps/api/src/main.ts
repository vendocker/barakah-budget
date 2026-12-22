import { existsSync } from 'node:fs';
import { EnvValidationError } from '@barakah/shared';
import { createApp } from './app.factory.js';
import { loadApiEnv } from './config/env.schema.js';

if (existsSync('.env')) process.loadEnvFile('.env');

try {
  const env = loadApiEnv();
  const app = await createApp(env);
  await app.listen(env.PORT);
  console.log(`API (${env.APP_ENV}, ${env.APP_VERSION}) listening on :${env.PORT}/api`);
} catch (err) {
  if (err instanceof EnvValidationError) {
    console.error(err.message);
    process.exit(1);
  }
  throw err;
}
