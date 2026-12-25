import { randomInt } from 'node:crypto';
import { AuthUserSchema } from '@barakah/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { ConsoleSms } from '../src/sms/console-sms.js';
import { SmsSender } from '../src/sms/sms-sender.js';
import { sessionCookie, testDb } from './helpers.js';
import { createTestApp } from './setup-e2e.js';

let app: INestApplication;
let db: PrismaClient;
let sms: ConsoleSms;
const http = () => request(app.getHttpServer());

/** A number nobody in this run has used, as typed (01…) and as stored (+8801…). */
function newPhone() {
  const local = `017${String(randomInt(1e8)).padStart(8, '0')}`;
  return { local, e164: `+88${local}` };
}

const send = (phone: string) => http().post('/api/auth/phone/send').send({ phone });
const verify = (phone: string, code: string, extra: object = {}) =>
  http()
    .post('/api/auth/phone/verify')
    .send({ phone, code, ...extra });

/** Sends a code and reads it from the SMS. */
async function codeFor({ local, e164 }: { local: string; e164: string }): Promise<string> {
  await send(local).expect(204);
  const code = /^বারাকাহ বাজেট কোড: (\d{6})$/.exec(sms.lastTo(e164) ?? '')?.[1];
  if (!code) throw new Error('no code in the SMS');
  return code;
}

/** Moves the codes of this number a minute into the past. */
const aMinuteLater = ({ e164 }: { e164: string }) => db.$executeRaw`
  UPDATE phone_code SET expires_at = expires_at - interval '61 seconds' WHERE phone = ${e164}`;

const wrong = (code: string) => (code === '000000' ? '000001' : '000000');
const CODE_INVALID = { code: 'code_invalid', message: expect.any(String) };

beforeAll(async () => {
  app = await createTestApp({ AUTH_MODE: 'phone' });
  sms = app.get<ConsoleSms>(SmsSender);
  db = testDb();
});

afterAll(async () => {
  await app?.close();
  await db?.$disconnect();
});

describe('phone code', () => {
  it('signs a new person in, creates their ledger and returns to next', async () => {
    const phone = newPhone();
    const code = await codeFor(phone);
    const res = await verify(phone.local, code, { next: '/invite/abc', locale: 'en' }).expect(200);
    expect(res.body.next).toBe('/invite/abc');
    const user = AuthUserSchema.strict().parse(res.body.user);
    expect(user).toMatchObject({ displayName: 'User', email: null, locale: 'en' });
    expect(await db.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({
      phone: phone.e164,
    });
    const ledgers = await http().get('/api/ledgers').set('Cookie', sessionCookie(res)).expect(200);
    expect(ledgers.body).toHaveLength(1);
  });

  it('takes the number in Bangla digits and in international form', async () => {
    const phone = newPhone();
    const first = await verify(phone.local, await codeFor(phone)).expect(200);
    const bangla = phone.local.replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)] as string);
    await aMinuteLater(phone);
    const code = await codeFor({ local: bangla, e164: phone.e164 });
    const again = await verify(phone.e164, code).expect(200);
    expect(again.body.user).toEqual(first.body.user);
  });

  it('refuses a number that is not a Bangladeshi mobile', async () => {
    const refused = { code: 'invalid_phone', message: expect.any(String) };
    expect((await send('12345').expect(400)).body).toEqual(refused);
    expect((await send('+15551234567').expect(400)).body).toEqual(refused);
    expect((await verify('12345', '123456').expect(400)).body).toEqual(refused);
  });

  it('refuses a wrong code, then takes the right one', async () => {
    const phone = newPhone();
    const code = await codeFor(phone);
    const res = await verify(phone.local, wrong(code)).expect(400);
    expect(res.body).toEqual(CODE_INVALID);
    expect(res.headers['set-cookie']).toBeUndefined();
    await verify(phone.local, code).expect(200);
  });

  it('is dead after five wrong codes, even for the right one', async () => {
    const phone = newPhone();
    const code = await codeFor(phone);
    for (let i = 0; i < 5; i++) await verify(phone.local, wrong(code)).expect(400);
    expect((await verify(phone.local, code).expect(400)).body).toEqual(CODE_INVALID);
    await aMinuteLater(phone);
    await verify(phone.local, await codeFor(phone)).expect(200);
  });

  it('counts guesses made at the same moment', async () => {
    const phone = newPhone();
    const code = await codeFor(phone);
    await Promise.all(Array.from({ length: 8 }, () => verify(phone.local, wrong(code))));
    expect((await verify(phone.local, code).expect(400)).body).toEqual(CODE_INVALID);
  });

  it('works once', async () => {
    const phone = newPhone();
    const code = await codeFor(phone);
    await verify(phone.local, code).expect(200);
    expect((await verify(phone.local, code).expect(400)).body).toEqual(CODE_INVALID);
  });

  it('an SMS that comes late still works after a second code was asked for', async () => {
    const phone = newPhone();
    const first = await codeFor(phone);
    await aMinuteLater(phone);
    const second = await codeFor(phone);
    await verify(phone.local, first).expect(200);
    // Signed in: the other one is of no use to anyone any more.
    await verify(phone.local, second).expect(400);
  });

  it('expires after ten minutes', async () => {
    const phone = newPhone();
    const code = await codeFor(phone);
    const { id, expiresAt } = await db.phoneCode.findFirstOrThrow({
      where: { phone: phone.e164 },
    });
    expect(Math.round((expiresAt.getTime() - Date.now()) / 60_000)).toBe(10);
    await db.phoneCode.update({ where: { id }, data: { expiresAt: new Date(Date.now() - 1) } });
    expect((await verify(phone.local, code).expect(400)).body).toEqual(CODE_INVALID);
  });

  it('gives no more guesses when several codes are out', async () => {
    const phone = newPhone();
    const first = await codeFor(phone);
    await aMinuteLater(phone);
    const second = await codeFor(phone);
    const neither = ['000000', '000001', '000002'].find((c) => c !== first && c !== second);
    for (let i = 0; i < 5; i++) await verify(phone.local, neither as string).expect(400);
    await verify(phone.local, first).expect(400);
    await verify(phone.local, second).expect(400);
  });

  it('sends one code a minute to a number, however it is asked for', async () => {
    const phone = newPhone();
    const all = await Promise.all(Array.from({ length: 4 }, () => send(phone.local)));
    expect(all.map((r) => r.status).sort()).toEqual([204, 429, 429, 429]);
    expect(all.find((r) => r.status === 429)?.body).toEqual({
      code: 'code_just_sent',
      message: expect.any(String),
    });
    await aMinuteLater(phone);
    await send(phone.local).expect(204);
    await send(newPhone().local).expect(204);
  });

  it('sends at most five codes to a number in ten minutes', async () => {
    const phone = newPhone();
    for (let i = 0; i < 5; i++) {
      await send(phone.local).expect(204);
      await aMinuteLater(phone);
    }
    expect((await send(phone.local).expect(429)).body.code).toBe('too_many_codes');
  });

  it('does not count a code that could not be sent', async () => {
    const phone = newPhone();
    const down = vi.spyOn(sms, 'send').mockRejectedValue(new Error('provider down'));
    try {
      await send(phone.local).expect(500);
    } finally {
      down.mockRestore();
    }
    await send(phone.local).expect(204);
  });

  it('counts a code that may have been sent, although nobody answered', async () => {
    const phone = newPhone();
    const slow = vi
      .spyOn(sms, 'send')
      .mockRejectedValue(new DOMException('too slow', 'TimeoutError'));
    try {
      await send(phone.local).expect(500);
    } finally {
      slow.mockRestore();
    }
    expect((await send(phone.local).expect(429)).body.code).toBe('code_just_sent');
  });

  it('sends another code at once when the one before is used up', async () => {
    const phone = newPhone();
    await verify(phone.local, await codeFor(phone)).expect(200);
    const second = await codeFor(phone);
    for (let i = 0; i < 5; i++) await verify(phone.local, wrong(second)).expect(400);
    await send(phone.local).expect(204);
  });

  it('stores a hash, not the code, and makes next safe', async () => {
    const phone = newPhone();
    const code = await codeFor(phone);
    const [row] = await db.phoneCode.findMany({ where: { phone: phone.e164 } });
    expect(row?.codeHash).toMatch(/^[0-9a-f]{64}$/);
    const res = await verify(phone.local, code, { next: '//evil.example' }).expect(200);
    expect(res.body.next).toBe('/');
  });
});

it('does not exist when people sign in by email', async () => {
  const email = await createTestApp({ AUTH_MODE: 'email' });
  try {
    for (const path of ['send', 'verify']) {
      await request(email.getHttpServer()).post(`/api/auth/phone/${path}`).send({}).expect(404);
    }
  } finally {
    await email.close();
  }
});

describe('what SMS can cost', () => {
  it('stops for the day at the limit of the server', async () => {
    const sentToday = await db.phoneCode.count();
    const limited = await createTestApp({
      AUTH_MODE: 'phone',
      SMS_DAILY_LIMIT: String(sentToday + 2),
    });
    try {
      const ask = () =>
        request(limited.getHttpServer())
          .post('/api/auth/phone/send')
          .send({ phone: newPhone().local });
      const all = await Promise.all(Array.from({ length: 4 }, ask));
      expect(all.map((r) => r.status).sort()).toEqual([204, 204, 503, 503]);
      expect(all.find((r) => r.status === 503)?.body.code).toBe('sms_limit_reached');
    } finally {
      await limited.close();
    }
  });

  it('keeps a code for a day, so that it counts, but not longer', async () => {
    const [old, recent] = [newPhone(), newPhone()];
    await send(old.local).expect(204);
    await send(recent.local).expect(204);
    await db.$executeRaw`
      UPDATE phone_code SET expires_at = now() - interval '25 hours' WHERE phone = ${old.e164}`;
    await db.$executeRaw`
      UPDATE phone_code SET expires_at = now() - interval '5 hours' WHERE phone = ${recent.e164}`;
    await send(newPhone().local).expect(204);
    expect(await db.phoneCode.count({ where: { phone: old.e164 } })).toBe(0);
    expect(await db.phoneCode.count({ where: { phone: recent.e164 } })).toBe(1);
  });

  it('stops one address from asking for code after code', async () => {
    const own = await createTestApp({ AUTH_MODE: 'phone' });
    try {
      const ask = () =>
        request(own.getHttpServer()).post('/api/auth/phone/send').send({ phone: 'x' });
      for (let i = 0; i < 100; i++) expect((await ask()).status).toBe(400);
      const refused = await ask();
      // Not `rate_limited`: that says to wait a minute.
      expect([refused.status, refused.body.code]).toEqual([429, 'sms_limit_reached']);
      // Signing in with a code that did arrive is still possible.
      await request(own.getHttpServer())
        .post('/api/auth/phone/verify')
        .send({ phone: newPhone().local, code: '123456' })
        .expect(400);
    } finally {
      await own.close();
    }
  });
});
