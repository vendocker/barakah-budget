import type { CategoryKind } from '@barakah/shared';

/** YYYY-MM-DD for the local calendar date. */
export function toDateString(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** This month so far: first of the month through today. */
export function monthRange(now: Date): { from: string; to: string; label: string } {
  return {
    from: toDateString(new Date(now.getFullYear(), now.getMonth(), 1)),
    to: toDateString(now),
    label: now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
  };
}

export interface Summary {
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
  count: number;
}

export function summarize(items: { kind: CategoryKind; amountMinor: number }[]): Summary {
  let incomeMinor = 0;
  let expenseMinor = 0;
  for (const t of items) {
    if (t.kind === 'INCOME') incomeMinor += t.amountMinor;
    else expenseMinor += t.amountMinor;
  }
  return { incomeMinor, expenseMinor, netMinor: incomeMinor - expenseMinor, count: items.length };
}
