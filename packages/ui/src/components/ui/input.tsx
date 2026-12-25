import type { InputHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

/** Filled for use on a card. Straight on the page, pass `bg-card`. */
export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      data-slot="input"
      className={cn(
        'min-h-13 w-full rounded-lg border border-border-strong bg-background px-3.5 text-base text-foreground placeholder:text-placeholder focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}
