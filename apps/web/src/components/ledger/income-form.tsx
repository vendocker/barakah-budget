'use client';

import { INCOME_LABEL_MAX, type IncomeKind, type IncomeLine, parseAmount } from '@barakah/shared';
import { Button } from '@barakah/ui/components/ui/button';
import { Input } from '@barakah/ui/components/ui/input';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { type FormEvent, useId, useState } from 'react';
import type { SaveResult } from '../../lib/ledger-change';
import { FormError } from '../auth/parts';
import { control } from '../shell/styles';
import { AmountInput, amountText } from './amount-input';
import { useSave } from './use-save';

export type IncomeDraft = Omit<IncomeLine, 'id'>;

/** The name, amount and kind of one income line; `line` is the one being changed. */
export function IncomeForm({
  line,
  submitLabel,
  onSubmit,
  onDelete,
  onClose,
}: {
  line?: IncomeLine;
  submitLabel: string;
  /** `changes` is what differs from `line`: someone else may have changed the rest meanwhile. */
  onSubmit: (draft: IncomeDraft, changes: Partial<IncomeDraft>) => Promise<SaveResult>;
  onDelete?: () => Promise<SaveResult>;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const id = useId();
  /** What the form started with: `line` may change under it. */
  const [saved] = useState(line);
  const [label, setLabel] = useState(saved?.label ?? '');
  const [amount, setAmount] = useState(saved ? amountText(saved.amountMinor) : '');
  const [kind, setKind] = useState<IncomeKind>(saved?.kind ?? 'exact');
  const [problem, setProblem] = useState<'label' | 'amount'>();
  const { busy, failed, denied, save } = useSave();

  function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const name = label.trim();
    const parsed = parseAmount(amount);
    setProblem(!name ? 'label' : !parsed.ok ? 'amount' : undefined);
    if (!name || !parsed.ok) return;
    const draft = { label: name, amountMinor: parsed.value, kind };
    const changes = {
      ...(name !== saved?.label && { label: name }),
      ...(parsed.value !== saved?.amountMinor && { amountMinor: parsed.value }),
      ...(kind !== saved?.kind && { kind }),
    };
    if (Object.keys(changes).length === 0) return onClose();
    save(() => onSubmit(draft, changes), onClose);
  }

  const noName = problem === 'label' && !label.trim();
  return (
    <form
      noValidate
      onSubmit={submit}
      onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}
      className="flex flex-col gap-4 p-3.5"
    >
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-label`} className="text-sm font-medium">
          {t.income.labelField}
        </label>
        <Input
          id={`${id}-label`}
          // The form opens where the button to it was; go on from there.
          autoFocus
          readOnly={busy}
          autoComplete="off"
          maxLength={INCOME_LABEL_MAX}
          placeholder={t.income.labelPlaceholder}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          aria-invalid={noName || undefined}
          aria-describedby={noName ? `${id}-error` : undefined}
        />
        {noName && (
          <div id={`${id}-error`}>
            <FormError>{t.income.needLabel}</FormError>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-amount`} className="text-sm font-medium">
          {t.income.amountField}
        </label>
        <AmountInput
          id={`${id}-amount`}
          readOnly={busy}
          value={amount}
          onValueChange={setAmount}
          check={problem === 'amount'}
        />
      </div>
      <div role="group" aria-label={t.income.kindField} className="flex flex-wrap gap-2">
        {(['exact', 'average'] as const).map((k) => (
          <button
            key={k}
            type="button"
            data-slot="button"
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
            className={cn(
              control,
              'min-h-11 rounded-full border border-solid px-3.5 text-sm',
              kind === k
                ? 'border-primary bg-primary font-semibold text-primary-foreground'
                : 'border-border-strong font-medium text-foreground',
            )}
          >
            {t.income[k]}
          </button>
        ))}
      </div>
      {failed && (
        <FormError>
          {denied
            ? t.errors.noLongerAllowed
            : typeof navigator !== 'undefined' && !navigator.onLine
              ? t.errors.offline
              : t.income.saveFailed}
        </FormError>
      )}
      <div className="grid grid-cols-2 gap-2.5">
        <Button
          variant="outline"
          aria-disabled={busy}
          className="aria-disabled:opacity-50"
          onClick={() => !busy && onClose()}
        >
          {t.common.cancel}
        </Button>
        {/* Not `disabled`: the button just pressed would lose the focus. */}
        <Button type="submit" aria-disabled={busy} className="aria-disabled:opacity-50">
          {submitLabel}
        </Button>
      </div>
      {onDelete && (
        <Button
          variant="outline"
          aria-disabled={busy}
          className="min-h-12 border-spending/40 text-[15px] text-spending aria-disabled:opacity-50"
          onClick={() => !busy && save(onDelete)}
        >
          {t.income.delete}
        </Button>
      )}
    </form>
  );
}
