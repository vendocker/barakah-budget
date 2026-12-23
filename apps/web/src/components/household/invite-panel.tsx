'use client';

import type { HouseholdRole } from '@barakah/shared';
import { Button } from '@barakah/ui/components/ui/button';
import { Input } from '@barakah/ui/components/ui/input';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { Copy, Link as LinkIcon, Share2 } from 'lucide-react';
import { useState } from 'react';
import { createInvite } from '../../lib/household-actions';
import { FormError } from '../auth/parts';
import { control } from '../shell/styles';
import { useHouseholdAction } from './use-household-action';

/** Makes an invite link for a partner or a viewer, to copy or share. */
export function InvitePanel({ householdId }: { householdId: string }) {
  const { t } = useI18n();
  const [invite, setInvite] = useState<{ role: HouseholdRole; link: string }>();
  const [copied, setCopied] = useState(false);
  const { busy, error, run } = useHouseholdAction();
  const roles = [
    { role: 'partner', label: t.household.invitePartner },
    { role: 'viewer', label: t.household.inviteViewer },
  ] as const;

  const make = (role: HouseholdRole) =>
    run(() => createInvite(householdId, role), {
      onSuccess: ({ token }) => {
        setCopied(false);
        setInvite({ role, link: `${window.location.origin}/invite/${token}` });
      },
    });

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
      <h2 className="font-sans text-base font-semibold">{t.household.inviteTitle}</h2>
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
    </section>
  );
}
