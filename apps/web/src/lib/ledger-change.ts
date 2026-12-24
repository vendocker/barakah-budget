import { revalidatePath } from 'next/cache';
import type { ApiResult } from './api-client';

export type SaveResult = { ok: boolean };

/**
 * After a change to an entry of a ledger: shows the ledger afresh when it is no longer what is on
 * screen, on every tab, because each has the status. `goneCode` is what the API answers for an entry
 * that someone else in the household deleted; `gone` says that it did.
 */
export function ledgerChange(
  res: ApiResult<unknown>,
  goneCode: string,
): { result: SaveResult; gone: boolean } {
  const gone = !res.ok && res.code === goneCode;
  if (res.ok || gone) revalidatePath('/(app)/ledger/[kind]', 'layout');
  return { result: { ok: res.ok }, gone };
}
