'use client';

import { useI18n } from '@barakah/ui/i18n/client';

/** An amount in minor units. `kind` adds a +/− sign and colour; otherwise negatives turn red. */
export function Money({
  minor,
  currency,
  kind,
  tone,
}: {
  minor: number;
  currency: string;
  kind?: 'INCOME' | 'EXPENSE';
  /** Colour without a sign (e.g. monthly income/spending totals). */
  tone?: 'income' | 'expense';
}) {
  const { t, fmt } = useI18n();
  const text = fmt.money(minor, currency);
  if (kind) {
    return (
      <span className={`money money--${kind.toLowerCase()}`}>
        <span aria-hidden="true">{kind === 'INCOME' ? '+' : '−'}</span>
        <span className="sr-only">{kind === 'INCOME' ? t.kinds.srIncome : t.kinds.srExpense} </span>
        {text}
      </span>
    );
  }
  const cls = tone ? `money--${tone}` : minor < 0 ? 'money--negative' : '';
  return <span className={`money ${cls}`}>{text}</span>;
}
