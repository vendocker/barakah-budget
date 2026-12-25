import { cn } from '@barakah/ui/lib/utils';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

const tones = { primary: 'bg-primary/12 text-primary', savings: 'bg-savings/14 text-savings' };

/** A choice of the onboarding screen: an icon and a title above a small form. */
export function IconCard({
  icon: Icon,
  tone,
  title,
  body,
  emphasis,
  children,
}: {
  icon: LucideIcon;
  tone: keyof typeof tones;
  title: string;
  body?: string;
  /** The choice most people make. */
  emphasis?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        'flex flex-col gap-3.5 rounded-2xl border-solid bg-card p-[18px]',
        emphasis ? 'border-2 border-primary' : 'border border-border',
      )}
    >
      <div className="flex items-center gap-3">
        <div
          className={cn(
            'flex size-11 shrink-0 items-center justify-center rounded-[14px]',
            tones[tone],
          )}
        >
          <Icon aria-hidden="true" className="size-5" />
        </div>
        <h2 className="font-sans text-[17px] font-semibold">{title}</h2>
      </div>
      {body && <p className="text-sm leading-[1.6]! text-muted-foreground">{body}</p>}
      {children}
    </section>
  );
}
