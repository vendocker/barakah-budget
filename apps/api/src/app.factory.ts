import 'reflect-metadata';
import type { INestApplication, LoggerService, LogLevel } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { ErrorCodeFilter } from './common/error-code.filter.js';
import type { ApiEnv } from './config/env.schema.js';

export async function createApp(
  env: ApiEnv,
  logger?: LoggerService | LogLevel[] | false,
): Promise<INestApplication> {
  return configureApp(await NestFactory.create(AppModule.register(env), { logger }), env);
}

/** What the app needs besides its modules. Separate, so that e2e tests can swap providers. */
export function configureApp(app: INestApplication, env: ApiEnv): INestApplication {
  // Behind Caddy (private network): use the real client IP for rate limits; never trust public hops.
  (app as NestExpressApplication).set('trust proxy', 'loopback, linklocal, uniquelocal');
  app.setGlobalPrefix('api');
  app.useGlobalFilters(new ErrorCodeFilter(app.getHttpAdapter()));
  // Credentials: the browser sends the session cookie to the API (different port in development).
  app.enableCors({ origin: env.CORS_ORIGIN, credentials: true });
  app.enableShutdownHooks();
  return app;
}
