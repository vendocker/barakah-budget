'use client';

import { useState } from 'react';
import { useI18n } from '@barakah/ui/i18n/client';
import { browserApi } from '../../lib/browser-api';
import { useMutation } from './use-mutation';

/**
 * Archive (two-step) or restore (one click) an account or category. History is always kept;
 * archived items just can't be used for new transactions.
 */
export function ArchiveButton({
  path,
  archived,
  name,
}: {
  path: string;
  archived: boolean;
  name: string;
}) {
  const { t } = useI18n();
  const { busy, message, run } = useMutation();
  const [confirming, setConfirming] = useState(false);
  const toggle = () =>
    void run(() => browserApi(path, null, { method: 'PATCH', body: { archived: !archived } })).then(
      (ok) => {
        if (ok) setConfirming(false);
      },
    );
  const error = message && (
    <span className="field-error" role="alert">
      {message}
    </span>
  );

  if (archived) {
    return (
      <span className="cluster" style={{ gap: '0.4rem' }}>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          disabled={busy}
          aria-label={t.archive.restoreLabel(name)}
          onClick={toggle}
        >
          {busy ? t.common.restoring : t.common.restore}
        </button>
        {error}
      </span>
    );
  }

  if (!confirming) {
    return (
      <button
        type="button"
        className="btn btn--ghost btn--sm"
        aria-label={t.archive.archiveLabel(name)}
        onClick={() => setConfirming(true)}
      >
        {t.common.archive}
      </button>
    );
  }

  return (
    <span className="cluster confirm" style={{ gap: '0.4rem' }}>
      <button
        type="button"
        className="btn btn--danger btn--sm"
        disabled={busy}
        autoFocus
        aria-label={t.archive.confirmLabel(name)}
        onClick={toggle}
      >
        {busy ? t.common.archiving : t.common.confirm}
      </button>
      <button type="button" className="btn btn--ghost btn--sm" onClick={() => setConfirming(false)}>
        {t.common.cancel}
      </button>
      {error}
    </span>
  );
}
