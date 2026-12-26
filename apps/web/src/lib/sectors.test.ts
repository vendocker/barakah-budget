import { SESSION_COOKIE_NAME } from '@barakah/shared';
import { afterEach, expect, test, vi } from 'vitest';
import { getSavings } from './sectors';

vi.mock('next/headers', () => ({
  cookies: async () => new Map([[SESSION_COOKIE_NAME, { value: 's' }]]),
  headers: async () => new Headers(),
}));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('../config/env', () => ({ loadWebEnv: () => ({ API_INTERNAL_URL: 'http://api' }) }));

const answer = (average: () => Response) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      url === 'http://api/ledgers/L/average-spent?month=2026-11-01' ? average() : Response.json([]),
    ),
  );
afterEach(() => vi.unstubAllGlobals());

test('the tab has the sectors and the average spending of its month', async () => {
  answer(() => Response.json({ averageMinor: 5 }));
  expect(await getSavings('L', '2026-11-01')).toEqual({ sectors: [], averageMinor: 5 });
});

test('without the average only the emergency range is missing', async () => {
  answer(() => Response.json({ message: 'x' }, { status: 500 }));
  expect(await getSavings('L', '2026-11-01')).toEqual({ sectors: [], averageMinor: null });
});
