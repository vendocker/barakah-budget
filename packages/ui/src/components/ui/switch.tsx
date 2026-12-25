import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

/** On or off, at once. Its owner keeps the state. Name it with a `label` or `aria-label`. */
export function Switch({
  checked,
  onCheckedChange,
  className,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'role' | 'onClick'> & {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <button
      data-slot="button"
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        // The pseudo-element makes the 32px control a 44px high touch target.
        'relative flex h-8 w-13 shrink-0 items-center rounded-full p-[3px] transition-colors after:absolute after:inset-x-0 after:-inset-y-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50',
        checked ? 'justify-end bg-primary' : 'justify-start bg-muted',
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn(
          'size-[26px] rounded-full',
          checked ? 'bg-foreground in-[.light]:bg-primary-foreground' : 'bg-muted-foreground',
        )}
      />
    </button>
  );
}
