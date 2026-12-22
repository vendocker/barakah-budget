import { DateOnlySchema } from '@barakah/shared';
import { z } from 'zod';

export interface TransactionFilters {
  from?: string;
  to?: string;
  accountId?: string;
  categoryId?: string;
  cursor?: string;
}

const FIELDS: Record<keyof TransactionFilters, z.ZodType<string>> = {
  from: DateOnlySchema,
  to: DateOnlySchema,
  accountId: z.uuid(),
  categoryId: z.uuid(),
  cursor: z.uuid(),
};
const ORDER = Object.keys(FIELDS) as (keyof TransactionFilters)[];

/**
 * URL search params to filters. Invalid values are dropped (and named) rather than failing the page,
 * so a hand-edited or stale link still shows something useful.
 */
export function parseTransactionFilters(params: Record<string, string | string[] | undefined>): {
  filters: TransactionFilters;
  invalid: (keyof TransactionFilters)[];
} {
  const filters: TransactionFilters = {};
  const invalid: (keyof TransactionFilters)[] = [];
  for (const key of ORDER) {
    const raw = params[key];
    if (raw === undefined || raw === '') continue;
    const parsed = typeof raw === 'string' ? FIELDS[key].safeParse(raw.trim()) : null;
    if (parsed?.success) filters[key] = parsed.data;
    else invalid.push(key);
  }
  if (filters.from && filters.to && filters.from > filters.to) {
    delete filters.from;
    invalid.push('from');
  }
  return { filters, invalid };
}

/** Filters (+ extras such as limit) to a query string in a fixed order. */
export function filtersToQuery(
  filters: TransactionFilters,
  extra: Record<string, string | number> = {},
): string {
  const q = new URLSearchParams();
  for (const key of ORDER) {
    const v = filters[key];
    if (v) q.set(key, v);
  }
  for (const [k, v] of Object.entries(extra)) q.set(k, String(v));
  return q.toString();
}
