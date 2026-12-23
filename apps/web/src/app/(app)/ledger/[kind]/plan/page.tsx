import type { Metadata } from 'next';
import { getI18n } from '@barakah/ui/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.ledger.tabs.plan };
}

/** Placeholder until plan 06 fills it. */
export default async function PlanPage() {
  const { t } = await getI18n();
  return <h1 className="font-sans text-lg font-semibold">{t.ledger.tabs.plan}</h1>;
}
