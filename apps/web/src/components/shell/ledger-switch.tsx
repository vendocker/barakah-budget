'use client';

import type { LedgerKind } from '@barakah/shared';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { House, Lock } from 'lucide-react';
import Link from 'next/link';
import { control } from './styles';
import { useViewedMonth } from './use-viewed-month';

/** Household | My account. Which household it is, is chosen in the menu. */
export function LedgerSwitch({
  kind,
  hasHousehold,
  timezone,
  earliest,
}: {
  kind: LedgerKind;
  hasHousehold: boolean;
  timezone: string;
  earliest: string | null;
}) {
  const { t } = useI18n();
  const { search } = useViewedMonth(timezone, earliest);
  const halves = [
    ...(hasHousehold ? [{ to: 'household', label: t.ledger.household, Icon: House } as const] : []),
    { to: 'personal', label: t.ledger.personal, Icon: Lock } as const,
  ];
  return (
    <nav
      aria-label={t.shell.ledgers}
      className="flex min-w-0 flex-1 rounded-full border border-solid border-border bg-card p-1"
    >
      {halves.map(({ to, label, Icon }) => (
        <Link
          key={to}
          data-slot="button"
          href={`/ledger/${to}/plan${search}`}
          aria-current={to === kind ? 'true' : undefined}
          className={cn(
            control,
            // The pseudo-element makes the 36px half a 44px touch target.
            'relative flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-full text-sm after:absolute after:-inset-y-1 after:inset-x-0',
            to === kind
              ? 'bg-primary font-semibold text-primary-foreground'
              : 'font-medium text-muted-foreground',
          )}
        >
          <Icon aria-hidden="true" className="size-4 shrink-0" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
