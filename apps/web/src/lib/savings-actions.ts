'use server';

import {
  type CreateSectorRequest,
  type MoveRequest,
  type Sector,
  SectorSchema,
  type SectorSplitsRequest,
  type UpdateSectorRequest,
  type WithdrawRequest,
} from '@barakah/shared';
import type { ApiResult } from './api-client';
import { ledgerChange, type SaveResult } from './ledger-change';
import { serverRequest } from './server-api';

const ledger = (ledgerId: string) => `/ledgers/${encodeURIComponent(ledgerId)}`;
const sector = (ledgerId: string, id: string) =>
  `${ledger(ledgerId)}/sectors/${encodeURIComponent(id)}`;

const change = (res: ApiResult<unknown>) => ledgerChange(res, 'sector_not_found');

const add = (ledgerId: string, body: CreateSectorRequest): Promise<ApiResult<Sector>> =>
  serverRequest(`${ledger(ledgerId)}/sectors`, SectorSchema, { method: 'POST', body });

export async function addCustomSector(ledgerId: string, name: string): Promise<SaveResult> {
  return change(await add(ledgerId, { kind: 'custom', name })).result;
}

/** The id of the new sector, null when it was not added. */
export async function addFamilySector(ledgerId: string): Promise<string | null> {
  const res = await add(ledgerId, { kind: 'family' });
  // Someone else may have added it: show it, so that the next try finds it.
  ledgerChange(res, 'family_exists');
  return res.ok ? res.data.id : null;
}

export async function updateSector(
  ledgerId: string,
  id: string,
  changes: UpdateSectorRequest,
): Promise<SaveResult> {
  return change(
    await serverRequest(sector(ledgerId, id), SectorSchema, { method: 'PATCH', body: changes }),
  ).result;
}

export async function deleteSector(ledgerId: string, id: string): Promise<SaveResult> {
  const { result, gone } = change(
    await serverRequest(sector(ledgerId, id), null, { method: 'DELETE' }),
  );
  return { ok: result.ok || gone };
}

export async function setSplits(
  ledgerId: string,
  splits: SectorSplitsRequest,
): Promise<SaveResult> {
  return change(
    await serverRequest(`${ledger(ledgerId)}/sector-splits`, null, { method: 'PUT', body: splits }),
  ).result;
}

export async function withdrawMoney(ledgerId: string, body: WithdrawRequest): Promise<SaveResult> {
  return change(
    await serverRequest(`${ledger(ledgerId)}/sector-entries/withdraw`, null, {
      method: 'POST',
      body,
    }),
  ).result;
}

export async function moveMoney(ledgerId: string, body: MoveRequest): Promise<SaveResult> {
  return change(
    await serverRequest(`${ledger(ledgerId)}/sector-entries/move`, null, { method: 'POST', body }),
  ).result;
}
