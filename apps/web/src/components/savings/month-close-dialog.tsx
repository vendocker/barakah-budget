'use client';

import {
  type CloseEntry,
  formatTaka,
  parseAmount,
  type Sector,
  suggestAllocation,
} from '@barakah/shared';
import { useI18n } from '@barakah/ui/i18n/client';
import { useId, useRef, useState, useTransition } from 'react';
import type { EntryResult } from '../../lib/expense-actions';
import { sectorDisplayName } from '../../lib/sector-name';
import { FormError } from '../auth/parts';
import { AmountInput, amountText } from '../ledger/amount-input';
import { Field, FormSheet } from './parts';

/** Paisa; an empty field is nothing, and null is no amount. */
function amountOf(text: string): number | null {
  if (!text.trim()) return 0;
  const parsed = parseAmount(text);
  return parsed.ok ? parsed.value : null;
}

/**
 * Asks how much of a finished month's savings went to each sector, filled in from the split. What is
 * not allocated is added to the unallocated sector, so nothing disappears. What they typed stays
 * when `savedMinor` or `sectors` change.
 */
export function MonthCloseDialog({
  month,
  savedMinor,
  sectors,
  onSubmit,
  onLater,
}: {
  month: string;
  savedMinor: number;
  sectors: Sector[];
  onSubmit: (entries: CloseEntry[]) => Promise<EntryResult>;
  onLater: () => void;
}) {
  const { t, locale, fmt } = useI18n();
  const [fields, setFields] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      suggestAllocation(savedMinor, sectors).map((a) => [a.sectorId, amountText(a.amountMinor)]),
    ),
  );
  const introId = useId();
  const [busy, startTransition] = useTransition();
  const sending = useRef(false);
  const [error, setError] = useState<string>();

  const saved = Math.max(savedMinor, 0);
  const rows = saved
    ? sectors.map((sector) => ({ sector, amount: amountOf(fields[sector.id] ?? '') }))
    : [];
  const invalid = rows.some((r) => r.amount === null);
  const total = rows.reduce((sum, r) => sum + (r.amount ?? 0), 0);
  const over = Math.max(total - saved, 0);
  const rest = invalid ? 0 : Math.max(saved - total, 0);
  const taka = (minor: number) => formatTaka(minor, locale);

  function reason({ code, denied }: EntryResult): string {
    if (code === 'month_not_ended') return t.savings.close.notEnded;
    if (code === 'sector_not_in_ledger') return t.savings.close.sectorGone;
    return denied ? t.errors.noLongerAllowed : t.savings.close.failed;
  }

  function confirm() {
    if (sending.current) return;
    sending.current = true;
    setError(undefined);
    const sink = sectors.find((s) => s.kind === 'unallocated') ?? sectors[0];
    const entries = rows
      .map(({ sector, amount }) => ({
        sectorId: sector.id,
        amountMinor: (amount ?? 0) + (sector === sink ? rest : 0),
      }))
      .filter((e) => e.amountMinor > 0);
    startTransition(async () => {
      const result = await onSubmit(entries).catch((): EntryResult => ({ ok: false }));
      sending.current = false;
      startTransition(() => {
        if (!result.ok) setError(reason(result));
      });
    });
  }

  return (
    <FormSheet
      title={t.savings.close.title(fmt.month(month))}
      describedBy={introId}
      submitLabel={t.savings.close.confirm}
      cancelLabel={t.savings.close.later}
      error={error}
      busy={busy}
      blocked={invalid || over > 0}
      onSubmit={confirm}
      onClose={onLater}
    >
      <p id={introId} className="text-[15px] text-muted-foreground">
        {saved
          ? t.savings.close.intro(taka(saved), t.savings.suggestionLabel)
          : t.savings.close.nothingSaved}
      </p>
      {rows.map(({ sector, amount }) => (
        <Field key={sector.id} label={sectorDisplayName(sector, t)}>
          {(id) => (
            <AmountInput
              id={id}
              readOnly={busy}
              aria-invalid={amount === null || undefined}
              value={fields[sector.id] ?? ''}
              onValueChange={(text) => setFields((now) => ({ ...now, [sector.id]: text }))}
            />
          )}
        </Field>
      ))}
      {saved > 0 && (
        <div className="flex flex-col gap-1 text-sm text-muted-foreground">
          <p role="status" className="font-medium text-foreground">
            {t.savings.close.allocated(taka(total), taka(saved))}
          </p>
          {rest > 0 && <p>{t.savings.close.rest(taka(rest))}</p>}
        </div>
      )}
      {over > 0 && <FormError>{t.savings.close.tooMuch(taka(over))}</FormError>}
      {invalid && <FormError>{t.savings.invalidAmount}</FormError>}
    </FormSheet>
  );
}
