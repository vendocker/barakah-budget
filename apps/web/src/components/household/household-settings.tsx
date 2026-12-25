'use client';

import type { LedgerSummary, Member, PendingInvite } from '@barakah/shared';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { ChevronLeft, Link as LinkIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { control } from '../shell/styles';
import { IconCard } from './icon-card';
import { InvitePanel } from './invite-panel';
import { JoinInviteForm } from './join-invite-form';
import { LeaveButton } from './leave-button';
import { MemberList } from './member-list';
import { StartOwnHousehold } from './start-own-household';

/** The household members screen (Household.html). */
export function HouseholdSettings({
  me,
  household,
  members,
  invites,
  timezone,
  runsHousehold,
}: {
  /** The signed-in user's id. */
  me: string;
  /** The household on screen; null without one. */
  household: LedgerSummary['household'];
  members: Member[];
  /** Those nobody has used yet; empty for anyone but the owner. */
  invites: PendingInvite[];
  /** Of the signed-in user. */
  timezone: string;
  /** They are a partner somewhere, so they cannot start another one. */
  runsHousehold: boolean;
}) {
  const { t } = useI18n();
  const [removals, setRemovals] = useState(0);
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center gap-2 px-4 py-3">
        <Link
          href="/"
          data-slot="button"
          aria-label={t.common.back}
          className={cn(
            control,
            'flex size-11 shrink-0 items-center justify-center rounded-full text-foreground hover:text-foreground',
          )}
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
        </Link>
        <h1 className="font-sans text-lg font-semibold">
          {household ? t.household.title : t.household.noneTitle}
        </h1>
      </header>
      <main id="main" className="flex flex-1 flex-col gap-4 px-4 pt-1 pb-6">
        {household ? (
          <>
            <MemberList
              me={me}
              household={household}
              members={members}
              onRemoveTried={() => setRemovals((n) => n + 1)}
            />
            {household.ownerId === me && (
              // Starts again after a removal: the link it shows may be cancelled.
              <InvitePanel
                key={`${household.id}:${removals}`}
                householdId={household.id}
                pending={invites}
                timezone={timezone}
              />
            )}
            {!runsHousehold && <StartOwnHousehold />}
            <LeaveButton
              householdId={household.id}
              isLastMember={members.length === 1}
              isOwner={household.ownerId === me}
            />
          </>
        ) : (
          <>
            <p className="text-[15px] leading-[1.6]! text-muted-foreground">
              {t.household.noneBody}
            </p>
            <StartOwnHousehold />
            <IconCard icon={LinkIcon} tone="savings" title={t.onboarding.haveInvite}>
              <JoinInviteForm />
            </IconCard>
          </>
        )}
      </main>
    </div>
  );
}
