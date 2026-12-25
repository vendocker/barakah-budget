import { randomUUID } from 'node:crypto';
import { AuthUserSchema } from '@barakah/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { hashToken } from '../src/auth/session-token.js';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { Mailer } from '../src/mail/mailer.service.js';
import { sessionCookie, testDb, tokenFrom } from './helpers.js';
import { createTestApp, FakeMailer } from './setup-e2e.js';

let app: INestApplication;
let db: PrismaClient;
let mailer: FakeMailer;
const http = () => request(app.getHttpServer());
const newEmail = () => `user-${randomUUID()}@example.com`;

/** Asks for a sign-in link and returns the token in the mail. */
async function linkFor(email: string, body: object = {}): Promise<string> {
  await http()
    .post('/api/auth/email-link')
    .send({ email, ...body })
    .expect(204);
  expect(mailer.last().to).toBe(email.toLowerCase());
  return tokenFrom(mailer.last());
}

const verify = (token: string) => http().post('/api/auth/email-link/verify').send({ token });

async function signIn(email = newEmail()) {
  const res = await verify(await linkFor(email)).expect(200);
  return { res, email, user: res.body.user, cookie: sessionCookie(res) };
}

const LINK_INVALID = { code: 'link_invalid', message: expect.any(String) };

beforeAll(async () => {
  app = await createTestApp();
  mailer = app.get<FakeMailer>(Mailer);
  db = testDb();
});

afterAll(async () => {
  await app?.close();
  await db?.$disconnect();
});

describe('email sign-in link', () => {
  it('signs a new person in and creates their ledger', async () => {
    const name = `New-${randomUUID()}`;
    const token = await linkFor(`${name}@Example.com`, { next: '/invite/abc' });
    const res = await verify(token).expect(200);
    expect(res.body).toEqual({
      user: expect.objectContaining({
        email: `${name.toLowerCase()}@example.com`,
        displayName: name.toLowerCase(),
      }),
      next: '/invite/abc',
    });
    AuthUserSchema.strict().parse(res.body.user);
    const ledgers = await http().get('/api/ledgers').set('Cookie', sessionCookie(res)).expect(200);
    expect(ledgers.body).toHaveLength(1);
  });

  it('sets an httpOnly cookie and stores only hashes', async () => {
    const email = newEmail();
    const token = await linkFor(email);
    const res = await verify(token).expect(200);
    const raw = ([] as string[]).concat(res.headers['set-cookie'] ?? []).join(';');
    expect(raw).toMatch(/HttpOnly/i);
    expect(raw).toMatch(/SameSite=Lax/i);
    expect(raw).toMatch(/Path=\//);
    const session = decodeURIComponent(sessionCookie(res).split('=')[1] as string);
    const sessions = await db.session.findMany({ where: { userId: res.body.user.id } });
    expect(sessions.map((s) => s.id)).toEqual([hashToken(session)]);
    const links = await db.loginToken.findMany({ where: { email } });
    expect(links.map((l) => l.id)).toEqual([hashToken(token)]);
  });

  it('brings a returning person back to the same account', async () => {
    const first = await signIn();
    const again = await signIn(first.email.toUpperCase());
    expect(again.user).toEqual(first.user);
  });

  it('starts a new profile in the language on screen, and never changes an existing one', async () => {
    const email = newEmail();
    const first = await verify(await linkFor(email, { locale: 'en' })).expect(200);
    expect(mailer.last().subject).toBe('Sign in to Barakah Budget');
    expect(first.body.user.locale).toBe('en');
    const again = await verify(await linkFor(email, { locale: 'bn' })).expect(200);
    expect(mailer.last().subject).toBe('বারাকাহ বাজেটে সাইন ইন');
    expect(again.body.user.locale).toBe('en');
  });

  it('answers 204 whether or not the account exists', async () => {
    const { email } = await signIn();
    const known = await http().post('/api/auth/email-link').send({ email }).expect(204);
    const unknown = await http()
      .post('/api/auth/email-link')
      .send({ email: newEmail() })
      .expect(204);
    expect(known.body).toEqual(unknown.body);
  });

  describe('to one address', () => {
    const ask = (email: string) => http().post('/api/auth/email-link').send({ email });
    const TOO_MANY = { code: 'too_many_links', message: expect.any(String) };

    it('stops at five unused links, however they are asked for', async () => {
      const email = newEmail();
      const before = mailer.sent.length;
      const all = await Promise.all(
        Array.from({ length: 8 }, (_, i) => ask(i % 2 ? email : email.toUpperCase())),
      );
      expect(all.map((r) => r.status).sort()).toEqual([204, 204, 204, 204, 204, 429, 429, 429]);
      expect(all.find((r) => r.status === 429)?.body).toEqual(TOO_MANY);
      expect(mailer.sent.length - before).toBe(5);
      // The links that did arrive still work, and other people are not affected.
      await verify(tokenFrom(mailer.last())).expect(200);
      await linkFor(newEmail());
    });

    it('does not count links that were used or have expired', async () => {
      const email = newEmail();
      for (let i = 0; i < 6; i++) await signIn(email);
      for (let i = 0; i < 5; i++) await linkFor(email);
      await ask(email).expect(429);
      await db.loginToken.updateMany({
        where: { email, usedAt: null },
        data: { expiresAt: new Date(Date.now() - 1) },
      });
      await linkFor(email);
    });

    it('does not count a link that could not be mailed', async () => {
      const email = newEmail();
      const down = vi.spyOn(mailer, 'send').mockRejectedValue(new Error('mail server down'));
      try {
        for (let i = 0; i < 6; i++) await ask(email).expect(500);
      } finally {
        down.mockRestore();
      }
      await linkFor(email);
    });
  });

  it('refuses something that is not an email address', async () => {
    const res = await http().post('/api/auth/email-link').send({ email: 'nope' }).expect(400);
    expect(Object.keys(res.body.errors)).toEqual(['email']);
  });

  it('refuses a used link', async () => {
    const token = await linkFor(newEmail());
    await verify(token).expect(200);
    const res = await verify(token).expect(400);
    expect(res.body).toEqual(LINK_INVALID);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('lets only one of two simultaneous uses in', async () => {
    const token = await linkFor(newEmail());
    const statuses = (await Promise.all([verify(token), verify(token)])).map((r) => r.status);
    expect(statuses.sort()).toEqual([200, 400]);
  });

  it('refuses an expired link', async () => {
    const token = await linkFor(newEmail());
    const id = hashToken(token);
    const { expiresAt } = await db.loginToken.findUniqueOrThrow({ where: { id } });
    expect(Math.round((expiresAt.getTime() - Date.now()) / 60_000)).toBe(60);
    await db.loginToken.update({ where: { id }, data: { expiresAt: new Date(Date.now() - 1) } });
    expect((await verify(token).expect(400)).body).toEqual(LINK_INVALID);
  });

  it('refuses an unknown link', async () => {
    expect((await verify('made-up').expect(400)).body).toEqual(LINK_INVALID);
  });

  it('rewrites an unsafe next to /', async () => {
    const res = await verify(await linkFor(newEmail(), { next: '//evil.example' })).expect(200);
    expect(res.body.next).toBe('/');
  });
});

describe('session', () => {
  it('me returns the user with a cookie and 401 without', async () => {
    const { user, cookie } = await signIn();
    const me = await http().get('/api/auth/me').set('Cookie', cookie).expect(200);
    expect(me.body).toEqual(user);
    await http().get('/api/auth/me').expect(401);
    await http().get('/api/auth/me').set('Cookie', 'barakah_session=forged').expect(401);
  });

  it('logout revokes the session server-side and clears the cookie', async () => {
    const { cookie } = await signIn();
    const out = await http().post('/api/auth/logout').set('Cookie', cookie).expect(204);
    expect(([] as string[]).concat(out.headers['set-cookie'] ?? []).join(';')).toMatch(
      /barakah_session=;/,
    );
    // Replaying the old cookie no longer works.
    await http().get('/api/auth/me').set('Cookie', cookie).expect(401);
  });

  it('logout without a session is a harmless 204', async () => {
    await http().post('/api/auth/logout').expect(204);
  });

  it('signing in clears away the expired sessions of everyone', async () => {
    const { user } = await signIn();
    await db.session.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await signIn();
    expect(await db.session.count({ where: { userId: user.id } })).toBe(0);
  });

  it('an expired session is rejected and removed', async () => {
    const { user, cookie } = await signIn();
    await db.session.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await http().get('/api/auth/me').set('Cookie', cookie).expect(401);
    expect(await db.session.count({ where: { userId: user.id } })).toBe(0);
  });
});

it('has no password sign-in', async () => {
  await http().post('/api/auth/register').send({}).expect(404);
  await http().post('/api/auth/login').send({}).expect(404);
});

it('health stays public', async () => {
  await http().get('/api/health').expect(200);
});

it.each(['email-link', 'email-link/verify', 'phone/send', 'phone/verify'])(
  '%s is rate limited per IP',
  async (path) => {
    const limited = await createTestApp({ AUTH_THROTTLE_LIMIT: '2', AUTH_MODE: 'phone' });
    try {
      const attempt = () => request(limited.getHttpServer()).post(`/api/auth/${path}`).send({});
      expect([(await attempt()).status, (await attempt()).status]).toEqual([400, 400]);
      const res = await attempt();
      expect([res.status, res.body.code]).toEqual([429, 'rate_limited']);
    } finally {
      await limited.close();
    }
  },
);

it('every refusal has a code, also one that no route gave', async () => {
  const post = (body: string) =>
    http().post('/api/auth/email-link').set('Content-Type', 'application/json').send(body);
  const codes = await Promise.all([
    http().get('/api/nowhere'),
    http().get('/api/auth/me'),
    http().post('/api/auth/email-link').send({ email: 'nope' }),
    post('{'),
    post(JSON.stringify({ email: 'a'.repeat(200_000) })),
  ]);
  expect(codes.map((r) => [r.status, r.body.statusCode, r.body.code])).toEqual([
    [404, 404, 'not_found'],
    [401, 401, 'signed_out'],
    [400, 400, 'validation_failed'],
    [400, 400, 'bad_request'],
    [413, 413, 'too_large'],
  ]);
  const down = vi.spyOn(mailer, 'send').mockRejectedValue(new Error('secret detail'));
  try {
    const res = await http().post('/api/auth/email-link').send({ email: newEmail() }).expect(500);
    expect(res.body).toEqual({
      statusCode: 500,
      message: 'Internal server error',
      code: 'internal',
    });
  } finally {
    down.mockRestore();
  }
});
