'use client';

import type { HouseholdRole, PendingInvite } from '@barakah/shared';
import { Button } from '@barakah/ui/components/ui/button';
import { Input } from '@barakah/ui/components/ui/input';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { Copy, Link as LinkIcon, Share2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { cancelInvite, createInvite } from '../../lib/household-actions';
import { FormError } from '../auth/parts';
import { control } from '../shell/styles';
import { useHouseholdAction } from './use-household-action';

/** Makes an invite link for a partner or a viewer, to copy or share, and cancels unused ones. */
export function InvitePanel({
  householdId,
  pending,
  timezone,
}: {
  householdId: string;
  pending: PendingInvite[];
  timezone: string;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const [invite, setInvite] = useState<{ id: string; role: HouseholdRole; link: string }>();
  const [copied, setCopied] = useState(false);
  const { busy, error, run } = useHouseholdAction();
  const roles = [
    { role: 'partner', label: t.household.invitePartner },
    { role: 'viewer', label: t.household.inviteViewer },
  ] as const;

  const make = (role: HouseholdRole) =>
    run(() => createInvite(householdId, role), {
      onSuccess: ({ id, token }) => {
        setCopied(false);
        setInvite({ id, role, link: `${window.location.origin}/invite/${token}` });
        router.refresh();
      },
    });

  const cancel = (id: string) =>
    run(() => cancelInvite(householdId, id), {
      onSuccess: () => {
        setInvite((shown) => (shown?.id === id ? undefined : shown));
        // The button pressed goes with its row.
        heading.current?.focus();
        router.refresh();
      },
    });

  const until = (expiresAt: string) =>
    new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-BD', {
      day: 'numeric',
      month: 'long',
      timeZone: timezone,
    }).format(new Date(expiresAt));

  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      // Not allowed here: the link can still be selected and copied by hand.
      setCopied(false);
    }
  }

  async function share(link: string) {
    try {
      await navigator.share({ text: t.household.shareText, url: link });
    } catch {
      // The person closed the share sheet; nothing to do.
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-solid border-border bg-card p-4">
      <h2 ref={heading} tabIndex={-1} className="font-sans text-base font-semibold outline-none">
        {t.household.inviteTitle}
      </h2>
      <div className="grid grid-cols-2 gap-2">
        {roles.map(({ role, label }) => {
          const chosen = invite?.role === role;
          return (
            <button
              key={role}
              type="button"
              data-slot="button"
              aria-pressed={chosen}
              // Not `disabled`: the button just pressed would lose the focus.
              aria-disabled={busy}
              onClick={() => !busy && make(role)}
              className={cn(
                control,
                'min-h-12 rounded-lg border-solid px-2 text-sm font-medium',
                chosen ? 'border-2 border-primary bg-primary/12' : 'border border-border-strong',
              )}
            >
              {label}
            </button>
          );
        })}
      </div>
      {error && <FormError>{error}</FormError>}
      {invite && (
        <>
          <div className="relative">
            <LinkIcon
              aria-hidden="true"
              className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              aria-label={t.household.inviteLink}
              readOnly
              value={invite.link}
              onFocus={(e) => e.currentTarget.select()}
              className="min-h-12 truncate ps-10 pe-3 text-sm text-muted-foreground"
            />
          </div>
          <div className="grid auto-cols-fr grid-flow-col gap-2">
            <Button
              variant="outline"
              className="min-h-12 text-[15px]"
              onClick={() => copy(invite.link)}
            >
              <Copy aria-hidden="true" />
              <span aria-live="polite">{copied ? t.household.copied : t.household.copy}</span>
            </Button>
            {typeof navigator.share === 'function' && (
              <Button className="min-h-12 text-[15px]" onClick={() => share(invite.link)}>
                <Share2 aria-hidden="true" />
                {t.household.share}
              </Button>
            )}
          </div>
          <p className="text-[13px] text-muted-foreground">{t.household.inviteHint}</p>
        </>
      )}
      {pending.length > 0 && (
        <div>
          <h3 id="pending-invites" className="font-sans text-sm font-medium">
            {t.household.pendingInvites}
          </h3>
          <ul aria-labelledby="pending-invites" className="m-0 list-none p-0">
            {pending.map(({ id, role, expiresAt }) => (
              <li
                key={id}
                className="flex items-center gap-3 border-0 border-t border-solid border-border py-1 text-[15px] first:border-t-0"
              >
                <div className="min-w-0 flex-1">
                  <p className="leading-[22px]!">{t.household.roles[role]}</p>
                  <p className="text-[13px] leading-[18px]! text-muted-foreground">
                    {t.household.inviteUntil(until(expiresAt))}
                  </p>
                </div>
                <button
                  type="button"
                  data-slot="button"
                  aria-label={t.household.cancelInvite(t.household.roles[role], until(expiresAt))}
                  aria-disabled={busy}
                  onClick={() => !busy && cancel(id)}
                  className={cn(
                    control,
                    'flex size-11 shrink-0 items-center justify-center rounded-lg text-spending',
                  )}
                >
                  <X aria-hidden="true" className="size-5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
