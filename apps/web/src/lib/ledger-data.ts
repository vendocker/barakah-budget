import {
  AccountSchema,
  AuthUserSchema,
  CategorySchema,
  LedgerSchema,
  type Transaction,
  TransactionPageSchema,
} from '@barakah/shared';
import { cache } from 'react';
import { filtersToQuery, type TransactionFilters } from './filters';
import { serverGet } from './server-api';

// cache(): the layout and the page share one fetch per request.
export const getMe = cache(() => serverGet('/auth/me', AuthUserSchema));

export const getLedger = cache(async () => {
  const ledgers = await serverGet('/ledgers', LedgerSchema.array());
  const ledger = ledgers[0];
  if (!ledger) throw new Error('No ledger found for this account');
  return ledger;
});

export const getAccounts = cache((ledgerId: string) =>
  serverGet(`/ledgers/${ledgerId}/accounts`, AccountSchema.array()),
);

export const getCategories = cache((ledgerId: string) =>
  serverGet(`/ledgers/${ledgerId}/categories`, CategorySchema.array()),
);

export function getTransactionPage(ledgerId: string, filters: TransactionFilters, limit: number) {
  return serverGet(
    `/ledgers/${ledgerId}/transactions?${filtersToQuery(filters, { limit })}`,
    TransactionPageSchema,
  );
}

/** Every transaction in a range (for monthly totals), following cursors; capped for safety. */
export async function getAllTransactions(
  ledgerId: string,
  filters: Omit<TransactionFilters, 'cursor'>,
  maxPages = 20,
): Promise<{ items: Transaction[]; complete: boolean }> {
  const items: Transaction[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < maxPages; page++) {
    const res = await getTransactionPage(ledgerId, { ...filters, cursor }, 100);
    items.push(...res.items);
    if (!res.nextCursor) return { items, complete: true };
    cursor = res.nextCursor;
  }
  return { items, complete: false };
}
