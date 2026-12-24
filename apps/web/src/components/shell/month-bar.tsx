'use client';

import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { control } from './styles';
import { useViewedMonth } from './use-viewed-month';

/** The month on screen, with arrows to the months next to it. */
export function MonthBar({ timezone, earliest }: { timezone: string; earliest: string | null }) {
  const { t, fmt } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const { month, prev, next } = useViewedMonth(timezone, earliest);

  const arrow = (label: string, to: string | null, Icon: typeof ChevronLeft) => (
    <button
      type="button"
      data-slot="button"
      aria-label={label}
      // Not `disabled`: each arrow switches itself off when used, and would lose the focus.
      aria-disabled={!to}
      onClick={() => to && router.replace(`${pathname}?m=${to}`)}
      className={cn(
        control,
        'flex size-11 items-center justify-center rounded-full text-muted-foreground aria-disabled:cursor-default aria-disabled:opacity-40',
      )}
    >
      <Icon aria-hidden="true" className="size-5" />
    </button>
  );

  return (
    <div className="flex items-center justify-between px-3">
      {arrow(t.ledger.monthPrev, prev, ChevronLeft)}
      <p aria-live="polite" className="text-base leading-[1.333]! font-semibold">
        {fmt.month(month)}
      </p>
      {arrow(t.ledger.monthNext, next, ChevronRight)}
    </div>
  );
}
