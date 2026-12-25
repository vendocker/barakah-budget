import { revalidatePath } from 'next/cache';
import type { ApiResult } from './api-client';

/** `denied`: the ledger is no longer theirs to change, so trying again is no use. */
export type SaveResult = { ok: boolean; denied?: boolean };

export function saveResult(res: ApiResult<unknown>): SaveResult {
  const denied = !res.ok && (res.code === 'read_only' || res.code === 'ledger_not_found');
  return { ok: res.ok, ...(denied && { denied }) };
}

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
  return { result: saveResult(res), gone };
}
