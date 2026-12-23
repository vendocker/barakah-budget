'use client';

import { Button } from '@barakah/ui/components/ui/button';
import { Input } from '@barakah/ui/components/ui/input';
import { useI18n } from '@barakah/ui/i18n/client';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { extractInviteToken } from '../../lib/household';

/** Opens the invite of a pasted link. */
export function JoinInviteForm() {
  const { t } = useI18n();
  const router = useRouter();
  const [link, setLink] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    const token = extractInviteToken(link);
    if (token) router.push(`/invite/${encodeURIComponent(token)}`);
  }

  return (
    <form onSubmit={submit} className="flex gap-2">
      <Input
        aria-label={t.onboarding.inviteLabel}
        value={link}
        onChange={(e) => setLink(e.target.value)}
        placeholder={t.onboarding.invitePlaceholder}
        autoComplete="off"
        required
        className="min-w-0 flex-1"
      />
      <Button type="submit" variant="outline" className="shrink-0 bg-inset px-[18px]">
        {t.onboarding.join}
      </Button>
    </form>
  );
}
