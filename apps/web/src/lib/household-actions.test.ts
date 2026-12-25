import { SESSION_COOKIE_NAME } from '@barakah/shared';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
  acceptInvite,
  createHousehold,
  cancelInvite,
  createInvite,
  leaveHousehold,
  removeMember,
  skipHousehold,
} from './household-actions';
import { PATH_HEADER } from './signin-path';

const jar = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn() }));
vi.mock('next/headers', () => ({
  cookies: async () => jar,
  headers: async () => new Headers({ [PATH_HEADER]: '/invite/tok' }),
}));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));
vi.mock('../config/env', () => ({ loadWebEnv: () => ({ API_INTERNAL_URL: 'http://api/api' }) }));

const id = '6a1f2b9e-1c2d-4e5f-8a9b-0c1d2e3f4a5b';
const fetchMock = vi.fn();
const saved = () => Object.fromEntries(jar.set.mock.calls.map(([name, value]) => [name, value]));

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  jar.get.mockImplementation((name: string) =>
    name === SESSION_COOKIE_NAME ? { value: 's' } : undefined,
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

test('creating a household selects it and ends onboarding', async () => {
  fetchMock.mockResolvedValue(Response.json({ householdId: id, ledgerId: id }, { status: 201 }));
  expect(await createHousehold('Home')).toEqual({ ok: true });
  expect(fetchMock).toHaveBeenCalledWith(
    'http://api/api/households',
    expect.objectContaining({
      method: 'POST',
      body: '{"name":"Home"}',
      headers: expect.objectContaining({ cookie: `${SESSION_COOKIE_NAME}=s` }),
    }),
  );
  expect(saved()).toEqual({ barakah_household: id, barakah_onboarded: '1' });
});

test('joining selects the household too, also for a partner who joins as a viewer', async () => {
  fetchMock.mockResolvedValue(Response.json({ householdId: id }));
  expect(await acceptInvite('a/b')).toEqual({ ok: true });
  expect(fetchMock.mock.calls[0]?.[0]).toBe('http://api/api/invites/a%2Fb/accept');
  expect(saved()).toEqual({ barakah_household: id, barakah_onboarded: '1' });
});

test('a refusal gives its code and saves nothing', async () => {
  fetchMock.mockResolvedValue(
    Response.json({ message: 'x', code: 'invalid_invite' }, { status: 404 }),
  );
  expect(await acceptInvite('tok')).toEqual({ ok: false, code: 'invalid_invite' });
  expect(jar.set).not.toHaveBeenCalled();
});

test('leaving and skipping end onboarding', async () => {
  fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
  expect(await leaveHousehold(id, { deleteIfLast: false })).toEqual({ ok: true });
  expect(saved()).toEqual({ barakah_onboarded: '1' });
  jar.set.mockClear();
  await skipHousehold();
  expect(saved()).toEqual({ barakah_onboarded: '1' });
});

test.each([true, false])(
  'leaving tells the API whether deleting was agreed to: %s',
  async (yes) => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await leaveHousehold(id, { deleteIfLast: yes });
    const [url, init] = fetchMock.mock.lastCall ?? [];
    expect(url).toBe(`http://api/api/households/${id}/leave`);
    expect(JSON.parse(init.body)).toEqual({ deleteIfLast: yes });
  },
);

test('inviting gives the token; removing needs no answer', async () => {
  fetchMock.mockResolvedValueOnce(
    Response.json({ id, token: 'tok', expiresAt: '2027-01-01T00:00:00.000Z' }, { status: 201 }),
  );
  expect(await createInvite(id, 'viewer')).toEqual({ ok: true, id, token: 'tok' });
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
  expect(await removeMember(id, 'u2')).toEqual({ ok: true });
  expect(fetchMock.mock.calls[1]).toEqual([
    `http://api/api/households/${id}/members/u2`,
    expect.objectContaining({ method: 'DELETE' }),
  ]);
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
  expect(await cancelInvite(id, 'i/2')).toEqual({ ok: true });
  expect(fetchMock.mock.calls[2]).toEqual([
    `http://api/api/households/${id}/invites/i%2F2`,
    expect.objectContaining({ method: 'DELETE' }),
  ]);
});

test('an ended session leads to the sign-in page and back again', async () => {
  fetchMock.mockResolvedValue(Response.json({}, { status: 401 }));
  await expect(acceptInvite('tok')).rejects.toThrow('redirect /signin?next=%2Finvite%2Ftok');
});
