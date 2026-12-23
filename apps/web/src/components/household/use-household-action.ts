'use client';

import { useI18n } from '@barakah/ui/i18n/client';
import { useState, useTransition } from 'react';
import { type HouseholdErrorKey, householdErrorKey } from '../../lib/household';
import type { HouseholdResult } from '../../lib/household-actions';

/**
 * Runs a household change. `busy` lasts until the page that `onSuccess` opens is there, so that
 * nothing is sent twice; `error` is a sentence for the person.
 */
export function useHouseholdAction() {
  const { t } = useI18n();
  const [busy, startTransition] = useTransition();
  const [failure, setFailure] = useState<HouseholdErrorKey>();

  function run<T>(
    action: () => Promise<HouseholdResult<T>>,
    { onSuccess, onFailure }: { onSuccess: (result: T) => void; onFailure?: () => void },
  ) {
    setFailure(undefined);
    startTransition(async () => {
      const res = await action().catch(() => ({ ok: false as const, code: undefined }));
      startTransition(() => {
        if (res.ok) {
          onSuccess(res);
          return;
        }
        setFailure(householdErrorKey(res.code));
        onFailure?.();
      });
    });
  }

  return { busy, error: failure && t.errors[failure], setFailure, run };
}
