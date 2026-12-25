import { MemberSchema, PendingInviteSchema } from '@barakah/shared';
import type { Metadata } from 'next';
import { getI18n } from '@barakah/ui/i18n/server';
import { HouseholdSettings } from '../../../../components/household/household-settings';
import { RememberOnboarded } from '../../../../components/shell/remember-onboarded';
import { SavedLocale } from '../../../../components/shell/saved-locale';
import { getLedgers, getMe, getSelectedHousehold } from '../../../../lib/ledger-data';
import { pickHousehold } from '../../../../lib/ledgers';
import { serverGet } from '../../../../lib/server-api';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.household.title };
}

export default async function HouseholdPage() {
  const [me, ledgers, selected] = await Promise.all([
    getMe(),
    getLedgers(),
    getSelectedHousehold(),
  ]);
  const household = pickHousehold(ledgers, selected)?.household ?? null;
  const [members, invites] = await Promise.all([
    household ? serverGet(`/households/${household.id}/members`, MemberSchema.array()) : [],
    household?.ownerId === me.id
      ? serverGet(`/households/${household.id}/invites`, PendingInviteSchema.array())
      : [],
  ]);
  return (
    <>
      <SavedLocale saved={me.locale} />
      {household && <RememberOnboarded />}
      <HouseholdSettings
        me={me.id}
        household={household}
        members={members}
        invites={invites}
        timezone={me.timezone}
        runsHousehold={ledgers.some((l) => l.household?.role === 'partner')}
      />
    </>
  );
}
