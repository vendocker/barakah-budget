'use client';

import type { LedgerKind } from '@barakah/shared';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { Banknote, ClipboardList, ReceiptText, Wallet } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { control } from './styles';
import { useViewedMonth } from './use-viewed-month';

const TABS = [
  ['plan', ClipboardList],
  ['expenses', ReceiptText],
  ['savings', Wallet],
  ['income', Banknote],
] as const;

export function BottomNav({
  kind,
  timezone,
  earliest,
}: {
  kind: LedgerKind;
  timezone: string;
  earliest: string | null;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const { search } = useViewedMonth(timezone, earliest);
  return (
    <nav
      aria-label={t.shell.sections}
      className="fixed inset-x-0 bottom-0 z-10 mx-auto flex w-full max-w-[480px] border-0 border-t border-solid border-border bg-nav px-2 pt-1.5 pb-[max(14px,env(safe-area-inset-bottom))]"
    >
      {TABS.map(([tab, Icon]) => {
        const href = `/ledger/${kind}/${tab}`;
        const active = pathname === href;
        return (
          <Link
            key={tab}
            data-slot="button"
            aria-current={active ? 'page' : undefined}
            href={`${href}${search}`}
            className={cn(
              control,
              'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg text-xs focus-visible:-outline-offset-2',
              active ? 'text-primary' : 'text-muted-foreground',
            )}
          >
            <Icon aria-hidden="true" className="size-5" />
            {t.ledger.tabs[tab]}
          </Link>
        );
      })}
    </nav>
  );
}
