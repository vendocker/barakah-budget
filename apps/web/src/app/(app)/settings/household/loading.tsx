import { getI18n } from '@barakah/ui/i18n/server';
import { HouseholdSkeleton } from '../../../../components/household/skeletons';

export default async function Loading() {
  const { t } = await getI18n();
  return <HouseholdSkeleton label={t.common.loading} />;
}
