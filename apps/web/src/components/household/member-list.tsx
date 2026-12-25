'use client';

import type { Member } from '@barakah/shared';
import { ConfirmDialog } from '@barakah/ui/components/ui/confirm-dialog';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { House, UserMinus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { removeMember } from '../../lib/household-actions';
import { initial } from '../../lib/initial';
import { FormError } from '../auth/parts';
import { control } from '../shell/styles';
import { useHouseholdAction } from './use-household-action';

/** Who belongs to the household. Its owner can remove the others. */
export function MemberList({
  me,
  household,
  members,
  onRemoveTried,
}: {
  me: string;
  household: { id: string; name: string; ownerId: string };
  members: Member[];
  /** After trying to remove someone. Unused invites may be cancelled now, even if it failed here. */
  onRemoveTried: () => void;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [removing, setRemoving] = useState<Member>();
  const { busy, error, run } = useHouseholdAction();
  const close = () => setRemoving(undefined);
  const heading = useRef<HTMLHeadingElement>(null);
  const asked = useRef(false);

  // The dialog gives focus back to the button that opened it, which goes with the removed row.
  useEffect(() => {
    if (!asked.current || removing || document.activeElement !== document.body) return;
    asked.current = false;
    heading.current?.focus();
  }, [members, removing]);

  return (
    <>
      <section className="overflow-hidden rounded-2xl border border-solid border-border bg-card">
        <h2
          ref={heading}
          tabIndex={-1}
          className="flex items-center gap-2 px-3.5 py-3 font-sans text-base leading-6! font-semibold outline-none"
        >
          <House aria-hidden="true" className="size-5 shrink-0 text-primary" />
          <span className="min-w-0 wrap-break-word">{household.name}</span>
        </h2>
        <ul className="m-0 list-none p-0">
          {members.map((m) => {
            const isOwner = m.userId === household.ownerId;
            return (
              <li
                key={m.userId}
                className="flex items-center gap-3 border-0 border-t border-solid border-border px-3.5 py-3 text-[15px]"
              >
                <div
                  aria-hidden="true"
                  className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-full font-semibold',
                    isOwner
                      ? 'bg-primary/12 text-primary'
                      : m.role === 'partner'
                        ? 'bg-savings/14 text-savings'
                        : 'bg-muted text-muted-foreground',
                  )}
                >
                  {initial(m.displayName)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="leading-[22px]! wrap-break-word">{m.displayName}</p>
                  <p className="text-[13px] leading-[18px]! text-muted-foreground">
                    {[
                      t.household.roles[m.role],
                      isOwner && t.household.owner,
                      m.userId === me && t.household.you,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                {household.ownerId === me && m.userId !== me && (
                  <button
                    type="button"
                    data-slot="button"
                    aria-label={t.household.removeLabel(m.displayName)}
                    onClick={() => {
                      asked.current = true;
                      setRemoving(m);
                    }}
                    className={cn(
                      control,
                      'flex size-11 shrink-0 items-center justify-center rounded-lg text-spending',
                    )}
                  >
                    <UserMinus aria-hidden="true" className="size-5" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      {error && <FormError>{error}</FormError>}
      {removing && (
        <ConfirmDialog
          title={t.household.removeTitle(removing.displayName)}
          body={t.household.removeBody}
          confirmLabel={t.household.confirmRemove}
          busy={busy}
          onConfirm={() =>
            run(() => removeMember(household.id, removing.userId), {
              onSuccess: () => {
                onRemoveTried();
                router.refresh();
                close();
              },
              // The list may be out of date: changed on another device.
              onFailure: () => {
                onRemoveTried();
                router.refresh();
                close();
              },
            })
          }
          onCancel={() => {
            // Too late once it is under way.
            if (busy) return;
            asked.current = false;
            close();
          }}
        />
      )}
    </>
  );
}
