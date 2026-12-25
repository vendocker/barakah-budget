'use client';

import {
  entryBounds,
  monthKey,
  DateOnlySchema,
  formatTaka,
  parseAmount,
  PAYMENT_METHODS,
  previewAdd,
  type CreateExpenseRequest,
  type PaymentMethod,
  type PlanItem,
  type StatusInput,
} from '@barakah/shared';
import { Button } from '@barakah/ui/components/ui/button';
import { Input } from '@barakah/ui/components/ui/input';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { CalendarDays, ChevronDown, CircleHelp, Tag, X } from 'lucide-react';
import { type FormEvent, type ReactNode, useId, useState } from 'react';
import type { EntryResult } from '../../lib/expense-actions';
import { defaultEntryDate } from '../../lib/entry-date';
import { FormError } from '../auth/parts';
import { control } from '../shell/styles';
import { useEntrySave } from './use-entry-save';
import { ClassifySheet } from '../plan/classify-sheet';

type PendingExpense = Omit<CreateExpenseRequest, 'tier' | 'planItemId'>;

export function ExpenseForm({
  ledgerId,
  month,
  earliest = month,
  input,
  statusLoading,
  planItems,
  timezone,
  now = new Date(),
  onSave,
}: {
  ledgerId: string;
  month: string;
  earliest?: string | null;
  input: StatusInput;
  statusLoading: boolean;
  planItems: Pick<PlanItem, 'id' | 'name' | 'tier'>[];
  timezone: string;
  now?: Date;
  onSave: (body: CreateExpenseRequest) => Promise<EntryResult>;
}) {
  const { t, locale } = useI18n();
  const { min, max } = entryBounds(monthKey(now, timezone), earliest);
  const [verdict, setVerdict] = useState<CreateExpenseRequest | null>(null);
  const id = useId();
  const [amount, setAmount] = useState('');
  const [name, setName] = useState('');
  const [spentOn, setSpentOn] = useState(() => defaultEntryDate(now, timezone, month));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [planItemId, setPlanItemId] = useState('');
  const [pending, setPending] = useState<PendingExpense | null>(null);
  const [problem, setProblem] = useState<'amount' | 'name' | 'gone' | 'date'>();
  const { entryId, busy, error, save } = useEntrySave(t.expenses.saveFailed);
  const parsed = parseAmount(amount);
  const sameMonth = `${spentOn.slice(0, 7)}-01` === month;
  const preview =
    sameMonth && parsed.ok && parsed.value > 0 && !statusLoading
      ? previewAdd(input, { kind: 'expense', amount: parsed.value })
      : null;

  function reset() {
    setVerdict(null);
    setAmount('');
    setName('');
    setPlanItemId('');
    setPaymentMethod('cash');
    setSpentOn(defaultEntryDate(now, timezone, month));
    setProblem(undefined);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || statusLoading) return;
    const value = parseAmount(amount);
    const itemName = name.trim();
    const validDate = DateOnlySchema.safeParse(spentOn).success && spentOn >= min && spentOn <= max;
    setProblem(
      !value.ok
        ? 'amount'
        : value.value <= 0
          ? 'amount'
          : !itemName
            ? 'name'
            : !validDate
              ? 'date'
              : undefined,
    );
    if (!value.ok || value.value <= 0 || !itemName || !validDate) return;
    const linked = sameMonth && planItems.find((item) => item.id === planItemId);
    if (planItemId && !linked) {
      setPlanItemId('');
      setProblem('gone');
      return;
    }
    const body: PendingExpense = {
      id: entryId,
      spentOn,
      name: itemName,
      amountMinor: value.value,
      paymentMethod,
    };
    if (linked) {
      save(
        () => onSave({ ...body, planItemId: linked.id, tier: linked.tier }),
        reset,
        () => setPlanItemId(''),
      );
    } else if (
      verdict &&
      verdict.id === entryId &&
      verdict.name === body.name &&
      verdict.amountMinor === body.amountMinor &&
      verdict.spentOn === body.spentOn &&
      verdict.paymentMethod === body.paymentMethod
    ) {
      save(() => onSave(verdict), reset);
    } else {
      setPending(body);
    }
  }

  function classified(tier: CreateExpenseRequest['tier']) {
    if (!pending) return;
    const body = { ...pending, planItemId: null, tier };
    setVerdict(body);
    setPending(null);
    save(() => onSave(body), reset);
  }

  return (
    <>
      <form
        onSubmit={submit}
        noValidate
        className="flex min-h-[calc(100dvh-180px)] flex-col gap-4 px-5 pt-3 pb-6"
      >
        <div className="flex flex-col items-center gap-1 py-2">
          <label htmlFor={`${id}-amount`} className="text-sm text-muted-foreground">
            {t.expenses.amountField}
          </label>
          <div className="flex items-baseline gap-1">
            <Input
              id={`${id}-amount`}
              autoFocus
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              value={amount}
              readOnly={busy}
              onChange={(event) => setAmount(event.target.value)}
              className="h-auto w-48 border-0 bg-transparent p-0 text-center font-sans text-[44px] leading-[1.2]! font-semibold text-heading shadow-none focus-visible:ring-0"
            />
            <span aria-hidden="true" className="text-[28px] text-muted-foreground">
              ৳
            </span>
          </div>
          {problem === 'amount' && (
            <FormError>{parsed.ok ? t.expenses.zeroAmount : t.expenses.invalidAmount}</FormError>
          )}
        </div>

        <Field label={t.expenses.nameField} htmlFor={`${id}-name`}>
          <div className="relative">
            <Tag
              aria-hidden="true"
              className="pointer-events-none absolute start-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id={`${id}-name`}
              autoComplete="off"
              maxLength={60}
              placeholder={t.expenses.namePlaceholder}
              value={name}
              readOnly={busy}
              onChange={(event) => setName(event.target.value)}
              className="h-[52px] rounded-xl bg-card ps-11"
            />
          </div>
          {problem === 'name' && <FormError>{t.expenses.needName}</FormError>}
        </Field>

        <div className="grid grid-cols-2 gap-2.5">
          <Field label={t.expenses.dateField} htmlFor={`${id}-date`}>
            <div className="relative">
              <CalendarDays
                aria-hidden="true"
                className="pointer-events-none absolute start-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                id={`${id}-date`}
                type="date"
                min={min}
                max={max}
                value={spentOn}
                readOnly={busy}
                onChange={(event) => {
                  setSpentOn(event.target.value);
                  if (event.target.value.slice(0, 7) !== month.slice(0, 7)) setPlanItemId('');
                }}
                className="h-[52px] rounded-xl bg-card ps-11"
              />
            </div>
            {problem === 'date' && <FormError>{t.expenses.invalidDate}</FormError>}
          </Field>
          {sameMonth && planItems.length > 0 && (
            <Field label={t.expenses.planField} htmlFor={`${id}-plan`}>
              <div className="relative">
                <select
                  id={`${id}-plan`}
                  value={planItemId}
                  disabled={busy}
                  onChange={(event) => {
                    setPlanItemId(event.target.value);
                    const selected = planItems.find((item) => item.id === event.target.value);
                    if (selected && !name.trim()) setName(selected.name);
                  }}
                  className="h-[52px] w-full appearance-none rounded-xl border border-solid border-border-strong bg-card px-3 pe-9 text-sm text-foreground"
                >
                  <option value="">{t.expenses.noPlan}</option>
                  {planItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
              </div>
            </Field>
          )}
        </div>

        <fieldset className="flex flex-col gap-2 border-0 p-0">
          <legend className="text-sm font-medium">{t.expenses.methodField}</legend>
          <div className="flex flex-wrap gap-2">
            {PAYMENT_METHODS.map((method) => (
              <button
                key={method}
                type="button"
                data-slot="button"
                aria-pressed={paymentMethod === method}
                disabled={busy}
                onClick={() => setPaymentMethod(method)}
                className={cn(
                  control,
                  'min-h-11 rounded-full border border-solid px-3.5 text-sm font-medium',
                  paymentMethod === method
                    ? 'border-primary bg-primary font-semibold text-primary-foreground'
                    : 'border-border-strong bg-transparent',
                )}
              >
                {t.expenses.method[method]}
              </button>
            ))}
          </div>
        </fieldset>

        {preview && (
          <p className="flex items-center gap-2 rounded-[14px] border border-solid border-border bg-card p-3.5 text-sm">
            <CircleHelp aria-hidden="true" className="size-5 shrink-0 text-primary" />
            <span>{t.classify.afterExpense(formatTaka(preview.availableNow, locale))}</span>
          </p>
        )}
        {problem === 'gone' && <FormError>{t.expenses.gone}</FormError>}
        {error && <FormError>{error}</FormError>}
        <div className="mt-auto pt-1">
          <Button
            type="submit"
            aria-disabled={busy}
            className="min-h-14 w-full rounded-[14px] text-[17px] aria-disabled:opacity-50"
          >
            {t.expenses.add}
          </Button>
        </div>
      </form>

      {pending && (
        <ClassifySheet
          ledgerId={ledgerId}
          name={pending.name}
          amountMinor={pending.amountMinor}
          kind="expense"
          statusInput={input}
          showBalancePreview={`${pending.spentOn.slice(0, 7)}-01` === month}
          onDone={(result) => classified(result.tier)}
          onClose={() => setPending(null)}
        />
      )}
    </>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </label>
      {children}
    </div>
  );
}

export function ExpenseFormHeader({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  return (
    <header className="flex items-center gap-2 border-0 border-b border-solid border-border px-4 py-3">
      <button
        type="button"
        data-slot="button"
        aria-label={t.common.cancel}
        onClick={onClose}
        className={cn(
          control,
          'flex size-11 items-center justify-center rounded-full text-foreground',
        )}
      >
        <X aria-hidden="true" className="size-5" />
      </button>
      <h1 className="font-sans text-lg leading-6! font-semibold">{t.expenses.add}</h1>
    </header>
  );
}
