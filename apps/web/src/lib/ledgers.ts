import type { LedgerSummary } from '@barakah/shared';

/** Remembers which household the ledger shows on this device (household id). */
export const HOUSEHOLD_COOKIE = 'barakah_household';

/**
 * The household ledger to show: the chosen one while the user still belongs to it, else the first
 * (the API lists the household they run before the ones they only view). Null without a household.
 */
export function pickHousehold(
  ledgers: LedgerSummary[],
  selectedId: string | null,
): LedgerSummary | null {
  const households = ledgers.filter((l) => l.household);
  return households.find((l) => l.household?.id === selectedId) ?? households[0] ?? null;
}

/**
 * Where a signed-in visitor to `/` goes: the household, else onboarding the first time and the
 * personal ledger once they skipped it, left a household or were removed from one.
 */
export function homeTarget(
  ledgers: LedgerSummary[],
  selectedId: string | null,
  onboarded: boolean,
): '/ledger/household' | '/ledger/personal' | '/onboarding' {
  if (pickHousehold(ledgers, selectedId)) return '/ledger/household';
  return onboarded ? '/ledger/personal' : '/onboarding';
}
