'use client';

import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { House, Link as LinkIcon, Lock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { skipHousehold } from '../../lib/household-actions';
import { control } from '../shell/styles';
import { CreateHouseholdForm } from './create-household-form';
import { IconCard } from './icon-card';
import { JoinInviteForm } from './join-invite-form';

/** The first screen of someone without a household (Onboarding.html). */
export function Onboarding() {
  const { t } = useI18n();
  const router = useRouter();
  const [skipping, startSkip] = useTransition();

  function skip() {
    startSkip(async () => {
      // If it cannot be remembered, the question just comes back next time.
      await skipHousehold().catch(() => {});
      startSkip(() => router.replace('/ledger/personal'));
    });
  }

  return (
    <main id="main" className="flex min-h-dvh flex-col gap-6 px-6 pt-10 pb-8">
      <div aria-hidden="true" className="flex gap-1.5">
        <div className="h-1 flex-1 rounded-xs bg-primary" />
        <div className="h-1 flex-1 rounded-xs bg-primary" />
        <div className="h-1 flex-1 rounded-xs bg-border" />
      </div>
      <header>
        <h1 className="font-sans text-[28px] font-semibold text-heading">{t.onboarding.title}</h1>
        <p className="mt-1.5 text-base leading-[1.6]! text-muted-foreground">
          {t.onboarding.subtitle}
        </p>
      </header>
      <IconCard icon={House} tone="primary" title={t.onboarding.newHousehold} emphasis>
        <CreateHouseholdForm />
      </IconCard>
      <IconCard icon={LinkIcon} tone="savings" title={t.onboarding.haveInvite}>
        <JoinInviteForm />
      </IconCard>
      <button
        type="button"
        data-slot="button"
        aria-disabled={skipping}
        onClick={() => !skipping && skip()}
        className={cn(
          control,
          'mt-auto flex min-h-12 items-center justify-center gap-2 text-center text-[15px] text-muted-foreground',
        )}
      >
        <Lock aria-hidden="true" className="size-[18px] shrink-0" />
        {t.onboarding.skip}
      </button>
    </main>
  );
}
