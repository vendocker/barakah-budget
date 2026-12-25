'use client';

import { Button, buttonVariants } from '@barakah/ui/components/ui/button';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { type HouseholdErrorKey, householdErrorKey } from '../../lib/household';
import { acceptInvite } from '../../lib/household-actions';
import { FormError } from '../auth/parts';
import { ShellSkeleton } from '../shell/skeletons';

/** Uses the invite and opens its household, or says why it could not. */
export function AcceptInvite({ token }: { token: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [failure, setFailure] = useState<HouseholdErrorKey>();
  // An invite works once, and React runs effects twice in development.
  const started = useRef(false);

  async function accept() {
    setFailure(undefined);
    const res = await acceptInvite(token).catch(() => ({ ok: false as const, code: undefined }));
    if (res.ok) router.replace('/ledger/household');
    else setFailure(householdErrorKey(res.code));
  }

  const start = useEffectEvent(() => {
    if (started.current) return;
    started.current = true;
    void accept();
  });
  useEffect(() => start(), []);

  if (!failure) return <ShellSkeleton label={t.common.loading} />;
  return (
    <main id="main" className="flex min-h-dvh flex-col justify-center gap-4 px-6">
      <h1 className="font-sans text-xl font-semibold text-heading">{t.invite.failedTitle}</h1>
      <FormError>{t.errors[failure]}</FormError>
      {failure === 'generic' && <Button onClick={accept}>{t.common.retry}</Button>}
      <Link
        href="/"
        data-slot="button"
        className={cn(
          failure === 'generic'
            ? buttonVariants({ variant: 'outline' })
            : cn(buttonVariants(), 'hover:text-primary-foreground'),
          'no-underline',
        )}
      >
        {t.common.goHome}
      </Link>
    </main>
  );
}
