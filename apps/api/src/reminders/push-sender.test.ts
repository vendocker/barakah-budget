import { createECDH, randomBytes } from 'node:crypto';
import { EventEmitter } from 'node:events';
import https from 'node:https';
import { afterEach, expect, test, vi } from 'vitest';
import { generateVAPIDKeys } from 'web-push';
import { loadApiEnv } from '../config/env.schema.js';
import { WebPushSender } from './push-sender.js';

// The real library, up to the request it makes.
const keys = generateVAPIDKeys();
const env = (vapid: Record<string, string> = {}) =>
  loadApiEnv({
    APP_ENV: 'test',
    DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
    APP_URL: 'http://localhost:3000',
    SMTP_URL: 'smtp://localhost:1025',
    VAPID_PUBLIC_KEY: keys.publicKey,
    VAPID_PRIVATE_KEY: keys.privateKey,
    VAPID_SUBJECT: 'mailto:a@b.example',
    ...vapid,
  });
const browser = createECDH('prime256v1');
browser.generateKeys();
const target = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/x',
  p256dh: browser.getPublicKey('base64url'),
  auth: randomBytes(16).toString('base64url'),
};
const payload = { title: 'Barakah Budget', body: 'Hi', url: '/' } as const;

/** The push service answers with this status; null: it cannot be reached. */
function answers(statusCode: number | null) {
  return vi.spyOn(https, 'request').mockImplementation(((
    _options: unknown,
    onResponse: (res: EventEmitter) => void,
  ) =>
    Object.assign(new EventEmitter(), {
      write: () => true,
      end(this: EventEmitter) {
        if (statusCode === null) {
          queueMicrotask(() => this.emit('error', new Error('unreachable')));
          return;
        }
        const res = Object.assign(new EventEmitter(), { statusCode, headers: {} });
        onResponse(res);
        res.emit('end');
      },
    })) as never);
}
afterEach(() => {
  vi.restoreAllMocks();
});

test('sends to the push service of the browser, signed and encrypted', async () => {
  const request = answers(201);
  expect(await new WebPushSender(env()).send(target, payload)).toEqual({ ok: true, status: 201 });
  expect(request.mock.calls[0]?.[0]).toMatchObject({
    hostname: 'fcm.googleapis.com',
    path: '/fcm/send/x',
    timeout: 10_000,
    headers: {
      Authorization: expect.stringContaining(`k=${keys.publicKey}`),
      'Content-Encoding': 'aes128gcm',
    },
  });
});

// A redirect (302) is a refusal like any other: it is not followed.
test.each([410, 500, 302])('tells what the push service answered: %s', async (status) => {
  const request = answers(status);
  expect(await new WebPushSender(env()).send(target, payload)).toEqual({ ok: false, status });
  expect(request).toHaveBeenCalledTimes(1);
});

test('has no status when the push service cannot be reached', async () => {
  answers(null);
  expect(await new WebPushSender(env()).send(target, payload)).toEqual({ ok: false });
});

test('refuses keys that are not real ones when the API starts', () => {
  expect(() => new WebPushSender(env({ VAPID_PUBLIC_KEY: 'public' }))).toThrow(/public key/i);
});
