import type { Metadata } from 'next';
import { getI18n } from '@barakah/ui/i18n/server';
import { AcceptInvite } from '../../../../components/household/accept-invite';
import { SavedLocale } from '../../../../components/shell/saved-locale';
import { getMe } from '../../../../lib/ledger-data';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  // The address lets one person into a household: never pass it on.
  return {
    title: t.household.inviteLink,
    referrer: 'no-referrer',
    robots: { index: false },
  };
}

/** Where an invite link opens. Signed-out people sign in first and come back here. */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const [{ token }, me] = await Promise.all([params, getMe()]);
  return (
    <>
      <SavedLocale saved={me.locale} />
      <AcceptInvite token={token} />
    </>
  );
}
