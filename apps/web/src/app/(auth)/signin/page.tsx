import { safeNext } from '@barakah/shared';
import { getI18n } from '@barakah/ui/i18n/server';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SignIn } from '../../../components/auth/sign-in';
import { getPublicConfig } from '../../../config/public-config';
import { getSignedInLedgers } from '../../../lib/ledger-data';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.signIn };
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const next = safeNext([query.next].flat()[0]);
  if (await getSignedInLedgers()) redirect(next);

  const { apiUrl, authMode, googleEnabled } = getPublicConfig();
  return (
    <SignIn
      apiUrl={apiUrl}
      authMode={authMode}
      googleEnabled={googleEnabled}
      next={next}
      googleError={
        query.error === 'google' || query.error === 'google_email' ? query.error : undefined
      }
    />
  );
}
