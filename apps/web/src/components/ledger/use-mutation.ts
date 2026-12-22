'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useI18n } from '@barakah/ui/i18n/client';
import { translateFieldErrors } from '../../i18n/translate';
import type { ApiResult } from '../../lib/api-client';
import { describeFailure, isOffline } from '../../lib/messages';

/** Runs an API mutation, tracks busy/errors, and refreshes the server-rendered page on success. */
export function useMutation() {
  const router = useRouter();
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  /** Client-side validation failure (already in the user's language). */
  function fail(fieldErrors: Record<string, string[]>) {
    setErrors(fieldErrors);
    setMessage(t.common.fixFields);
  }

  async function run<T>(call: () => Promise<ApiResult<T>>): Promise<boolean> {
    setBusy(true);
    setMessage(undefined);
    setErrors({});
    const res = await call();
    setBusy(false);
    if (res.ok) {
      router.refresh();
      return true;
    }
    if (res.status === 401) {
      router.replace('/login');
      return false;
    }
    setErrors(translateFieldErrors(res.errors, t) ?? {});
    setMessage(describeFailure(res, t, { offline: isOffline() }));
    return false;
  }

  return { busy, message, errors, run, fail };
}
