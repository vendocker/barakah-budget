'use client';

import { Button, buttonVariants } from '@barakah/ui/components/ui/button';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import Link from 'next/link';

export default function AppError({ retry }: { error: unknown; retry: () => void }) {
  const { t } = useI18n();
  return (
    <main id="main" className="flex min-h-dvh flex-col justify-center gap-4 px-4">
      <p role="alert">{t.errors.screenFailed}</p>
      <Button onClick={() => retry()}>{t.common.retry}</Button>
      <Link
        href="/"
        data-slot="button"
        className={cn(buttonVariants({ variant: 'outline' }), 'no-underline')}
      >
        {t.common.goHome}
      </Link>
    </main>
  );
}
