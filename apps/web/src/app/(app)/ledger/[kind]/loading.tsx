import { getI18n } from '@barakah/ui/i18n/server';
import { TabSkeleton } from '../../../../components/shell/skeletons';

export default async function Loading() {
  const { t } = await getI18n();
  return <TabSkeleton label={t.common.loading} />;
}
