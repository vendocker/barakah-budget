'use client';

import { useRef, useState, useTransition } from 'react';
import { useI18n } from '@barakah/ui/i18n/client';
import type { EntryResult } from '../../lib/expense-actions';

// A lost response must not turn a retry into another expense or transfer.
export function useEntrySave(fallback: string) {
  const { t } = useI18n();
  const [entryId, setEntryId] = useState(() => crypto.randomUUID());
  const [busy, startTransition] = useTransition();
  const sending = useRef(false);
  const [error, setError] = useState<string>();

  function save(action: () => Promise<EntryResult>, onSaved: () => void, onGone?: () => void) {
    if (sending.current || busy) return;
    sending.current = true;
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await action().catch((): EntryResult => ({ ok: false }));
        if (result.ok || result.code === 'id_taken') {
          setEntryId(crypto.randomUUID());
          if (result.ok) onSaved();
          else setError(t.expenses.idTaken);
        } else if (result.code === 'plan_item_not_found') {
          onGone?.();
          setError(t.expenses.gone);
        } else if (result.code === 'date_out_of_range') setError(t.expenses.dateRange);
        else setError(result.denied ? t.errors.noLongerAllowed : fallback);
      } finally {
        sending.current = false;
      }
    });
  }
  return { entryId, busy, error, save };
}
