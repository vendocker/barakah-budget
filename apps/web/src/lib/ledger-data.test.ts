import { SESSION_COOKIE_NAME } from '@barakah/shared';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { getSignedInLedgers } from './ledger-data';

const jar = vi.hoisted(() => new Map<string, { value: string }>());
vi.mock('next/headers', () => ({ cookies: async () => jar }));
vi.mock('../config/env', () => ({ loadWebEnv: () => ({ API_INTERNAL_URL: 'http://api/api' }) }));

const answer = (status: number, body: unknown) =>
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body, { status })));

beforeEach(() => jar.set(SESSION_COOKIE_NAME, { value: 'token' }));
afterEach(() => {
  jar.clear();
  vi.unstubAllGlobals();
});

test('a visitor without a session, or with an ended one, is signed out', async () => {
  answer(401, { message: 'Unauthorized' });
  expect(await getSignedInLedgers()).toBeNull();
  jar.clear();
  expect(await getSignedInLedgers()).toBeNull();
});

test('a signed-in visitor gets their ledgers', async () => {
  answer(200, []);
  expect(await getSignedInLedgers()).toEqual([]);
});

test('an API failure is an error, not a sign-out', async () => {
  answer(503, { message: 'Down' });
  await expect(getSignedInLedgers()).rejects.toThrow('503');
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
  await expect(getSignedInLedgers()).rejects.toThrow();
});
