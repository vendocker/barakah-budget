import type { Metadata } from 'next';
import { connection } from 'next/server';
import { getI18n } from '@barakah/ui/i18n/server';
import { LandingPage } from '../components/landing/landing-page';
import { loadSiteEnv } from '../config/env';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: { absolute: t.meta.homeTitle }, description: t.meta.description };
}

export default async function HomePage() {
  await connection();
  const env = loadSiteEnv();
  return <LandingPage appUrl={env.APP_URL} docsUrl={env.DOCS_URL} />;
}
