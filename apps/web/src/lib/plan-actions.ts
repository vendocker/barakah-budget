'use server';

import {
  type CreatePlanItemRequest,
  PlanItemSchema,
  type SaveVerdictRequest,
  type UpdatePlanItemRequest,
  type Verdict,
  VerdictSchema,
} from '@barakah/shared';
import type { ApiResult } from './api-client';
import { ledgerChange, saveResult, type SaveResult } from './ledger-change';
import { serverRequest } from './server-api';

const items = (ledgerId: string) => `/ledgers/${encodeURIComponent(ledgerId)}/plan-items`;
const verdict = (ledgerId: string, itemKey: string) =>
  `/ledgers/${encodeURIComponent(ledgerId)}/verdicts/${encodeURIComponent(itemKey)}`;

const change = (res: ApiResult<unknown>) => ledgerChange(res, 'plan_item_not_found');

export async function addPlanItem(
  ledgerId: string,
  item: CreatePlanItemRequest,
): Promise<SaveResult> {
  return change(
    await serverRequest(items(ledgerId), PlanItemSchema, { method: 'POST', body: item }),
  ).result;
}

export async function updatePlanItem(
  ledgerId: string,
  id: string,
  changes: UpdatePlanItemRequest,
): Promise<SaveResult> {
  return change(
    await serverRequest(`${items(ledgerId)}/${encodeURIComponent(id)}`, PlanItemSchema, {
      method: 'PATCH',
      body: changes,
    }),
  ).result;
}

export async function deletePlanItem(ledgerId: string, id: string): Promise<SaveResult> {
  const res = await serverRequest(`${items(ledgerId)}/${encodeURIComponent(id)}`, null, {
    method: 'DELETE',
  });
  const { result, gone } = change(res);
  return gone ? { ok: true } : result;
}

/** What was answered about an item before; null when nothing was, or when it cannot be read. */
export async function getVerdict(ledgerId: string, itemKey: string): Promise<Verdict | null> {
  const res = await serverRequest(verdict(ledgerId, itemKey), VerdictSchema);
  return res.ok ? res.data : null;
}

export async function saveVerdict(
  ledgerId: string,
  itemKey: string,
  body: SaveVerdictRequest,
): Promise<SaveResult> {
  const res = await serverRequest(verdict(ledgerId, itemKey), VerdictSchema, {
    method: 'PUT',
    body,
  });
  return saveResult(res);
}
