'use server';

import {
  type CloseEntry,
  type CreateSectorRequest,
  type MoveRequest,
  type Sector,
  SectorSchema,
  type SectorSplitsRequest,
  type UpdateSectorRequest,
  type WithdrawRequest,
} from '@barakah/shared';
import type { ApiResult } from './api-client';
import type { EntryResult } from './expense-actions';
import { ledgerChange, type SaveResult } from './ledger-change';
import { serverRequest } from './server-api';

const ledger = (ledgerId: string) => `/ledgers/${encodeURIComponent(ledgerId)}`;
const sector = (ledgerId: string, id: string) =>
  `${ledger(ledgerId)}/sectors/${encodeURIComponent(id)}`;

/** Refused because of what someone else did: the screen is out of date, so trying again needs it new. */
const OUT_OF_DATE = [
  'sector_not_found',
  'family_exists',
  'sector_has_money',
  'sector_cannot_split',
  'split_over_100',
  'id_taken',
  'month_already_closed',
  'sector_not_in_ledger',
];

function change(res: ApiResult<unknown>): SaveResult {
  const code = OUT_OF_DATE.find((c) => !res.ok && res.code === c) ?? 'sector_not_found';
  return ledgerChange(res, code).result;
}

function entryChange(res: ApiResult<unknown>): EntryResult {
  return { ...change(res), ...(!res.ok && res.code && { code: res.code }) };
}

const add = (ledgerId: string, body: CreateSectorRequest): Promise<ApiResult<Sector>> =>
  serverRequest(`${ledger(ledgerId)}/sectors`, SectorSchema, { method: 'POST', body });

export async function addCustomSector(ledgerId: string, name: string): Promise<SaveResult> {
  return change(await add(ledgerId, { kind: 'custom', name }));
}

/** The id of the new sector, null when it was not added. */
export async function addFamilySector(ledgerId: string): Promise<string | null> {
  const res = await add(ledgerId, { kind: 'family' });
  change(res);
  return res.ok ? res.data.id : null;
}

export async function updateSector(
  ledgerId: string,
  id: string,
  changes: UpdateSectorRequest,
): Promise<SaveResult> {
  return change(
    await serverRequest(sector(ledgerId, id), SectorSchema, { method: 'PATCH', body: changes }),
  );
}

export async function deleteSector(ledgerId: string, id: string): Promise<SaveResult> {
  const res = await serverRequest(sector(ledgerId, id), null, { method: 'DELETE' });
  const result = change(res);
  return !res.ok && res.code === 'sector_not_found' ? { ok: true } : result;
}

export async function setSplits(
  ledgerId: string,
  splits: SectorSplitsRequest,
): Promise<SaveResult> {
  return change(
    await serverRequest(`${ledger(ledgerId)}/sector-splits`, null, { method: 'PUT', body: splits }),
  );
}

export async function withdrawMoney(ledgerId: string, body: WithdrawRequest): Promise<EntryResult> {
  return entryChange(
    await serverRequest(`${ledger(ledgerId)}/sector-entries/withdraw`, null, {
      method: 'POST',
      body,
    }),
  );
}

export async function moveMoney(ledgerId: string, body: MoveRequest): Promise<EntryResult> {
  return entryChange(
    await serverRequest(`${ledger(ledgerId)}/sector-entries/move`, null, { method: 'POST', body }),
  );
}

/** Puts what was saved in a month into the sectors, once. */
export async function closeMonth(
  ledgerId: string,
  month: string,
  entries: CloseEntry[],
): Promise<EntryResult> {
  return entryChange(
    await serverRequest(`${ledger(ledgerId)}/months/${encodeURIComponent(month)}/close`, null, {
      method: 'POST',
      body: { entries },
    }),
  );
}
