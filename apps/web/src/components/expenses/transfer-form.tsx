'use client';

import {
  entryBounds,
  monthKey,
  DateOnlySchema,
  parseAmount,
  type CreateTransferRequest,
} from '@barakah/shared';
import { Button } from '@barakah/ui/components/ui/button';
import { Input } from '@barakah/ui/components/ui/input';
import { Sheet } from '@barakah/ui/components/ui/sheet';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { ArrowLeftRight } from 'lucide-react';
import { useId, useState } from 'react';
import type { EntryResult } from '../../lib/expense-actions';
import { defaultEntryDate } from '../../lib/entry-date';
import { FormError } from '../auth/parts';
import { useEntrySave } from './use-entry-save';
import { control } from '../shell/styles';

export function TransferForm({
  personalLedgerId,
  householdLedgerId,
  month,
  first = month,
  otherFirst = month,
  timezone,
  now = new Date(),
  onSave,
}: {
  personalLedgerId: string;
  householdLedgerId: string;
  month: string;
  first?: string | null;
  otherFirst?: string | null;
  timezone: string;
  now?: Date;
  onSave: (body: CreateTransferRequest) => Promise<EntryResult>;
}) {
  const { t } = useI18n();
  const { min, max } = entryBounds(monthKey(now, timezone), first, otherFirst);
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [toHousehold, setToHousehold] = useState(true);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() =>
    month < min ? min : defaultEntryDate(now, timezone, month),
  );
  const [problem, setProblem] = useState<'amount' | 'date'>();
  const { entryId, busy, error, save } = useEntrySave(t.transfer.saveFailed);
  const parsed = parseAmount(amount);

  function submit() {
    if (busy) return;
    const validDate = DateOnlySchema.safeParse(date).success && date >= min && date <= max;
    setProblem(!parsed.ok || parsed.value <= 0 ? 'amount' : !validDate ? 'date' : undefined);
    if (!parsed.ok || parsed.value <= 0 || !validDate) return;
    save(
      () =>
        onSave({
          id: entryId,
          fromLedgerId: toHousehold ? personalLedgerId : householdLedgerId,
          toLedgerId: toHousehold ? householdLedgerId : personalLedgerId,
          amountMinor: parsed.value,
          transferredOn: date,
        }),
      () => {
        setAmount('');
        setOpen(false);
      },
    );
  }

  return (
    <>
      <button
        type="button"
        data-slot="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cn(
          control,
          'flex min-h-12 items-center justify-center gap-2 rounded-xl border border-solid border-border-strong bg-transparent px-3 text-[15px] font-medium text-foreground',
        )}
      >
        <ArrowLeftRight aria-hidden="true" className="size-5" />
        {t.transfer.title}:{' '}
        {toHousehold ? t.transfer.personalToHousehold : t.transfer.householdToPersonal}
      </button>
      {open && (
        <Sheet labelledBy={titleId} onClose={() => !busy && setOpen(false)}>
          <h2 id={titleId} className="font-sans text-xl font-semibold text-heading">
            {t.transfer.title}
          </h2>
          <fieldset className="flex flex-col gap-2 border-0 p-0">
            <legend className="text-sm font-medium">{t.transfer.directionField}</legend>
            <div className="grid grid-cols-1 gap-2">
              {[true, false].map((direction) => (
                <button
                  key={String(direction)}
                  type="button"
                  data-slot="button"
                  aria-pressed={toHousehold === direction}
                  disabled={busy}
                  onClick={() => setToHousehold(direction)}
                  className={cn(
                    control,
                    'min-h-11 rounded-xl border border-solid px-3 text-start text-sm',
                    toHousehold === direction
                      ? 'border-primary bg-primary font-semibold text-primary-foreground'
                      : 'border-border-strong',
                  )}
                >
                  {direction ? t.transfer.personalToHousehold : t.transfer.householdToPersonal}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="flex flex-col gap-2 text-sm font-medium">
            {t.transfer.amountField}
            <Input
              aria-label={t.transfer.amountField}
              inputMode="decimal"
              autoComplete="off"
              placeholder="৳"
              value={amount}
              readOnly={busy}
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>
          {problem === 'amount' && (
            <FormError>{parsed.ok ? t.transfer.zeroAmount : t.transfer.invalidAmount}</FormError>
          )}
          <label className="flex flex-col gap-2 text-sm font-medium">
            {t.transfer.dateField}
            <Input
              aria-label={t.transfer.dateField}
              type="date"
              min={min}
              max={max}
              value={date}
              readOnly={busy}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          {problem === 'date' && <FormError>{t.transfer.invalidDate}</FormError>}
          {error && <FormError>{error}</FormError>}
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="outline"
              aria-disabled={busy}
              onClick={() => !busy && setOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button type="button" aria-disabled={busy} onClick={submit}>
              {t.transfer.send}
            </Button>
          </div>
        </Sheet>
      )}
    </>
  );
}
