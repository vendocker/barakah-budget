import { PushConfigSchema, ReminderSettingsSchema } from '@barakah/shared';
import type { Metadata } from 'next';
import { getI18n } from '@barakah/ui/i18n/server';
import { ReminderSettings } from '../../../../components/settings/reminder-settings';
import { SavedLocale } from '../../../../components/shell/saved-locale';
import { getMe } from '../../../../lib/ledger-data';
import { serverGet } from '../../../../lib/server-api';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.reminders.title };
}

export default async function RemindersPage() {
  const [me, settings, { vapidPublicKey }] = await Promise.all([
    getMe(),
    serverGet('/me/reminders', ReminderSettingsSchema),
    serverGet('/config/push', PushConfigSchema),
  ]);
  return (
    <>
      <SavedLocale saved={me.locale} />
      <ReminderSettings initial={settings} email={me.email} vapidPublicKey={vapidPublicKey} />
    </>
  );
}
