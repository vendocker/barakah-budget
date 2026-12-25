'use client';

import { formatTaka, lineTotal, type PlanItem } from '@barakah/shared';
import { Button } from '@barakah/ui/components/ui/button';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { Pencil } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { deletePlanItem, updatePlanItem } from '../../lib/plan-actions';
import { formatQuantity, readAmounts } from '../../lib/plan-draft';
import { FormError } from '../auth/parts';
import { amountText } from '../ledger/amount-input';
import { useForm } from '../ledger/use-focus';
import { useSave } from '../ledger/use-save';
import { control } from '../shell/styles';
import { AmountFields } from './amount-fields';

export const itemTotal = (item: PlanItem): number => lineTotal(item.quantity, item.unitPriceMinor);

/** One planned item; its quantity and price can be changed in place. */
export function PlanItemRow({
  ledgerId,
  item,
  canWrite,
}: {
  ledgerId: string;
  item: PlanItem;
  canWrite: boolean;
}) {
  const { t, locale } = useI18n();
  const { open, button, show, close } = useForm();
  return (
    <li className="border-0 border-t border-solid border-border px-3.5 py-3 text-[15px]">
      {open ? (
        <EditItem ledgerId={ledgerId} item={item} onClose={close} />
      ) : (
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="leading-[22px]! wrap-break-word">{item.name}</p>
            <p className="text-[13px] leading-[18px]! wrap-break-word text-muted-foreground">
              {formatQuantity(item.quantity, locale)} × {formatTaka(item.unitPriceMinor, locale)}
              {item.excess && (
                <>
                  {' · '}
                  <span className="text-spending">{t.plan.excessTag}</span>
                </>
              )}
            </p>
          </div>
          <span className="min-w-0 wrap-break-word">{formatTaka(itemTotal(item), locale)}</span>
          {canWrite && (
            <button
              ref={button}
              type="button"
              data-slot="button"
              aria-label={t.plan.edit(item.name)}
              onClick={show}
              className={cn(
                control,
                '-my-1 -me-2 flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground',
              )}
            >
              <Pencil aria-hidden="true" className="size-5" />
            </button>
          )}
        </div>
      )}
    </li>
  );
}

function EditItem({
  ledgerId,
  item,
  onClose,
}: {
  ledgerId: string;
  item: PlanItem;
  onClose: () => void;
}) {
  const { t } = useI18n();
  /** What the form started with: `item` may change under it. */
  const [saved] = useState({ quantity: item.quantity, price: amountText(item.unitPriceMinor) });
  const [quantity, setQuantity] = useState(saved.quantity);
  const [price, setPrice] = useState(saved.price);
  const [check, setCheck] = useState(false);
  const { busy, failed, denied, save } = useSave();
  const amounts = readAmounts(quantity, price);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setCheck(!amounts.ok);
    if (!amounts.ok) return;
    // Only what was changed here: someone else may have changed the other one meanwhile.
    const changes = {
      ...(quantity !== saved.quantity && { quantity: amounts.quantity }),
      ...(price !== saved.price && { unitPriceMinor: amounts.unitPriceMinor }),
    };
    if (Object.keys(changes).length === 0) return onClose();
    save(() => updatePlanItem(ledgerId, item.id, changes), onClose);
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}
      className="flex flex-col gap-4"
    >
      <p className="leading-[22px]! font-medium wrap-break-word">{item.name}</p>
      <AmountFields
        // The form opens where the button to it was; go on from there.
        autoFocus
        busy={busy}
        quantity={quantity}
        price={price}
        onQuantity={setQuantity}
        onPrice={setPrice}
        problem={check && !amounts.ok ? amounts.problem : undefined}
      />
      {failed && <FormError>{denied ? t.errors.noLongerAllowed : t.plan.saveFailed}</FormError>}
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
          {t.plan.save}
        </Button>
      </div>
      <Button
        variant="outline"
        aria-disabled={busy}
        className="min-h-12 border-spending/40 text-[15px] text-spending aria-disabled:opacity-50"
        onClick={() => !busy && save(() => deletePlanItem(ledgerId, item.id))}
      >
        {t.plan.delete}
      </Button>
    </form>
  );
}
