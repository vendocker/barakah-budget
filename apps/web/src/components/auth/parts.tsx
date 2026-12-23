import { Input } from '@barakah/ui/components/ui/input';
import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';

/** What went wrong, read out by screen readers. */
export function FormError({ children }: { children: string }) {
  return (
    <p role="alert" className="text-sm text-destructive">
      {children}
    </p>
  );
}

/** An input with an icon in front, straight on the page. */
export function IconInput({
  icon: Icon,
  ...input
}: { icon: LucideIcon } & ComponentProps<'input'>) {
  return (
    <div className="relative">
      <Icon
        aria-hidden="true"
        className="pointer-events-none absolute start-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
      />
      <Input className="bg-card ps-11" {...input} />
    </div>
  );
}
