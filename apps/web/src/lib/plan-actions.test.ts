import { SESSION_COOKIE_NAME } from '@barakah/shared';
import { revalidatePath } from 'next/cache';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
  addPlanItem,
  deletePlanItem,
  getVerdict,
  saveVerdict,
  updatePlanItem,
} from './plan-actions';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', () => ({
  cookies: async () => new Map([[SESSION_COOKIE_NAME, { value: 's' }]]),
  headers: async () => new Headers(),
}));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('../config/env', () => ({ loadWebEnv: () => ({ API_INTERNAL_URL: 'http://api' }) }));

const item = {
  month: '2026-12-01',
  name: 'Rice',
  quantity: '1.5',
  unitPriceMinor: 7300,
  tier: 'necessity' as const,
  excess: false,
};
const saved = {
  ...item,
  id: '6a1f2b9e-1c2d-4e5f-8a9b-0c1d2e3f4a5b',
  itemKey: 'rice',
  createdBy: null,
  createdAt: '2026-12-24T10:00:00.000Z',
};
const answers = { halal: true as const, risk: true, excess: false };
const verdict = { itemKey: 'tea / x', tier: 'necessity', answers, overrideReason: null };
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

test('each change goes to the ledger and shows on all its tabs', async () => {
  answer(saved);
  expect(await addPlanItem('L', item)).toEqual({ ok: true });
  expect(lastCall()).toEqual(['POST', 'http://api/ledgers/L/plan-items', item]);
  const changes = { quantity: '2', unitPriceMinor: 5 };
  expect(await updatePlanItem('L', 'a/b', changes)).toEqual({ ok: true });
  expect(lastCall()).toEqual(['PATCH', 'http://api/ledgers/L/plan-items/a%2Fb', changes]);
  answer(null, 204);
  expect(await deletePlanItem('L', 'i')).toEqual({ ok: true });
  expect(lastCall()).toEqual(['DELETE', 'http://api/ledgers/L/plan-items/i', undefined]);
  expect(vi.mocked(revalidatePath).mock.calls).toEqual(
    Array.from({ length: 3 }, () => ['/(app)/ledger/[kind]', 'layout']),
  );
});

test('an item someone else deleted goes from the screen too', async () => {
  answer({ message: 'x', code: 'plan_item_not_found' }, 404);
  expect(await deletePlanItem('L', 'i')).toEqual({ ok: true });
  expect(await updatePlanItem('L', 'i', { quantity: '2' })).toEqual({ ok: false });
  fetchMock.mockResolvedValueOnce(
    Response.json({ message: 'x', code: 'read_only' }, { status: 403 }),
  );
  expect(await deletePlanItem('L', 'i')).toEqual({ ok: false, denied: true });
  expect(revalidatePath).toHaveBeenCalledTimes(2);
});

test('a verdict is read and saved under its key', async () => {
  answer(verdict);
  expect(await getVerdict('L', 'tea / x')).toEqual(verdict);
  expect(lastCall()).toEqual(['GET', 'http://api/ledgers/L/verdicts/tea%20%2F%20x', undefined]);
  expect(await saveVerdict('L', 'tea / x', { tier: 'necessity', answers })).toEqual({ ok: true });
  expect(lastCall()).toEqual([
    'PUT',
    'http://api/ledgers/L/verdicts/tea%20%2F%20x',
    { tier: 'necessity', answers },
  ]);
  // Nothing on screen shows verdicts.
  expect(revalidatePath).not.toHaveBeenCalled();
});

test('without a verdict, or when it cannot be read, the questions are asked', async () => {
  answer({ message: 'x', code: 'verdict_not_found' }, 404);
  expect(await getVerdict('L', 'x')).toBeNull();
  fetchMock.mockRejectedValue(new Error('offline'));
  expect(await getVerdict('L', 'x')).toBeNull();
  expect(await saveVerdict('L', 'x', { tier: 'need', answers })).toEqual({ ok: false });
});
