'use client';

import { useState } from 'react';
import { useI18n } from '@barakah/ui/i18n/client';
import { browserApi } from '../../lib/browser-api';
import { useMutation } from './use-mutation';

/** Two-step inline delete: no blocking browser dialog, and keyboard friendly. */
export function DeleteTransactionButton({
  ledgerId,
  id,
  label,
}: {
  ledgerId: string;
  id: string;
  label: string;
}) {
  const { t } = useI18n();
  const { busy, message, run } = useMutation();
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        className="btn btn--ghost btn--sm"
        aria-label={t.transactions.table.deleteLabel(label)}
        onClick={() => setConfirming(true)}
      >
        {t.common.delete}
      </button>
    );
  }
  return (
    <span className="cluster confirm" style={{ gap: '0.4rem', justifyContent: 'flex-end' }}>
      <button
        type="button"
        className="btn btn--danger btn--sm"
        disabled={busy}
        autoFocus
        aria-label={t.transactions.table.confirmDeleteLabel(label)}
        onClick={() =>
          void run(() =>
            browserApi(`/ledgers/${ledgerId}/transactions/${id}`, null, { method: 'DELETE' }),
          )
        }
      >
        {busy ? t.common.deleting : t.common.confirm}
      </button>
      <button type="button" className="btn btn--ghost btn--sm" onClick={() => setConfirming(false)}>
        {t.common.cancel}
      </button>
      {message && (
        <span className="field-error" role="alert">
          {message}
        </span>
      )}
    </span>
  );
}
