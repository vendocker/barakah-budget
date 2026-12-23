import { randomUUID } from 'node:crypto';
import { AuthUserSchema } from '@barakah/shared';
import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { hashSessionToken } from '../src/auth/session-token.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { createTestApp } from './setup-e2e.js';

let app: INestApplication;
let db: PrismaClient;
const http = () => request(app.getHttpServer());
const password = 'correct horse battery';
const newEmail = () => `user-${randomUUID()}@example.com`;

/** The session cookie set by a response, as `name=value` for the next request. */
function sessionCookie(res: request.Response): string {
  const cookies = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
  const c = cookies.find((s) => s.startsWith('barakah_session='));
  if (!c) throw new Error('no session cookie set');
  return c.split(';')[0] as string;
}

async function register(email = newEmail()) {
  const res = await http().post('/api/auth/register').send({ email, name: 'Amina', password });
  return { res, email, cookie: res.status === 201 ? sessionCookie(res) : '' };
}

beforeAll(async () => {
  app = await createTestApp();
  db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL_TEST as string }),
  });
});

afterAll(async () => {
  await app?.close();
  await db?.$disconnect();
});

describe('register', () => {
  test('keeps the language the person signed up in', async () => {
    const res = await http()
      .post('/api/auth/register')
      .send({ email: newEmail(), name: 'Amina', password, locale: 'en' })
      .expect(201);
    expect(res.body.locale).toBe('en');
  });

  test('creates the user, signs them in with an httpOnly cookie, and hides the hash', async () => {
    const { res, email } = await register();
    expect(res.status).toBe(201);
    expect(AuthUserSchema.strict().parse(res.body).email).toBe(email);
    const raw = ([] as string[]).concat(res.headers['set-cookie'] ?? []).join(';');
    expect(raw).toMatch(/HttpOnly/i);
    expect(raw).toMatch(/SameSite=Lax/i);
    expect(raw).toMatch(/Path=\//);
  });

  test('stores only the token hash and an argon2id password hash', async () => {
    const { res, cookie } = await register();
    const token = decodeURIComponent(cookie.split('=')[1] as string);
    const sessions = await db.session.findMany({ where: { userId: res.body.id } });
    expect(sessions.map((s) => s.id)).toEqual([hashSessionToken(token)]);
    const user = await db.user.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
  });

  test('normalises email so a differently-cased duplicate is a 409', async () => {
    const { email } = await register();
    const res = await http()
      .post('/api/auth/register')
      .send({ email: `  ${email.toUpperCase()} `, name: 'B', password });
    expect(res.status).toBe(409);
  });

  test('rejects invalid input with field errors and does not echo the password', async () => {
    const res = await http()
      .post('/api/auth/register')
      .send({ email: 'nope', name: '', password: 'short1' });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.errors).sort()).toEqual(['email', 'name', 'password']);
    expect(JSON.stringify(res.body)).not.toContain('short1');
  });
});

describe('session', () => {
  test('me returns the user with a cookie and 401 without', async () => {
    const { res, cookie } = await register();
    const me = await http().get('/api/auth/me').set('Cookie', cookie).expect(200);
    expect(me.body).toEqual(res.body);
    await http().get('/api/auth/me').expect(401);
    await http().get('/api/auth/me').set('Cookie', 'barakah_session=forged').expect(401);
  });

  test('logout revokes the session server-side and clears the cookie', async () => {
    const { cookie } = await register();
    const out = await http().post('/api/auth/logout').set('Cookie', cookie).expect(204);
    expect(([] as string[]).concat(out.headers['set-cookie'] ?? []).join(';')).toMatch(
      /barakah_session=;/,
    );
    // Replaying the old cookie no longer works.
    await http().get('/api/auth/me').set('Cookie', cookie).expect(401);
  });

  test('logout without a session is a harmless 204', async () => {
    await http().post('/api/auth/logout').expect(204);
  });

  test('an expired session is rejected and removed', async () => {
    const { res, cookie } = await register();
    await db.session.updateMany({
      where: { userId: res.body.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await http().get('/api/auth/me').set('Cookie', cookie).expect(401);
    expect(await db.session.count({ where: { userId: res.body.id } })).toBe(0);
  });
});

describe('login', () => {
  test('right password (any email case) signs in with a new session', async () => {
    const { email } = await register();
    const res = await http()
      .post('/api/auth/login')
      .send({ email: email.toUpperCase(), password })
      .expect(200);
    expect(res.body.email).toBe(email);
    await http().get('/api/auth/me').set('Cookie', sessionCookie(res)).expect(200);
  });

  test('wrong password and unknown email get the same generic 401', async () => {
    const { email } = await register();
    const wrong = await http().post('/api/auth/login').send({ email, password: 'wrong pass 1' });
    const unknown = await http().post('/api/auth/login').send({ email: newEmail(), password });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
    expect(wrong.headers['set-cookie']).toBeUndefined();
  });
});

test('health stays public', async () => {
  await http().get('/api/health').expect(200);
});

test('login is rate limited per IP', async () => {
  const limited = await createTestApp({ AUTH_THROTTLE_LIMIT: '2' });
  try {
    const attempt = () =>
      request(limited.getHttpServer())
        .post('/api/auth/login')
        .send({ email: newEmail(), password });
    expect((await attempt()).status).toBe(401);
    expect((await attempt()).status).toBe(401);
    expect((await attempt()).status).toBe(429);
  } finally {
    await limited.close();
  }
});
