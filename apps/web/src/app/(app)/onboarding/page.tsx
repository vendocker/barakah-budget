import type { Metadata } from 'next';
import { getI18n } from '@barakah/ui/i18n/server';
import { Onboarding } from '../../../components/household/onboarding';
import { SavedLocale } from '../../../components/shell/saved-locale';
import { getMe } from '../../../lib/ledger-data';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.onboarding.title };
}

export default async function OnboardingPage() {
  const me = await getMe();
  return (
    <>
      <SavedLocale saved={me.locale} />
      <Onboarding />
    </>
  );
}
