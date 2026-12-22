import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

/** Decorative placeholder shaped like the content. Pair it with a visually hidden status text. */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn('animate-pulse rounded-md bg-muted', className)}
      {...props}
    />
  );
}
