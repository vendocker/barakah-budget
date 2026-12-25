import { SESSION_COOKIE_NAME } from '@barakah/shared';
import { revalidatePath } from 'next/cache';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { addIncomeLine, deleteIncomeLine, setSavingGoal, updateIncomeLine } from './income-actions';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', () => ({
  cookies: async () => new Map([[SESSION_COOKIE_NAME, { value: 's' }]]),
  headers: async () => new Headers(),
}));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('../config/env', () => ({ loadWebEnv: () => ({ API_INTERNAL_URL: 'http://api' }) }));

const id = '6a1f2b9e-1c2d-4e5f-8a9b-0c1d2e3f4a5b';
const line = { label: 'Salary', amountMinor: 100, kind: 'exact' as const };
const fetchMock = vi.fn();
const lastCall = () => {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
  return [init.method, url, init.body && JSON.parse(init.body as string)];
};

beforeEach(() => vi.stubGlobal('fetch', fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

test('each change goes to the ledger and shows on all its tabs', async () => {
  fetchMock.mockImplementation(async () => Response.json({ id, ...line }));
  expect(await addIncomeLine('L', { month: '2026-12-01', ...line })).toEqual({ ok: true });
  expect(lastCall()).toEqual([
    'POST',
    'http://api/ledgers/L/income-lines',
    { month: '2026-12-01', ...line },
  ]);
  expect(await updateIncomeLine('L', 'a/b', line)).toEqual({ ok: true });
  expect(lastCall()).toEqual(['PATCH', 'http://api/ledgers/L/income-lines/a%2Fb', line]);

  fetchMock.mockImplementation(async () => new Response(null, { status: 204 }));
  expect(await deleteIncomeLine('L', 'i')).toEqual({ ok: true });
  expect(lastCall()).toEqual(['DELETE', 'http://api/ledgers/L/income-lines/i', undefined]);

  fetchMock.mockImplementation(async () => Response.json({}));
  expect(await setSavingGoal('L', '2026-12-01', 5)).toEqual({ ok: true });
  expect(lastCall()).toEqual([
    'PATCH',
    'http://api/ledgers/L/months/2026-12-01',
    { savingGoalMinor: 5 },
  ]);

  expect(vi.mocked(revalidatePath).mock.calls).toEqual(
    Array.from({ length: 4 }, () => ['/(app)/ledger/[kind]', 'layout']),
  );
});

test('a refusal changes nothing on screen', async () => {
  fetchMock.mockImplementation(async () =>
    Response.json({ message: 'x', code: 'read_only' }, { status: 403 }),
  );
  expect(await setSavingGoal('L', '2026-12-01', 5)).toEqual({ ok: false, denied: true });
  expect(await deleteIncomeLine('L', 'i')).toEqual({ ok: false, denied: true });
  expect(revalidatePath).not.toHaveBeenCalled();
});

test.each([
  ['ledger_not_found', 404, { ok: false, denied: true }],
  [undefined, 500, { ok: false }],
])('tells a budget they lost (%s) from a passing failure', async (code, status, result) => {
  fetchMock.mockResolvedValue(Response.json({ message: 'x', code }, { status }));
  expect(await addIncomeLine('L', { month: '2026-12-01', ...line })).toEqual(result);
});

test('a line someone else deleted goes from the screen too', async () => {
  fetchMock.mockImplementation(async () =>
    Response.json({ message: 'x', code: 'income_line_not_found' }, { status: 404 }),
  );
  expect(await deleteIncomeLine('L', 'i')).toEqual({ ok: true });
  expect(await updateIncomeLine('L', 'i', line)).toEqual({ ok: false });
  expect(revalidatePath).toHaveBeenCalledTimes(2);
});
