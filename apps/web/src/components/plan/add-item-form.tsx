'use client';

import {
  formatTaka,
  isItemName,
  ITEM_NAME_MAX,
  previewAdd,
  type StatusInput,
} from '@barakah/shared';
import { Button } from '@barakah/ui/components/ui/button';
import { Input } from '@barakah/ui/components/ui/input';
import { Sheet } from '@barakah/ui/components/ui/sheet';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { Plus } from 'lucide-react';
import { type FormEvent, useId, useState } from 'react';
import { addPlanItem } from '../../lib/plan-actions';
import { readAmounts } from '../../lib/plan-draft';
import { FormError } from '../auth/parts';
import { useSave } from '../ledger/use-save';
import { control } from '../shell/styles';
import { AmountFields } from './amount-fields';
import { ClassifySheet, type ClassifyResult } from './classify-sheet';

interface AddProps {
  ledgerId: string;
  month: string;
  statusInput: StatusInput;
}

/** The button above the tabs: what to buy, then the questions about it. */
export function AddItem(props: AddProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      {/* 16px above the tabs, inside the column. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(78px+max(14px,env(safe-area-inset-bottom)))] z-10 mx-auto flex w-full max-w-[480px] justify-end px-5">
        <button
          type="button"
          data-slot="button"
          aria-label={t.plan.addItem}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          className={cn(
            control,
            'pointer-events-auto flex h-14 items-center gap-2 rounded-full bg-primary px-5 text-[15px] font-semibold text-primary-foreground focus-visible:outline-foreground',
          )}
        >
          <Plus aria-hidden="true" className="size-5" />
          {t.plan.add}
        </button>
      </div>
      {open && <AddSheets {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function AddSheets({ ledgerId, month, statusInput, onClose }: AddProps & { onClose: () => void }) {
  const { t, locale } = useI18n();
  const id = useId();
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [price, setPrice] = useState('');
  /** Whether to say what is wrong: not before they tried to go on. */
  const [check, setCheck] = useState(false);
  const [asking, setAsking] = useState(false);
  const { failed, denied, save } = useSave();
  const amounts = readAmounts(quantity, price);
  const noName = !isItemName(name);

  function submit(e: FormEvent) {
    e.preventDefault();
    const ready = !noName && amounts.ok;
    setCheck(!ready);
    setAsking(ready);
  }

  function add({ tier, excess }: ClassifyResult) {
    if (!amounts.ok) return;
    const { quantity, unitPriceMinor } = amounts;
    const item = { month, name: name.trim(), quantity, unitPriceMinor, tier, excess };
    save(async () => {
      const result = await addPlanItem(ledgerId, item).catch(() => ({ ok: false }));
      if (!result.ok) setAsking(false);
      return result;
    }, onClose);
  }

  if (asking && amounts.ok) {
    return (
      <ClassifySheet
        ledgerId={ledgerId}
        name={name}
        amountMinor={amounts.total}
        kind="plan"
        statusInput={statusInput}
        onDone={add}
        onClose={() => setAsking(false)}
      />
    );
  }

  const needName = check && noName;
  return (
    // The other sheet is a different one: a key makes React close this and open that.
    <Sheet key="form" labelledBy={`${id}-title`} onClose={onClose}>
      <h2 id={`${id}-title`} className="font-sans text-xl font-semibold text-heading">
        {t.plan.addItem}
      </h2>
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-name`} className="text-sm font-medium">
            {t.plan.nameField}
          </label>
          <Input
            id={`${id}-name`}
            autoComplete="off"
            maxLength={ITEM_NAME_MAX}
            placeholder={t.plan.namePlaceholder}
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={needName || undefined}
            aria-describedby={needName ? `${id}-error` : undefined}
          />
          {needName && (
            <div id={`${id}-error`}>
              <FormError>{t.plan.needName}</FormError>
            </div>
          )}
        </div>
        <AmountFields
          quantity={quantity}
          price={price}
          onQuantity={setQuantity}
          onPrice={setPrice}
          problem={check && !noName && !amounts.ok ? amounts.problem : undefined}
        />
        {amounts.ok && (
          <div className="flex flex-col gap-1 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">
              {t.plan.total(formatTaka(amounts.total, locale))}
            </p>
            <p>
              {t.plan.preview(
                formatTaka(
                  previewAdd(statusInput, { kind: 'plan', amount: amounts.total }).plannedLeft,
                  locale,
                ),
              )}
            </p>
          </div>
        )}
        {failed && <FormError>{denied ? t.errors.noLongerAllowed : t.plan.saveFailed}</FormError>}
        <div className="grid grid-cols-[auto_1fr] gap-2.5">
          <Button variant="outline" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button type="submit">{t.plan.check}</Button>
        </div>
      </form>
    </Sheet>
  );
}
