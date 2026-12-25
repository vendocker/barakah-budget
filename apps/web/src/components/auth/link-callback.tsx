'use client';

import { Button, buttonVariants } from '@barakah/ui/components/ui/button';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { ApiError } from '../../lib/api-client';
import { describeFailure, isOffline } from '../../lib/messages';
import { ShellSkeleton } from '../shell/skeletons';
import { FormError } from './parts';
import { verifyEmailLink } from './sign-in-actions';

/** Uses up the link from the sign-in mail and opens the app, or says why it could not. */
export function LinkCallback({ token }: { token?: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [failure, setFailure] = useState<ApiError>();
  // A link works once, and React runs effects twice in development.
  const started = useRef(false);

  async function verify(link: string) {
    setFailure(undefined);
    const res = await verifyEmailLink(link);
    if (!res.ok) {
      setFailure(res);
      return;
    }
    router.replace(res.data.next);
    router.refresh();
  }

  const start = useEffectEvent(() => {
    if (!token || started.current) return;
    started.current = true;
    void verify(token);
  });
  useEffect(() => start(), []);

  if (token && !failure) return <ShellSkeleton label={t.common.loading} />;

  const canRetry = token && failure?.code !== 'link_invalid' && failure?.status !== 400;
  return (
    <main id="main" className="flex min-h-dvh flex-col justify-center gap-4 px-6">
      {canRetry && failure ? (
        <>
          <FormError>{describeFailure(failure, t, { offline: isOffline() })}</FormError>
          <Button onClick={() => verify(token)}>{t.common.retry}</Button>
        </>
      ) : (
        <>
          <FormError>{t.auth.linkInvalid}</FormError>
          <Link
            href="/signin"
            data-slot="button"
            className={cn(buttonVariants(), 'no-underline hover:text-primary-foreground')}
          >
            {t.common.signIn}
          </Link>
        </>
      )}
    </main>
  );
}
