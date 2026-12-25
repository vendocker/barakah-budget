'use client';

import { useI18n } from '@barakah/ui/i18n/client';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import type { PublicConfig } from '../../config/public-config';
import { EmailForm } from './email-form';
import { GoogleButton } from './google-button';
import { LanguageToggle } from './language-toggle';
import { FormError } from './parts';
import { PhoneForm } from './phone-form';

export type SignInProps = Pick<PublicConfig, 'apiUrl' | 'authMode' | 'googleEnabled'> & {
  /** Where to go afterwards; already safe. */
  next: string;
  /** The person came back from Google without being signed in. */
  /** Why Google sign-in did not work, as the API says it in the address. */
  googleError?: 'google' | 'google_email';
};

/** The sign-in screen (Main.html); its code step is Otp.html. New people sign up here too. */
export function SignIn({ apiUrl, authMode, googleEnabled, next, googleError }: SignInProps) {
  const { t } = useI18n();
  const [enteringCode, setEnteringCode] = useState(false);

  const form =
    authMode === 'phone' ? (
      <PhoneForm next={next} onStepChange={(step) => setEnteringCode(step === 'code')} />
    ) : (
      <EmailForm next={next} />
    );

  // The wrappers stay the same in both layouts, so that the form keeps what was typed.
  return (
    <main
      id="main"
      className={`flex min-h-dvh flex-col px-6 pb-8 ${enteringCode ? 'pt-4' : 'pt-6'}`}
    >
      {!enteringCode && (
        <div className="flex justify-end">
          <LanguageToggle />
        </div>
      )}
      <div className={`flex flex-1 flex-col gap-8 ${enteringCode ? '' : 'justify-center py-6'}`}>
        {!enteringCode && (
          <header className="flex flex-col items-center gap-4 text-center">
            <div className="flex size-[72px] items-center justify-center rounded-[22px] border border-solid border-border-strong bg-inset">
              <Image
                src="/brand/logo-mark-dark.png"
                alt={t.common.logoAlt}
                width={52}
                height={52}
                priority
                className="[.light_&]:hidden"
              />
              <Image
                src="/brand/logo-mark-light.png"
                alt={t.common.logoAlt}
                width={52}
                height={52}
                className="hidden [.light_&]:block"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <h1 className="font-sans text-3xl font-semibold text-heading">{t.auth.title}</h1>
              <p className="text-base text-muted-foreground">{t.auth.subtitle}</p>
            </div>
          </header>
        )}
        <div className="flex flex-col gap-3.5">
          {form}
          {!enteringCode && googleEnabled && (
            <>
              <div className="flex items-center gap-3 text-sm text-placeholder">
                <span className="h-px flex-1 bg-border" />
                {t.auth.or}
                <span className="h-px flex-1 bg-border" />
              </div>
              <GoogleButton apiUrl={apiUrl} next={next} />
            </>
          )}
          {!enteringCode && googleError && (
            <FormError>
              {googleError === 'google' ? t.auth.googleFailed : t.auth.googleEmailTaken}
            </FormError>
          )}
        </div>
      </div>
      {!enteringCode && (
        <footer className="text-center text-[13px] leading-[1.6]! text-muted-foreground">
          <p>{t.auth.newHere}</p>
          <Link
            href="/privacy"
            className="inline-flex min-h-11 items-center text-primary hover:text-primary"
          >
            {t.privacy.title}
          </Link>
        </footer>
      )}
    </main>
  );
}
