'use client';

import { toAsciiDigits } from '@barakah/shared';
import { cn } from '@barakah/ui/lib/utils';
import { type SyntheticEvent, useState } from 'react';

export const CODE_LENGTH = 6;

/** Keeps the caret behind the last digit, where the boxes show it. */
function caretToEnd({ currentTarget: input }: SyntheticEvent<HTMLInputElement>) {
  const end = input.value.length;
  if (input.selectionStart === input.selectionEnd && input.selectionEnd !== end) {
    input.setSelectionRange(end, end);
  }
}

/**
 * Six boxes drawn over one real input, so that typing, pasting and the phone's "code from Messages"
 * suggestion all work. Gives `onChange` ASCII digits only.
 */
export function CodeInput({
  id,
  value,
  onChange,
  bangla,
}: {
  id: string;
  value: string;
  onChange: (code: string) => void;
  /** Show the digits in Bangla. */
  bangla: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const show = (digit: string) => (bangla ? Number(digit).toLocaleString('bn-BD') : digit);
  return (
    <div className="relative">
      <input
        id={id}
        data-slot="input"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        required
        value={value}
        onChange={(e) =>
          onChange(toAsciiDigits(e.target.value).replace(/\D/g, '').slice(0, CODE_LENGTH))
        }
        onSelect={caretToEnd}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="absolute inset-0 z-10 w-full cursor-text opacity-0"
      />
      <div aria-hidden="true" className="grid grid-cols-6 gap-2">
        {Array.from({ length: CODE_LENGTH }, (_, i) => {
          const digit = value[i];
          const active = focused && i === Math.min(value.length, CODE_LENGTH - 1);
          return (
            <div
              key={i}
              className={cn(
                'flex h-14 items-center justify-center rounded-lg border border-solid border-border-strong bg-card text-[22px] font-semibold',
                active && 'border-2 border-primary',
              )}
            >
              {digit ? show(digit) : active && <span className="h-6 w-0.5 bg-primary" />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
