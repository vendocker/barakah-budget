import type { LedgerSummary } from '@barakah/shared';
import { expect, it, vi } from 'vitest';
import HomePage from './page';

const data = vi.hoisted(() => ({
  ledgers: null as unknown,
  onboarded: false,
}));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));
vi.mock('../lib/ledger-data', () => ({
  getSignedInLedgers: async () => {
    if (data.ledgers instanceof Error) throw data.ledgers;
    return data.ledgers;
  },
  getSelectedHousehold: async () => null,
  getOnboarded: async () => data.onboarded,
}));

const personal: LedgerSummary = { id: 'p', kind: 'personal', household: null, canWrite: true };
const home: LedgerSummary = {
  id: 'l',
  kind: 'household',
  household: { id: 'h', name: 'Home', ownerId: 'o', role: 'partner' },
  canWrite: true,
};

function open(ledgers: LedgerSummary[] | null | Error, onboarded = false) {
  data.ledgers = ledgers;
  data.onboarded = onboarded;
  return HomePage();
}

it('sends signed-out visitors, and those with a stale session, to sign in', () =>
  expect(open(null)).rejects.toThrow(/^redirect \/signin$/));
it('sends members to their household', () =>
  expect(open([personal, home])).rejects.toThrow(/^redirect \/ledger\/household$/));
it('sends someone new to onboarding', () =>
  expect(open([personal])).rejects.toThrow(/^redirect \/onboarding$/));
it('sends someone past onboarding without a household to their own ledger', () =>
  expect(open([personal], true)).rejects.toThrow(/^redirect \/ledger\/personal$/));
it('shows the error page when the API fails, instead of asking to sign in again', () =>
  expect(open(new Error('API down'))).rejects.toThrow(/^API down$/));
