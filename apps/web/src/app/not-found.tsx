import type { Metadata } from 'next';
import Link from 'next/link';
import { BrandLogo } from '../components/brand';
import { getI18n } from '@barakah/ui/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.notFound };
}

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <main id="main" className="container page center-page">
      <div className="card stack not-found">
        <BrandLogo size={56} alt={t.common.logoAlt} />
        <p className="eyebrow">{t.errors.notFoundEyebrow}</p>
        <h1>{t.errors.notFoundTitle}</h1>
        <p className="muted">{t.errors.notFoundBody}</p>
        <div className="cluster">
          <Link href="/" className="btn">
            {t.errors.backHome}
          </Link>
        </div>
      </div>
    </main>
  );
}
