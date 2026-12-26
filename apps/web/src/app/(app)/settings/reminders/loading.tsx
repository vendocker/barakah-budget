import { getI18n } from '@barakah/ui/i18n/server';
import { RemindersSkeleton } from '../../../../components/settings/skeletons';

export default async function Loading() {
  const { t } = await getI18n();
  return <RemindersSkeleton label={t.common.loading} />;
}
