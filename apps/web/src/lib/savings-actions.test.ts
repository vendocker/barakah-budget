import { SESSION_COOKIE_NAME } from '@barakah/shared';
import { revalidatePath } from 'next/cache';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
  addCustomSector,
  addFamilySector,
  closeMonth,
  deleteSector,
  moveMoney,
  setSplits,
  updateSector,
  withdrawMoney,
} from './savings-actions';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', () => ({
  cookies: async () => new Map([[SESSION_COOKIE_NAME, { value: 's' }]]),
  headers: async () => new Headers(),
}));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('../config/env', () => ({ loadWebEnv: () => ({ API_INTERNAL_URL: 'http://api' }) }));

const saved = {
  id: '6a1f2b9e-1c2d-4e5f-8a9b-0c1d2e3f4a5b',
  name: 'Hajj',
  kind: 'custom',
  targetMinor: null,
  splitPercent: null,
  splitAmountMinor: null,
  sort: 100,
  balanceMinor: 0,
};
const fetchMock = vi.fn();
const answer = (body: unknown, status = 200) =>
  fetchMock.mockImplementation(async () =>
    status === 204 ? new Response(null, { status }) : Response.json(body, { status }),
  );
const lastCall = () => {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
  return [init.method, url, init.body && JSON.parse(init.body as string)];
};

beforeEach(() => vi.stubGlobal('fetch', fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

test('each change goes to the ledger and shows on the page', async () => {
  answer(saved, 201);
  expect(await addCustomSector('L', 'Hajj')).toEqual({ ok: true });
  expect(lastCall()).toEqual([
    'POST',
    'http://api/ledgers/L/sectors',
    { kind: 'custom', name: 'Hajj' },
  ]);
  expect(await addFamilySector('L')).toBe(saved.id);
  expect(lastCall()).toEqual(['POST', 'http://api/ledgers/L/sectors', { kind: 'family' }]);
  expect(await updateSector('L', 'a/b', { targetMinor: 5 })).toEqual({ ok: true });
  expect(lastCall()).toEqual(['PATCH', 'http://api/ledgers/L/sectors/a%2Fb', { targetMinor: 5 }]);

  answer(null, 204);
  expect(await deleteSector('L', 's')).toEqual({ ok: true });
  expect(lastCall()).toEqual(['DELETE', 'http://api/ledgers/L/sectors/s', undefined]);
  const splits = [{ sectorId: 's', percent: 5, amountMinor: null }];
  expect(await setSplits('L', splits)).toEqual({ ok: true });
  expect(lastCall()).toEqual(['PUT', 'http://api/ledgers/L/sector-splits', splits]);
  const entry = { month: '2026-11-01', amountMinor: 5 };
  expect(await withdrawMoney('L', { id: 'e', sectorId: 's', ...entry })).toEqual({ ok: true });
  expect(lastCall()).toEqual([
    'POST',
    'http://api/ledgers/L/sector-entries/withdraw',
    { id: 'e', sectorId: 's', ...entry },
  ]);
  expect(await moveMoney('L', { outId: 'o', inId: 'i', fromId: 's', toId: 't', ...entry })).toEqual(
    { ok: true },
  );
  expect(lastCall()).toEqual([
    'POST',
    'http://api/ledgers/L/sector-entries/move',
    { outId: 'o', inId: 'i', fromId: 's', toId: 't', ...entry },
  ]);
  expect(revalidatePath).toHaveBeenCalledTimes(7);
});

test('a sector someone else deleted goes from the screen too', async () => {
  answer({ message: 'x', code: 'sector_not_found' }, 404);
  expect(await deleteSector('L', 's')).toEqual({ ok: true });
  expect(await updateSector('L', 's', { name: 'x' })).toEqual({ ok: false });
  expect(revalidatePath).toHaveBeenCalledTimes(2);
});

test('a change refused because the screen is out of date shows the ledger afresh', async () => {
  answer({ message: 'x', code: 'sector_has_money' }, 409);
  expect(await deleteSector('L', 's')).toEqual({ ok: false });
  answer({ message: 'x', code: 'sector_cannot_split' }, 403);
  expect(await setSplits('L', [{ sectorId: 's', percent: 5 }])).toEqual({ ok: false });
  answer({ message: 'x', code: 'split_over_100' }, 400);
  expect(await setSplits('L', [{ sectorId: 's', percent: 5 }])).toEqual({ ok: false });
  expect(revalidatePath).toHaveBeenCalledTimes(3);
});

test('an entry whose id is taken shows the ledger afresh, with the first one in it', async () => {
  answer({ message: 'x', code: 'id_taken' }, 409);
  const entry = { id: 'e', sectorId: 's', month: '2026-11-01', amountMinor: 5 };
  expect(await withdrawMoney('L', entry)).toEqual({ ok: false, code: 'id_taken' });
  expect(revalidatePath).toHaveBeenCalledTimes(1);
});

test('any other failure says so and leaves the page', async () => {
  answer({ message: 'x', code: 'read_only' }, 403);
  expect(await deleteSector('L', 's')).toEqual({ ok: false, denied: true });
  expect(revalidatePath).not.toHaveBeenCalled();
});

test('a family sector someone else just added is shown, so that trying again finds it', async () => {
  answer({ message: 'x', code: 'family_exists' }, 409);
  expect(await addFamilySector('L')).toBeNull();
  expect(revalidatePath).toHaveBeenCalledTimes(1);
});

test('closing a month shows the money in the sectors', async () => {
  answer(null, 204);
  const entries = [{ sectorId: 's', amountMinor: 5 }];
  expect(await closeMonth('L', '2026-10-01', entries)).toEqual({ ok: true });
  expect(lastCall()).toEqual(['POST', 'http://api/ledgers/L/months/2026-10-01/close', { entries }]);
  expect(revalidatePath).toHaveBeenCalledTimes(1);
});

test('a month already closed, or a sector that is gone, shows the ledger afresh', async () => {
  for (const [status, code] of [
    [409, 'month_already_closed'],
    [403, 'sector_not_in_ledger'],
  ] as const) {
    answer({ message: 'x', code }, status);
    expect(await closeMonth('L', '2026-10-01', [])).toEqual({ ok: false, code });
  }
  expect(revalidatePath).toHaveBeenCalledTimes(2);
  answer({ message: 'x', code: 'month_not_ended' }, 400);
  expect(await closeMonth('L', '2026-10-01', [])).toEqual({ ok: false, code: 'month_not_ended' });
  expect(revalidatePath).toHaveBeenCalledTimes(2);
});
