import { randomInt } from 'node:crypto';
import { AuthUserSchema } from '@barakah/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
    await verify(phone.local, await codeFor(phone)).expect(200);
  });

  it('counts guesses made at the same moment', async () => {
    const phone = newPhone();
    const code = await codeFor(phone);
    await Promise.all(Array.from({ length: 8 }, () => verify(phone.local, wrong(code))));
    await verify(phone.local, code).expect(400);
  });

  it('works once', async () => {
    const phone = newPhone();
    const code = await codeFor(phone);
    await verify(phone.local, code).expect(200);
    expect((await verify(phone.local, code).expect(400)).body).toEqual(CODE_INVALID);
  });

  it('a second code replaces the first', async () => {
    const phone = newPhone();
    const first = await codeFor(phone);
    let second = await codeFor(phone);
    if (second === first) second = await codeFor(phone);
    await verify(phone.local, first).expect(400);
    await verify(phone.local, second).expect(200);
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

  it('sends at most five codes to a number in ten minutes', async () => {
    const phone = newPhone();
    for (let i = 0; i < 5; i++) await send(phone.local).expect(204);
    await send(phone.local).expect(429);
    await send(newPhone().local).expect(204);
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
