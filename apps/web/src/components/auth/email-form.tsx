'use client';

import { Button } from '@barakah/ui/components/ui/button';
import { useI18n } from '@barakah/ui/i18n/client';
import { ArrowRight, Mail } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { FormError, IconInput } from './parts';
import { sendEmailLink } from './sign-in-actions';

/** Asks for the address and mails a sign-in link. */
export function EmailForm({ next }: { next: string }) {
  const { t, locale } = useI18n();
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string>();

  async function submit(e: FormEvent) {
    e.preventDefault();
    setState('sending');
    setError(undefined);
    const res = await sendEmailLink(email.trim(), next, locale);
    setState(res.ok ? 'sent' : 'idle');
    if (res.ok) return;
    if (res.code === 'too_many_links') setError(t.auth.tooManyLinks);
    else setError(res.status === 429 ? t.errors.rateLimited : t.auth.sendFailed);
  }

  if (state === 'sent') {
    return (
      <div className="flex gap-3 rounded-[14px] border border-solid border-border bg-card p-4">
        <Mail aria-hidden="true" className="size-5 shrink-0 text-primary" />
        <p role="status" className="text-sm leading-[1.6]! text-muted-foreground">
          {t.auth.checkEmail}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3.5">
      <label htmlFor="email" className="text-sm font-medium">
        {t.auth.emailLabel}
      </label>
      <IconInput
        icon={Mail}
        id="email"
        type="email"
        autoComplete="email"
        placeholder="name@example.com"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      {error && <FormError>{error}</FormError>}
      <Button type="submit" disabled={state === 'sending'}>
        {state === 'sending' ? (
          t.auth.sending
        ) : (
          <>
            {t.auth.sendLink}
            <ArrowRight aria-hidden="true" />
          </>
        )}
      </Button>
    </form>
  );
}
