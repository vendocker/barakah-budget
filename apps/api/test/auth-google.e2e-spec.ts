import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { type CryptoKey, exportJWK, generateKeyPair, type JWTPayload, SignJWT } from 'jose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../src/auth/auth.service.js';
import { UsersService } from '../src/auth/users.service.js';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { registerNew, sessionCookie, testDb } from './helpers.js';
import { createTestApp } from './setup-e2e.js';

let app: INestApplication;
let db: PrismaClient;
let google: Server;
let key: CryptoKey;
/** What the fake Google answers for the next code. */
let claims: JWTPayload;
let issuer: string;
let audience: string;
let signingKey: CryptoKey;
let exchanged: URLSearchParams | undefined;

const http = () => request(app.getHttpServer());
const person = (extra: object = {}) => ({
  sub: randomUUID(),
  email: `g-${randomUUID()}@example.com`,
  email_verified: true,
  name: 'Karim Uddin',
  ...extra,
});

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  key = pair.privateKey;
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
  google = createServer(async (req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.url === '/certs') return res.end(JSON.stringify({ keys: [jwk] }));
    let body = '';
    for await (const chunk of req) body += chunk;
    exchanged = new URLSearchParams(body);
    if (exchanged.get('code') !== 'good') {
      res.statusCode = 400;
      return res.end('{"error":"invalid_grant"}');
    }
    const id_token = await new SignJWT(claims)
      .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
      .setIssuer(issuer)
      .setAudience(audience)
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(signingKey);
    return res.end(JSON.stringify({ id_token }));
  });
  await new Promise<void>((done) => google.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${(google.address() as AddressInfo).port}`;
  app = await createTestApp({
    GOOGLE_CLIENT_ID: 'client-id',
    GOOGLE_CLIENT_SECRET: 'client-secret',
    GOOGLE_TOKEN_URL: `${base}/token`,
    GOOGLE_JWKS_URL: `${base}/certs`,
  });
  db = testDb();
});

beforeEach(() => {
  claims = person();
  issuer = 'https://accounts.google.com';
  audience = 'client-id';
  signingKey = key;
  exchanged = undefined;
});

afterAll(async () => {
  await app?.close();
  await db?.$disconnect();
  google?.close();
});

/** Presses "Continue with Google"; returns the state and the cookie the browser keeps. */
async function start(query = '') {
  const res = await http().get(`/api/auth/google/start${query}`).expect(302);
  const cookie = ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0] as string;
  const url = new URL(res.headers.location as string);
  return { url, cookie, pair: cookie.split(';')[0] as string };
}

const callback = (query: Record<string, string>, cookie = '') =>
  http().get('/api/auth/google/callback').query(query).set('Cookie', cookie).expect(302);

/** The whole round trip. */
async function signIn(query = '') {
  const { url, pair } = await start(query);
  return callback({ code: 'good', state: url.searchParams.get('state') as string }, pair);
}

const userOf = async (res: request.Response) =>
  (await http().get('/api/auth/me').set('Cookie', sessionCookie(res)).expect(200)).body;

const expectRefused = (res: request.Response, location = 'http://web.test/signin?error=google') => {
  expect(res.headers.location).toBe(location);
  expect(String(res.headers['set-cookie'])).not.toContain('barakah_session=');
};

describe('start', () => {
  it('sends the browser to Google with a state it also keeps in a cookie', async () => {
    const { url, cookie } = await start();
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'client-id',
      redirect_uri: 'http://api.test/api/auth/google/callback',
      response_type: 'code',
      scope: 'openid email profile',
      state: expect.stringMatching(/^[\w-]{43}$/),
    });
    expect(cookie).toMatch(/^barakah_oauth=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Max-Age=600/);
  });
});

describe('callback', () => {
  it('creates and links a new person, with their ledger, and returns to next', async () => {
    const res = await signIn('?next=/invite/abc&locale=en');
    expect(res.headers.location).toBe('http://web.test/invite/abc');
    const user = await userOf(res);
    expect(user).toMatchObject({ email: claims.email, displayName: 'Karim Uddin', locale: 'en' });
    expect(await db.oAuthAccount.findMany({ where: { userId: user.id } })).toEqual([
      { provider: 'google', subject: claims.sub, userId: user.id },
    ]);
    expect(await db.ledger.count({ where: { ownerId: user.id } })).toBe(1);
    expect(Object.fromEntries(exchanged ?? [])).toEqual({
      client_id: 'client-id',
      client_secret: 'client-secret',
      code: 'good',
      grant_type: 'authorization_code',
      redirect_uri: 'http://api.test/api/auth/google/callback',
    });
  });

  it('links someone who already signed in by email', async () => {
    const existing = await registerNew(app, 'Nadia');
    const { email } = (await existing.get('/auth/me')).body;
    claims = person({ email: email.toUpperCase(), hd: 'example.com' });
    const user = await userOf(await signIn());
    expect(user).toMatchObject({ id: existing.id, displayName: 'Nadia' });
  });

  it('links a Gmail address, which only Google gives out', async () => {
    const email = `g${randomUUID().slice(0, 8)}@gmail.com`;
    const { id } = await app.get(UsersService).findOrCreateByEmail(email);
    claims = person({ email });
    expect(await userOf(await signIn())).toMatchObject({ id });
  });

  it('does not open the account of an address that Google does not manage', async () => {
    // Google checked this address once; it may belong to someone else by now.
    const existing = await registerNew(app, 'Nadia');
    const { email } = (await existing.get('/auth/me')).body;
    for (const hd of [undefined, 'other.example']) {
      claims = person({ email, hd });
      expectRefused(
        await signIn('?next=/invite/abc'),
        'http://web.test/signin?error=google_email&next=%2Finvite%2Fabc',
      );
    }
    expect(await db.oAuthAccount.count({ where: { userId: existing.id } })).toBe(0);
  });

  it('knows a returning person by their Google account, also after their email changed', async () => {
    const first = await userOf(await signIn());
    claims = person({ sub: claims.sub });
    expect(await userOf(await signIn())).toEqual(first);
  });

  it('goes home when next is unsafe', async () => {
    const res = await signIn('?next=//evil.example');
    expect(res.headers.location).toBe('http://web.test/');
  });

  it('refuses a wrong state, a missing cookie and a forged cookie', async () => {
    const { url, pair } = await start();
    const state = url.searchParams.get('state') as string;
    expectRefused(await callback({ code: 'good', state: 'wrong' }, pair));
    expectRefused(await callback({ code: 'good', state }));
    const forged = Buffer.from(JSON.stringify({ state, next: '/', locale: 'bn', exp: 9e15 }));
    const cookie = `barakah_oauth=${forged.toString('base64url')}.${'0'.repeat(43)}`;
    expectRefused(await callback({ code: 'good', state }, cookie));
    expect(exchanged).toBeUndefined();
  });

  it('refuses an email address Google has not verified', async () => {
    for (const email_verified of [false, undefined, 'false']) {
      claims = person({ email_verified });
      expectRefused(await signIn());
      expect(await db.user.count({ where: { email: claims.email as string } })).toBe(0);
    }
  });

  it('refuses a token from someone else, for another app or with another signature', async () => {
    issuer = 'https://evil.example';
    expectRefused(await signIn());
    issuer = 'https://accounts.google.com';
    audience = 'other-app';
    expectRefused(await signIn());
    audience = 'client-id';
    signingKey = (await generateKeyPair('RS256')).privateKey;
    expectRefused(await signIn());
  });

  it('keeps next when the person cancels or Google refuses the code', async () => {
    const { url, pair } = await start('?next=/invite/abc');
    const state = url.searchParams.get('state') as string;
    const back = 'http://web.test/signin?error=google&next=%2Finvite%2Fabc';
    expectRefused(await callback({ error: 'access_denied', state }, pair), back);
    expectRefused(await callback({ code: 'bad', state }, pair), back);
  });

  it('answers with the sign-in page when something breaks on our side', async () => {
    const auth = app.get(AuthService);
    const startSession = auth.startSession;
    auth.startSession = () => Promise.reject(new Error('database is down'));
    try {
      expectRefused(await signIn());
    } finally {
      auth.startSession = startSession;
    }
  });
});

it('does not exist without the Google settings', async () => {
  const without = await createTestApp();
  try {
    await request(without.getHttpServer()).get('/api/auth/google/start').expect(404);
    await request(without.getHttpServer()).get('/api/auth/google/callback').expect(404);
  } finally {
    await without.close();
  }
});
