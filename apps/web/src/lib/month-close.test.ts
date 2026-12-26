// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { getClosedMonths, getMonths, getSaved, getSectors } from './month-close';

const fetchMock = vi.fn();
const answer = (body: unknown, status = 200) =>
  fetchMock.mockImplementation(async () => Response.json(body, { status }));
const asked = () => fetchMock.mock.calls.map(([url]) => url);

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  window.__BARAKAH_CONFIG__ = { apiUrl: 'http://api' } as typeof window.__BARAKAH_CONFIG__;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  delete window.__BARAKAH_CONFIG__;
});

test('reads what the month close needs from the ledger', async () => {
  answer(['2026-10-01']);
  expect(await getMonths('a/b')).toEqual(['2026-10-01']);
  expect(await getClosedMonths('L')).toEqual(['2026-10-01']);
  answer([]);
  expect(await getSectors('L')).toEqual([]);
  answer({
    month: '2026-10-01',
    savingGoalMinor: 0,
    incomeLines: [],
    status: { income: 9, plannedLeft: 0, spent: 2, availableNow: 7, saved: 7, savingGoal: 0 },
    suggestedSavingGoalMinor: null,
    earliestMonth: null,
  });
  expect(await getSaved('L', '2026-10-01')).toBe(7);
  expect(asked()).toEqual([
    'http://api/ledgers/a%2Fb/months',
    'http://api/ledgers/L/month-closes',
    'http://api/ledgers/L/sectors',
    'http://api/ledgers/L/months/2026-10-01',
  ]);
});

test('gives null for what cannot be read', async () => {
  answer({ message: 'x' }, 500);
  expect(await getMonths('L')).toBeNull();
  expect(await getSaved('L', '2026-10-01')).toBeNull();
});
