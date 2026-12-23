import { getI18n } from '@barakah/ui/i18n/server';
import { ShellSkeleton } from '../../components/shell/skeletons';

export default async function Loading() {
  const { t } = await getI18n();
  return <ShellSkeleton label={t.common.loading} />;
}
