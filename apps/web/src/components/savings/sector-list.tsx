'use client';

import { formatTaka, type Sector } from '@barakah/shared';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import {
  ArrowDown,
  ArrowLeftRight,
  BookOpen,
  ChartPie,
  Info,
  type LucideIcon,
  Plus,
} from 'lucide-react';
import { useState } from 'react';
import { useListHeading } from '../ledger/use-focus';
import { useReligiousContent } from '../religious-content';
import { control } from '../shell/styles';
import { AddSectorForm, MoveForm, WithdrawForm } from './money-forms';
import { SectorRow } from './sector-row';
import { SplitEditor } from './split-editor';
import { SunnahTemplate } from './sunnah-template';

interface SavingsProps {
  ledgerId: string;
  month: string;
  sectors: Sector[];
  /** What the ledger spends in a month, when known. */
  averageMinor: number | null;
  canWrite: boolean;
}

/**
 * The savings tab (Savings.html). Unsaved drafts belong to one ledger and month: switching either
 * starts afresh.
 */
export function SectorList(props: SavingsProps) {
  return <Savings key={`${props.ledgerId}:${props.month}`} {...props} />;
}

function Savings({ ledgerId, month, sectors, averageMinor, canWrite }: SavingsProps) {
  const { t, locale } = useI18n();
  const heading = useListHeading(sectors.length);
  const [sheet, setSheet] = useState<'add' | 'withdraw' | 'move' | 'split' | 'sunnah'>();
  const religious = useReligiousContent();
  const close = () => setSheet(undefined);
  const total = sectors.reduce((sum, s) => sum + s.balanceMinor, 0);

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <h1
          ref={heading}
          tabIndex={-1}
          className="font-sans text-lg leading-6! font-semibold shadow-none! outline-none"
        >
          {t.savings.title}
        </h1>
        {canWrite && (
          <button
            type="button"
            data-slot="button"
            aria-label={t.savings.addButton}
            aria-haspopup="dialog"
            onClick={() => setSheet('add')}
            className={cn(
              control,
              'flex size-11 shrink-0 items-center justify-center rounded-full border border-solid border-border-strong text-foreground',
            )}
          >
            <Plus aria-hidden="true" className="size-5" />
          </button>
        )}
      </div>

      <div className="rounded-[18px] border border-solid border-border bg-card p-4">
        <p className="text-[13px] leading-[18px]! text-muted-foreground">{t.savings.total}</p>
        <p className="text-[32px] leading-[1.35]! font-semibold wrap-break-word text-savings">
          {formatTaka(total, locale)}
        </p>
        <p className="mt-1 text-[13px] leading-[18px]! text-muted-foreground">
          {t.savings.recordNote}
        </p>
      </div>

      {(canWrite || religious) && (
        <div className="flex gap-2">
          {canWrite && (
            <>
              <Action
                icon={ArrowDown}
                label={t.savings.withdrawTitle}
                onClick={() => setSheet('withdraw')}
              />
              <Action
                icon={ArrowLeftRight}
                label={t.savings.moveButton}
                onClick={() => setSheet('move')}
              />
              <Action
                icon={ChartPie}
                label={t.savings.editSplits}
                onClick={() => setSheet('split')}
              />
            </>
          )}
          {religious && (
            <Action
              icon={BookOpen}
              label={t.savings.sunnah.button}
              onClick={() => setSheet('sunnah')}
            />
          )}
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-solid border-border bg-card">
        <p className="flex items-start gap-2 px-3.5 py-2.5 text-[13px] leading-[18px]! text-muted-foreground">
          <Info aria-hidden="true" className="mt-px size-4 shrink-0" />
          {t.savings.suggestionNote}
        </p>
        <ul className="m-0 list-none p-0">
          {sectors.map((s) => (
            <SectorRow
              key={s.id}
              ledgerId={ledgerId}
              sector={s}
              averageMinor={averageMinor}
              canWrite={canWrite}
            />
          ))}
        </ul>
      </section>

      {sheet === 'add' && <AddSectorForm ledgerId={ledgerId} onClose={close} />}
      {sheet === 'withdraw' && (
        <WithdrawForm ledgerId={ledgerId} month={month} sectors={sectors} onClose={close} />
      )}
      {sheet === 'move' && (
        <MoveForm ledgerId={ledgerId} month={month} sectors={sectors} onClose={close} />
      )}
      {sheet === 'split' && <SplitEditor ledgerId={ledgerId} sectors={sectors} onClose={close} />}
      {sheet === 'sunnah' && (
        <SunnahTemplate ledgerId={ledgerId} sectors={sectors} canWrite={canWrite} onClose={close} />
      )}
    </div>
  );
}

function Action({
  icon: Icon,
  label,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-slot="button"
      aria-haspopup="dialog"
      onClick={onClick}
      className={cn(
        control,
        'flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[14px] border border-solid border-border bg-card px-1 py-2 text-center text-[13px] font-medium text-foreground',
      )}
    >
      <Icon aria-hidden="true" className="size-5 shrink-0" />
      {label}
    </button>
  );
}
