import type { CategoryKind } from '@barakah/shared';

export interface KindSum {
  accountId: string;
  kind: CategoryKind;
  _sum: { amountMinor: bigint | null };
}

/** From per-account, per-kind sums: a function giving opening + income - expense for an account. */
export function balancesByAccount(sums: KindSum[]): (accountId: string, opening: bigint) => bigint {
  const net = new Map<string, bigint>();
  for (const s of sums) {
    const amount = s._sum.amountMinor ?? 0n;
    net.set(s.accountId, (net.get(s.accountId) ?? 0n) + (s.kind === 'INCOME' ? amount : -amount));
  }
  return (accountId, opening) => opening + (net.get(accountId) ?? 0n);
}
