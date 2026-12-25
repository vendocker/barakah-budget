'use server';

import {
  type CreateIncomeLineRequest,
  IncomeLineSchema,
  type UpdateIncomeLineRequest,
} from '@barakah/shared';
import { z } from 'zod';
import type { ApiResult } from './api-client';
import { ledgerChange, type SaveResult } from './ledger-change';
import { serverRequest } from './server-api';

const income = (ledgerId: string) => `/ledgers/${encodeURIComponent(ledgerId)}/income-lines`;

const change = (res: ApiResult<unknown>) => ledgerChange(res, 'income_line_not_found');

export async function addIncomeLine(
  ledgerId: string,
  line: CreateIncomeLineRequest,
): Promise<SaveResult> {
  return change(
    await serverRequest(income(ledgerId), IncomeLineSchema, { method: 'POST', body: line }),
  ).result;
}

export async function updateIncomeLine(
  ledgerId: string,
  id: string,
  changes: UpdateIncomeLineRequest,
): Promise<SaveResult> {
  return change(
    await serverRequest(`${income(ledgerId)}/${encodeURIComponent(id)}`, IncomeLineSchema, {
      method: 'PATCH',
      body: changes,
    }),
  ).result;
}

export async function deleteIncomeLine(ledgerId: string, id: string): Promise<SaveResult> {
  const res = await serverRequest(`${income(ledgerId)}/${encodeURIComponent(id)}`, null, {
    method: 'DELETE',
  });
  const { result, gone } = change(res);
  return gone ? { ok: true } : result;
}

export async function setSavingGoal(
  ledgerId: string,
  month: string,
  savingGoalMinor: number,
): Promise<SaveResult> {
  return change(
    await serverRequest(
      `/ledgers/${encodeURIComponent(ledgerId)}/months/${encodeURIComponent(month)}`,
      z.unknown(),
      { method: 'PATCH', body: { savingGoalMinor } },
    ),
  ).result;
}
