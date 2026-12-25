'use client';

import { Button } from '@barakah/ui/components/ui/button';
import { ConfirmDialog } from '@barakah/ui/components/ui/confirm-dialog';
import { useI18n } from '@barakah/ui/i18n/client';
import { LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { leaveHousehold } from '../../lib/household-actions';
import { FormError } from '../auth/parts';
import { useHouseholdAction } from './use-household-action';

/** Leaves the household, after asking. The last member's leaving deletes it with its budget. */
export function LeaveButton({
  householdId,
  isLastMember,
  isOwner,
}: {
  householdId: string;
  isLastMember: boolean;
  isOwner: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const { busy, error, run } = useHouseholdAction();
  const [checking, startChecking] = useTransition();
  const close = () => setAsking(false);

  function ask() {
    setAsking(true);
    // The others may have left since this page was opened, and then leaving deletes everything.
    startChecking(() => router.refresh());
  }

  return (
    <div className="mt-auto flex flex-col gap-2">
      {error && <FormError>{error}</FormError>}
      <Button
        variant="outline"
        className="min-h-12 border-spending/40 text-[15px] text-spending"
        onClick={ask}
      >
        <LogOut aria-hidden="true" />
        {t.household.leave}
      </Button>
      {asking && (
        <ConfirmDialog
          title={t.household.leaveTitle}
          body={
            isLastMember
              ? t.household.leaveLastBody
              : isOwner
                ? t.household.leaveOwnerBody
                : t.household.leaveBody
          }
          confirmLabel={isLastMember ? t.household.confirmLeaveLast : t.household.confirmLeave}
          busy={busy || checking}
          onConfirm={() =>
            // Agreed to deleting only if the dialog spoke of it.
            run(() => leaveHousehold(householdId, { deleteIfLast: isLastMember }), {
              onSuccess: () => {
                router.replace('/');
                close();
              },
              onFailure: () => {
                close();
                // Who is there may have changed, and with it what leaving means.
                router.refresh();
              },
            })
          }
          // Too late once it is under way.
          onCancel={() => !busy && close()}
        />
      )}
    </div>
  );
}
