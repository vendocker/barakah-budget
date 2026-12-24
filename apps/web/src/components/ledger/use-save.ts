'use client';

import { useState, useTransition } from 'react';

/**
 * Runs a change to the ledger. `busy` lasts until the page shows the new figures, so that nothing
 * is sent twice; `failed` when it was refused or could not be sent.
 */
export function useSave() {
  const [busy, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function save(action: () => Promise<{ ok: boolean }>, onSaved?: () => void) {
    setFailed(false);
    startTransition(async () => {
      const { ok } = await action().catch(() => ({ ok: false }));
      startTransition(() => {
        if (ok) onSaved?.();
        else setFailed(true);
      });
    });
  }

  return { busy, failed, save };
}
