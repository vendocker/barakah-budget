'use client';

import Link from 'next/link';
import { useI18n } from '@barakah/ui/i18n/client';

/** Body of the root error.tsx. */
export function ErrorPanel({ error, retry }: { error: unknown; retry: () => void }) {
  const { t } = useI18n();
  const digest = error instanceof Error && 'digest' in error ? String(error.digest) : undefined;
  return (
    <div className="card stack" role="alert">
      <p className="eyebrow">{t.errors.eyebrow}</p>
      <h1>{t.errors.title}</h1>
      <p className="muted">{t.errors.body}</p>
      {digest && <p className="faint">{t.errors.reference(digest)}</p>}
      <div className="cluster">
        <button type="button" className="btn" onClick={() => retry()}>
          {t.errors.tryAgain}
        </button>
        <Link href="/" className="btn btn--secondary">
          {t.errors.backHome}
        </Link>
      </div>
    </div>
  );
}
