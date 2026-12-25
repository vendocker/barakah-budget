import { existsSync } from 'node:fs';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { configureApp } from '../src/app.factory.js';
import { AppModule } from '../src/app.module.js';
import { loadApiEnv } from '../src/config/env.schema.js';
import { type Mail, Mailer } from '../src/mail/mailer.service.js';

if (existsSync('.env')) process.loadEnvFile('.env');

/** Keeps the mails instead of sending them: `app.get<FakeMailer>(Mailer).last()`. */
export class FakeMailer extends Mailer {
  readonly sent: Mail[] = [];

  async send(mail: Mail): Promise<void> {
    this.sent.push(mail);
  }

  last(): Mail {
    const mail = this.sent.at(-1);
    if (!mail) throw new Error('no mail was sent');
    return mail;
  }
}

/** Boots the full API against the e2e test database (DATABASE_URL_TEST), with a fake mail server. */
export async function createTestApp(
  overrides: Record<string, string> = {},
): Promise<INestApplication> {
  const testUrl = process.env.DATABASE_URL_TEST;
  if (!testUrl) throw new Error('DATABASE_URL_TEST must be set for e2e tests');
  const env = loadApiEnv({
    ...process.env,
    APP_ENV: 'test',
    DATABASE_URL: testUrl,
    APP_URL: 'http://web.test',
    API_PUBLIC_URL: 'http://api.test/api',
    SMTP_URL: 'smtp://mail.test',
    AUTH_THROTTLE_LIMIT: '1000',
    // A developer's own settings must not change what the tests see.
    AUTH_MODE: 'email',
    GOOGLE_CLIENT_ID: '',
    GOOGLE_CLIENT_SECRET: '',
    SMS_PROVIDER: 'console',
    REMINDERS_ENABLED: '',
    VAPID_PUBLIC_KEY: '',
    VAPID_PRIVATE_KEY: '',
    VAPID_SUBJECT: '',
    ...overrides,
  });
  const module = await Test.createTestingModule({ imports: [AppModule.register(env)] })
    .overrideProvider(Mailer)
    .useValue(new FakeMailer())
    .compile();
  const app = configureApp(module.createNestApplication({ logger: false }), env);
  await app.init();
  return app;
}
