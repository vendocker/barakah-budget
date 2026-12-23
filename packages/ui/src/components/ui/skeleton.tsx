import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

/** Decorative placeholder shaped like the content. Pair it with an `sr-only` status text. */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn(
        'animate-skeleton rounded-[10px] bg-[linear-gradient(90deg,var(--ui-skeleton)_0%,var(--ui-skeleton-bright)_50%,var(--ui-skeleton)_100%)] bg-size-[200%_100%] motion-reduce:animate-none',
        className,
      )}
      {...props}
    />
  );
}
