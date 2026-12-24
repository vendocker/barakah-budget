'use client';

import { parseAmount } from '@barakah/shared';
import { Input } from '@barakah/ui/components/ui/input';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { type InputHTMLAttributes, useId } from 'react';
import { FormError } from '../auth/parts';

/** Paisa as someone would type it in taka: 3800050 -> "38000.5". */
export const amountText = (paisa: number): string => String(paisa / 100);

/**
 * A field for an amount in taka, in Bangla or English digits. It keeps the text as typed: read it
 * with `parseAmount`. With `check` it says when the text is no amount.
 */
export function AmountInput({
  value,
  onValueChange,
  check,
  className,
  'aria-describedby': describedBy,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: string;
  onValueChange: (text: string) => void;
  check?: boolean;
}) {
  const { t } = useI18n();
  const errorId = useId();
  const invalid = Boolean(check) && !parseAmount(value).ok;
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <div className="relative">
        <Input
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          aria-invalid={invalid || undefined}
          aria-describedby={
            [describedBy, invalid && errorId].filter(Boolean).join(' ') || undefined
          }
          className={cn('pr-9', className)}
          {...props}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-muted-foreground"
        >
          ৳
        </span>
      </div>
      {invalid && (
        <div id={errorId}>
          <FormError>{t.income.invalidAmount}</FormError>
        </div>
      )}
    </div>
  );
}
