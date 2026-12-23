import { getI18n } from '@barakah/ui/i18n/server';
import { OnboardingSkeleton } from '../../../components/household/skeletons';

export default async function Loading() {
  const { t } = await getI18n();
  return <OnboardingSkeleton label={t.common.loading} />;
}
