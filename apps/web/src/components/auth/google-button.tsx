'use client';

import { buttonVariants } from '@barakah/ui/components/ui/button';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';

/** A plain link: the API sends the browser on to Google. */
export function GoogleButton({ apiUrl, next }: { apiUrl: string; next: string }) {
  const { t, locale } = useI18n();
  return (
    <a
      data-slot="button"
      href={`${apiUrl.replace(/\/+$/, '')}/auth/google/start?${new URLSearchParams({ next, locale })}`}
      className={cn(
        buttonVariants({ variant: 'outline' }),
        'gap-2.5 bg-card no-underline hover:text-foreground',
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-[22px] items-center justify-center rounded-full bg-foreground text-sm leading-none! font-bold text-background"
      >
        G
      </span>
      {t.auth.google}
    </a>
  );
}
