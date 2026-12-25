import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { registerNew, type TestUser, testDb } from './helpers.js';
import { createTestApp } from './setup-e2e.js';

// Ports the settings and subscription cases of dev-taki's supabase/tests/0005_reminders.test.sql.
let app: INestApplication;
let db: PrismaClient;
let wife: TestUser;
let husband: TestUser;
let endpoint: string;

const DEFAULTS = {
  remindersEnabled: true,
  reminderTime: '21:00',
  timezone: 'Asia/Dhaka',
  reminderEmail: true,
  reminderPush: false,
};
const keys = { p256dh: `B${'a'.repeat(86)}`, auth: 'b'.repeat(22) };

beforeAll(async () => {
  app = await createTestApp();
  db = testDb();
});
afterAll(async () => {
  await app?.close();
  await db?.$disconnect();
});
beforeEach(async () => {
  [wife, husband] = await Promise.all([registerNew(app), registerNew(app)]);
  endpoint = `https://fcm.googleapis.com/fcm/send/${wife.id}`;
});

const subscribe = (user: TestUser, to = endpoint, k: object = keys) =>
  user.post('/me/push-subscriptions', { endpoint: to, keys: k });
const ownerOf = async (at = endpoint) =>
  (await db.pushSubscription.findUnique({ where: { endpoint: at } }))?.userId;

describe('settings', () => {
  it('start as in dev-taki: every day at 21:00 in Dhaka, by email', async () => {
    expect((await wife.get('/me/reminders').expect(200)).body).toEqual(DEFAULTS);
  });

  it('change one at a time, for the caller only', async () => {
    const changed = await wife.patch('/me/reminders', { reminderTime: '23:50' }).expect(200);
    expect(changed.body).toEqual({ ...DEFAULTS, reminderTime: '23:50' });
    await wife
      .patch('/me/reminders', { remindersEnabled: false, reminderEmail: false, reminderPush: true })
      .expect(200);
    expect((await wife.get('/me/reminders')).body).toEqual({
      ...DEFAULTS,
      reminderTime: '23:50',
      remindersEnabled: false,
      reminderEmail: false,
      reminderPush: true,
    });
    expect((await husband.get('/me/reminders')).body).toEqual(DEFAULTS);
  });

  // 23:55 is on the grid, but the last tick of a day could miss it.
  it.each(['21:07', '21:03', '23:55', '23:59', '24:00', '9:00', '21:00:00', ''])(
    'refuse the time %j',
    async (reminderTime) => {
      await wife.patch('/me/reminders', { reminderTime }).expect(400);
      expect((await wife.get('/me/reminders')).body).toEqual(DEFAULTS);
    },
  );

  // Asia/Kolkata and Asia/Calcutta: browsers list one or the other.
  it.each(['Europe/London', 'UTC', 'Asia/Kolkata', 'Asia/Calcutta'])(
    'accept the zone %s',
    async (timezone) => {
      expect((await wife.patch('/me/reminders', { timezone }).expect(200)).body.timezone).toBe(
        timezone,
      );
      expect((await wife.get('/auth/me')).body.timezone).toBe(timezone);
    },
  );

  // An offset is a zone to JavaScript, and to Postgres one with the opposite sign.
  it.each(['Mars/Base', '+06:00', 'asia/dhaka', '', "UTC'; --"])(
    'refuse the zone %j',
    async (timezone) => {
      await wife.patch('/me/reminders', { timezone }).expect(400);
      expect((await wife.get('/me/reminders')).body).toEqual(DEFAULTS);
    },
  );

  it('refuse a change of nothing', async () => {
    await wife.patch('/me/reminders', {}).expect(400);
  });

  it('are checked by the database too', async () => {
    for (const reminderTime of ['21:03', '23:55', '99:00']) {
      await expect(
        db.user.update({ where: { id: wife.id }, data: { reminderTime } }),
      ).rejects.toThrow(/user_reminder_time/);
    }
  });
});

describe('push subscriptions', () => {
  it('are saved for the caller and removed by them', async () => {
    await subscribe(wife).expect(204);
    expect(await ownerOf()).toBe(wife.id);
    await wife.delete('/me/push-subscriptions').send({ endpoint }).expect(204);
    expect(await ownerOf()).toBeUndefined();
    // Nothing left to remove is fine.
    await wife.delete('/me/push-subscriptions').send({ endpoint }).expect(204);
  });

  it('move to whoever subscribes the same browser next', async () => {
    await subscribe(wife).expect(204);
    const next = { p256dh: `B${'c'.repeat(86)}`, auth: 'd'.repeat(22) };
    await subscribe(husband, endpoint, next).expect(204);
    expect(await db.pushSubscription.findMany({ where: { endpoint } })).toMatchObject([
      { userId: husband.id, ...next },
    ]);
  });

  it("cannot be removed by someone who doesn't own them", async () => {
    await subscribe(wife).expect(204);
    await husband.delete('/me/push-subscriptions').send({ endpoint }).expect(204);
    expect(await ownerOf()).toBe(wife.id);
  });

  // Each one is a request at every reminder.
  it('are kept for the 20 browsers seen last', async () => {
    const at = (n: number) => `${endpoint}-${n}`;
    for (let n = 0; n < 20; n++) await subscribe(wife, at(n)).expect(204);
    await subscribe(husband, `${endpoint}-his`).expect(204);
    await subscribe(wife, at(0)).expect(204);
    await subscribe(wife, at(20)).expect(204);
    expect(await db.pushSubscription.count({ where: { userId: wife.id } })).toBe(20);
    expect(await ownerOf(at(0))).toBe(wife.id);
    expect(await ownerOf(at(1))).toBeUndefined();
    expect(await ownerOf(at(20))).toBe(wife.id);
    expect(await ownerOf(`${endpoint}-his`)).toBe(husband.id);
  });

  it.each([
    'https://fcm.googleapis.com/fcm/send/x',
    'https://updates.push.services.mozilla.com/wpush/v2/x',
    'https://wns2-par02p.notify.windows.com/w/?token=x',
    'https://web.push.apple.com/x',
  ])('may be at the push service of a browser: %s', async (at) => {
    await subscribe(wife, at).expect(204);
  });

  // The server sends requests there: never into our own network, or anywhere else.
  it.each([
    'https://localhost/x',
    'https://db:5432/',
    'http://fcm.googleapis.com/x',
    'https://fcm.googleapis.com:8443/x',
    'https://user:pass@fcm.googleapis.com/x',
    'https://fcm.googleapis.com.evil.example/x',
    'https://evilpush.apple.com/x',
    'https://evil.example/fcm.googleapis.com',
    'https://127.0.0.1/x',
    'not a url',
  ])('may not be anywhere else: %s', async (at) => {
    await subscribe(wife, at).expect(400);
    expect(await db.pushSubscription.count({ where: { userId: wife.id } })).toBe(0);
  });

  it('need keys a message can be encrypted with', async () => {
    await subscribe(wife, endpoint, { ...keys, p256dh: 'short' }).expect(400);
    await subscribe(wife, endpoint, { p256dh: keys.p256dh }).expect(400);
  });
});

describe('GET /config/push', () => {
  const read = (from: INestApplication) =>
    request(from.getHttpServer()).get('/api/config/push').expect(200);

  it('says that push is not set up', async () => {
    expect((await read(app)).body).toEqual({ vapidPublicKey: null });
  });

  it('gives the public key, and only that', async () => {
    const withPush = await createTestApp({
      VAPID_PUBLIC_KEY: 'public',
      VAPID_PRIVATE_KEY: 'private',
      VAPID_SUBJECT: 'mailto:a@b.example',
    });
    try {
      expect((await read(withPush)).body).toEqual({ vapidPublicKey: 'public' });
    } finally {
      await withPush.close();
    }
  });
});

it('all of it needs a session', async () => {
  const http = request(app.getHttpServer());
  await http.get('/api/me/reminders').expect(401);
  await http.patch('/api/me/reminders').send({ remindersEnabled: false }).expect(401);
  await http.post('/api/me/push-subscriptions').send({ endpoint, keys }).expect(401);
  await http.delete('/api/me/push-subscriptions').send({ endpoint }).expect(401);
});
