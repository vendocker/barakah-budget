import type { Dictionary } from '@barakah/ui/i18n/dictionaries';
import { translateApiMessage } from '../i18n/translate';
import type { ApiError } from './api-client';

/** One user-facing sentence, in the user's language, for a failed API call. */
export function describeFailure(
  res: ApiError,
  t: Dictionary,
  { offline = false }: { offline?: boolean } = {},
): string {
  if (res.status === 0) return offline ? t.errors.offline : t.errors.unreachable;
  if (res.status === 429) return t.errors.rateLimited;
  if (res.errors) return t.common.fixFields;
  if (res.status >= 500) return t.errors.server;
  return translateApiMessage(res.message, t);
}

export function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}
