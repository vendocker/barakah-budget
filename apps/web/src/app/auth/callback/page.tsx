import { getI18n } from '@barakah/ui/i18n/server';
import type { Metadata } from 'next';
import { LinkCallback } from '../../../components/auth/link-callback';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  // The address holds a sign-in token: never pass it on.
  return { title: t.meta.signIn, referrer: 'no-referrer', robots: { index: false } };
}

/** Where the link in the sign-in mail opens. */
export default async function CallbackPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <LinkCallback token={[(await searchParams).token].flat()[0]} />;
}
