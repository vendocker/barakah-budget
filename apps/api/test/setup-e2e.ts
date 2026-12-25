import { existsSync } from 'node:fs';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { configureApp } from '../src/app.factory.js';
import { AppModule } from '../src/app.module.js';
import { loadApiEnv } from '../src/config/env.schema.js';
import { type Mail, Mailer } from '../src/mail/mailer.service.js';
import {
  type PushPayload,
  type PushResult,
  PushSender,
  type PushTarget,
} from '../src/reminders/push-sender.js';

if (existsSync('.env')) process.loadEnvFile('.env');

/** Keeps the mails instead of sending them: `app.get<FakeMailer>(Mailer).last()`. */
export class FakeMailer extends Mailer {
  sent: Mail[] = [];
  /** Which mails the mail server refuses. */
  fail: (mail: Mail) => boolean = () => false;
  /** What sending waits for. */
  before: () => Promise<void> = async () => {};

  async send(mail: Mail): Promise<void> {
    await this.before();
    if (this.fail(mail)) throw new Error('mail server down');
    this.sent.push(mail);
  }

  reset(): void {
    this.sent = [];
    this.fail = () => false;
    this.before = async () => {};
  }

  last(): Mail {
    const mail = this.sent.at(-1);
    if (!mail) throw new Error('no mail was sent');
    return mail;
  }
}

type Push = { endpoint: string; payload: PushPayload };

/** Keeps the pushes instead of sending them: `app.get<FakePushSender>(PushSender).sent`. */
export class FakePushSender extends PushSender {
  sent: Push[] = [];
  /** What the push service of a browser says. */
  answer: (sub: PushTarget) => Promise<PushResult> = async () => ({ ok: true, status: 201 });

  async send(sub: PushTarget, payload: PushPayload): Promise<PushResult> {
    this.sent.push({ endpoint: sub.endpoint, payload });
    return this.answer(sub);
  }

  reset(): void {
    this.sent = [];
    this.answer = async () => ({ ok: true, status: 201 });
  }
}

/** Boots the full API against the e2e test database (DATABASE_URL_TEST), with a fake mail server and fake push services. */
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
    .overrideProvider(PushSender)
    .useValue(new FakePushSender())
    .compile();
  const app = configureApp(module.createNestApplication({ logger: false }), env);
  await app.init();
  return app;
}
