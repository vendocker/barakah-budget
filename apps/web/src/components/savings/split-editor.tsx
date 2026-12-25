'use client';

import { formatTaka, parseAmount, percentTotal, type Sector } from '@barakah/shared';
import { Input } from '@barakah/ui/components/ui/input';
import { useI18n } from '@barakah/ui/i18n/client';
import { useState } from 'react';
import { formatPercent } from '../../lib/format-percent';
import { setSplits } from '../../lib/savings-actions';
import { sectorDisplayName } from '../../lib/sector-name';
import { FormError } from '../auth/parts';
import { AmountInput, amountText } from '../ledger/amount-input';
import { useSave } from '../ledger/use-save';
import { Field, FormSheet, Select } from './parts';

type Mode = 'percent' | 'amount';
type Draft = { mode: Mode; text: string };

const startOf = ({ splitPercent, splitAmountMinor }: Sector): Draft =>
  splitAmountMinor !== null
    ? { mode: 'amount', text: amountText(splitAmountMinor) }
    : { mode: 'percent', text: splitPercent === null ? '' : String(splitPercent) };

/** A percent, or paisa; null when it is empty, undefined when it is neither. */
function valueOf({ mode, text }: Draft): number | null | undefined {
  if (!text.trim()) return null;
  const parsed = parseAmount(text);
  if (!parsed.ok) return undefined;
  if (mode === 'amount') return parsed.value;
  // Both have two decimals: "33.33" is read as 3333 hundredths.
  const percent = parsed.value / 100;
  return percent <= 100 ? percent : undefined;
}

/**
 * Changes the monthly split: each sector takes a percent or a fixed amount. Fixed amounts are set
 * aside first, percents share the rest, and together the percents stay within 100%.
 */
export function SplitEditor({
  ledgerId,
  sectors,
  onClose,
}: {
  ledgerId: string;
  sectors: Sector[];
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const editable = sectors.filter((s) => s.kind !== 'unallocated');
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const { busy, failed, denied, save } = useSave();

  const rows = editable.map((sector) => {
    const draft = drafts[sector.id] ?? startOf(sector);
    return { sector, draft, value: valueOf(draft) };
  });
  const valuesOf = (mode: Mode) =>
    rows.filter((r) => r.draft.mode === mode).map((r) => r.value ?? 0);
  const invalid = rows.some((r) => r.value === undefined);
  const total = percentTotal(valuesOf('percent'));
  const fixed = valuesOf('amount').reduce((sum, a) => sum + a, 0);
  const over = total > 100;

  const submit = () =>
    save(
      () =>
        setSplits(
          ledgerId,
          rows.map(({ sector, draft, value = null }) => ({
            sectorId: sector.id,
            percent: draft.mode === 'percent' ? value : null,
            amountMinor: draft.mode === 'amount' ? value : null,
          })),
        ),
      onClose,
    );

  return (
    <FormSheet
      title={t.savings.splitsTitle}
      submitLabel={t.savings.save}
      error={failed ? (denied ? t.errors.noLongerAllowed : t.savings.saveFailed) : undefined}
      busy={busy}
      blocked={over || invalid}
      onSubmit={submit}
      onClose={onClose}
    >
      <p className="text-sm text-muted-foreground">{t.savings.suggestionNote}</p>
      {rows.map(({ sector, draft, value }) => {
        const name = sectorDisplayName(sector, t);
        const set = (change: Partial<Draft>) =>
          setDrafts((now) => ({ ...now, [sector.id]: { ...draft, ...change } }));
        const isAmount = draft.mode === 'amount';
        const field = { readOnly: busy, 'aria-invalid': value === undefined || undefined };
        return (
          <Field
            key={sector.id}
            label={isAmount ? t.savings.splitFieldAmount(name) : t.savings.splitField(name)}
          >
            {(id) => (
              <div className="grid grid-cols-2 gap-2.5">
                {isAmount ? (
                  <AmountInput
                    id={id}
                    {...field}
                    value={draft.text}
                    onValueChange={(text) => set({ text })}
                  />
                ) : (
                  <Input
                    id={id}
                    {...field}
                    inputMode="decimal"
                    autoComplete="off"
                    value={draft.text}
                    onChange={(e) => set({ text: e.target.value })}
                  />
                )}
                <Select
                  aria-label={`${name}: ${t.savings.splitModePercent} / ${t.savings.splitModeAmount}`}
                  value={draft.mode}
                  onChange={(e) => set({ mode: e.target.value as Mode })}
                >
                  <option value="percent">{t.savings.splitModePercent}</option>
                  <option value="amount">{t.savings.splitModeAmount}</option>
                </Select>
              </div>
            )}
          </Field>
        );
      })}
      <div className="flex flex-col gap-1 text-sm text-muted-foreground">
        <p role="status" className="font-medium text-foreground">
          {t.savings.splitTotal(formatPercent(total, locale))}
        </p>
        {fixed > 0 && <p>{t.savings.splitFixedTotal(formatTaka(fixed, locale))}</p>}
        {!over && !invalid && (
          <p>
            {total < 100
              ? t.savings.splitRest(formatPercent(100 - total, locale))
              : t.savings.splitFull}
          </p>
        )}
      </div>
      {over && <FormError>{t.savings.splitOver}</FormError>}
      {invalid && <FormError>{t.savings.splitInvalid}</FormError>}
    </FormSheet>
  );
}
