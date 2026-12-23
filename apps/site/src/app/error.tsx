'use client';

import Link from 'next/link';
import { useI18n } from '@barakah/ui/i18n/client';

export default function SiteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useI18n();
  return (
    <main id="main" className="container page center-page">
      <div className="card stack" role="alert">
        <p className="eyebrow">{t.errors.eyebrow}</p>
        <h1>{t.errors.title}</h1>
        <p className="muted">{t.errors.body}</p>
        {error.digest && <p className="faint">{t.errors.reference(error.digest)}</p>}
        <div className="cluster">
          <button type="button" className="btn" onClick={() => reset()}>
            {t.errors.tryAgain}
          </button>
          <Link href="/" className="btn btn--secondary">
            {t.errors.backHome}
          </Link>
        </div>
      </div>
    </main>
  );
}
