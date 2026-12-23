import { expect, test, vi } from 'vitest';
import { HOUSEHOLD_COOKIE } from './ledgers';
import { selectHousehold } from './select-household';

const set = vi.hoisted(() => vi.fn());
vi.mock('next/headers', () => ({ cookies: async () => ({ set }) }));

test('remembers the household for a year, on every page', async () => {
  await selectHousehold('h1');
  expect(set).toHaveBeenCalledWith(
    HOUSEHOLD_COOKIE,
    'h1',
    expect.objectContaining({ path: '/', maxAge: 31_536_000 }),
  );
});
