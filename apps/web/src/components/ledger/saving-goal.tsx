'use client';

import { formatTaka, type MonthView, parseAmount } from '@barakah/shared';
import { Button } from '@barakah/ui/components/ui/button';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { Target } from 'lucide-react';
import { type FormEvent, useId, useRef, useState } from 'react';
import { setSavingGoal } from '../../lib/income-actions';
import { FormError } from '../auth/parts';
import { control } from '../shell/styles';
import { AmountInput, amountText } from './amount-input';
import { useSave } from './use-save';

/** How much to save this month, with a suggestion from the months before. */
export function SavingGoal({
  ledgerId,
  view: { month, savingGoalMinor, suggestedSavingGoalMinor: suggested },
  canWrite,
}: {
  ledgerId: string;
  view: MonthView;
  canWrite: boolean;
}) {
  const { t, locale } = useI18n();
  const id = useId();
  /** What was typed; null while it is the saved goal. */
  const [draft, setDraft] = useState<string | null>(null);
  const [check, setCheck] = useState(false);
  const { busy, failed, denied, save } = useSave();
  const text = draft ?? amountText(savingGoalMinor);

  const form = useRef<HTMLFormElement>(null);

  const set = (goal: number, onSaved?: () => void) =>
    save(
      () => setSavingGoal(ledgerId, month, goal),
      () => {
        // What was typed since then is not saved yet.
        setDraft((now) => (now === draft ? null : now));
        onSaved?.();
      },
    );

  function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const parsed = parseAmount(text);
    setCheck(!parsed.ok);
    if (parsed.ok) set(parsed.value);
  }

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-3 rounded-2xl border border-solid border-border bg-card p-4"
    >
      <div className="flex items-center gap-2.5">
        <Target aria-hidden="true" className="size-5 shrink-0 text-savings" />
        <h2 id={`${id}-title`} className="font-sans text-base leading-[22px]! font-semibold">
          {t.income.savingGoal}
        </h2>
      </div>
      <p id={`${id}-hint`} className="text-[13px] leading-[18px]! text-muted-foreground">
        {t.income.savingGoalHint}
      </p>
      <form ref={form} noValidate onSubmit={submit} className="flex items-start gap-2">
        <AmountInput
          aria-labelledby={`${id}-title`}
          aria-describedby={`${id}-hint`}
          className="text-lg font-semibold"
          value={text}
          onValueChange={setDraft}
          check={check}
          disabled={!canWrite}
        />
        {canWrite && (
          <Button
            type="submit"
            // Not `disabled`: the button just pressed would lose the focus.
            aria-disabled={busy}
            className="shrink-0 text-[15px] aria-disabled:opacity-50"
          >
            {t.income.saveGoal}
          </Button>
        )}
      </form>
      {canWrite && suggested !== null && suggested !== savingGoalMinor && (
        <button
          type="button"
          data-slot="button"
          aria-disabled={busy}
          // It goes once it is used, so the focus moves to the field.
          onClick={() =>
            !busy && set(suggested, () => form.current?.querySelector('input')?.focus())
          }
          className={cn(
            control,
            // The pseudo-element makes the 36px chip a 44px touch target.
            'relative flex min-h-9 items-center self-start rounded-full border border-solid border-border-strong px-3 text-sm font-medium text-savings after:absolute after:-inset-y-1 after:inset-x-0',
          )}
        >
          {t.income.suggestion(formatTaka(suggested, locale))}
        </button>
      )}
      {failed && <FormError>{denied ? t.errors.noLongerAllowed : t.income.saveFailed}</FormError>}
    </section>
  );
}
