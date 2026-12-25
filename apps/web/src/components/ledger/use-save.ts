'use client';

import { useState, useTransition } from 'react';
import type { SaveResult } from '../../lib/ledger-change';

/**
 * Runs a change to the ledger. `busy` lasts until the page shows the new figures, so that nothing
 * is sent twice; `failed` when it was refused or could not be sent, `denied` too when trying again
 * is no use: they may not change this ledger any more.
 */
export function useSave() {
  const [busy, startTransition] = useTransition();
  const [failure, setFailure] = useState<SaveResult>();

  function save(action: () => Promise<SaveResult>, onSaved?: () => void) {
    setFailure(undefined);
    startTransition(async () => {
      const result = await action().catch((): SaveResult => ({ ok: false }));
      startTransition(() => {
        if (result.ok) onSaved?.();
        else setFailure(result);
      });
    });
  }

  return { busy, failed: !!failure, denied: !!failure?.denied, save };
}
