'use client';

import { Input } from '@barakah/ui/components/ui/input';
import { useI18n } from '@barakah/ui/i18n/client';
import { useId } from 'react';
import type { AmountProblem } from '../../lib/plan-draft';
import { FormError } from '../auth/parts';
import { AmountInput } from '../ledger/amount-input';

/** How many, and the price of one. Read them with `readAmounts`; `problem` is what it found. */
export function AmountFields({
  quantity,
  price,
  onQuantity,
  onPrice,
  problem,
  busy,
  autoFocus,
}: {
  quantity: string;
  price: string;
  onQuantity: (text: string) => void;
  onPrice: (text: string) => void;
  problem?: AmountProblem;
  busy?: boolean;
  autoFocus?: boolean;
}) {
  const { t } = useI18n();
  const id = useId();
  const field = (name: AmountProblem) => ({
    id: `${id}-${name}`,
    readOnly: busy,
    'aria-invalid': problem === name || undefined,
    'aria-describedby': problem === name ? `${id}-error` : undefined,
  });
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2.5">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-quantity`} className="text-sm font-medium">
            {t.plan.quantityField}
          </label>
          <Input
            {...field('quantity')}
            autoFocus={autoFocus}
            inputMode="decimal"
            autoComplete="off"
            value={quantity}
            onChange={(e) => onQuantity(e.target.value)}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <label htmlFor={`${id}-price`} className="text-sm font-medium">
            {t.plan.unitPriceField}
          </label>
          <AmountInput {...field('price')} value={price} onValueChange={onPrice} />
        </div>
      </div>
      {problem && (
        <div id={`${id}-error`}>
          <FormError>
            {problem === 'quantity' ? t.plan.invalidQuantity : t.plan.invalidPrice}
          </FormError>
        </div>
      )}
    </div>
  );
}
