import { SESSION_COOKIE_NAME } from '@barakah/shared';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { serverGet } from './server-api';
import { addExpense } from './expense-actions';
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
import { PATH_HEADER } from './signin-path';

const request = vi.hoisted(() => ({
  jar: new Map<string, { value: string }>(),
  headers: new Headers(),
}));
vi.mock('next/headers', () => ({
  cookies: async () => request.jar,
  headers: async () => request.headers,
}));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));
vi.mock('../config/env', () => ({ loadWebEnv: () => ({ API_INTERNAL_URL: 'http://api/api' }) }));

beforeEach(() => {
  request.jar.set(SESSION_COOKIE_NAME, { value: 'old' });
  request.headers = new Headers({ [PATH_HEADER]: '/invite/abc?x=1' });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({}, { status: 401 })));
});
afterEach(() => vi.unstubAllGlobals());

test('an ended session leads to the sign-in page and back again', async () => {
  const back = 'redirect /signin?next=%2Finvite%2Fabc%3Fx%3D1';
  await expect(serverGet('/x', z.object({}))).rejects.toThrow(back);
  request.jar.clear();
  await expect(serverGet('/x', z.object({}))).rejects.toThrow(back);
});

test('without a known address it is just the sign-in page', async () => {
  request.headers = new Headers();
  await expect(serverGet('/x', z.object({}))).rejects.toThrow(/redirect \/signin$/);
});

test('a signed-out expense save returns to the form with the viewed month', async () => {
  const path = '/ledger/household/expenses/new?m=2026-12-01';
  request.headers = new Headers({ [PATH_HEADER]: path });
  await expect(
    addExpense('ledger', {
      id: crypto.randomUUID(),
      spentOn: '2026-12-01',
      name: 'Tea',
      amountMinor: 100,
      paymentMethod: 'cash',
      planItemId: null,
      tier: 'need',
    }),
  ).rejects.toThrow('redirect /signin?next=' + encodeURIComponent(path));
});
