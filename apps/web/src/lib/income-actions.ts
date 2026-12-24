'use server';

import {
  type CreateIncomeLineRequest,
  IncomeLineSchema,
  type UpdateIncomeLineRequest,
} from '@barakah/shared';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { ApiResult } from './api-client';
import { serverRequest } from './server-api';

export type IncomeResult = { ok: boolean };

const income = (ledgerId: string) => `/ledgers/${encodeURIComponent(ledgerId)}/income-lines`;

/** Someone else in the household deleted the line. */
const isGone = (res: ApiResult<unknown>) => !res.ok && res.code === 'income_line_not_found';

/** Shows the ledger afresh when it is no longer what is on screen: every tab has the status. */
function done(res: ApiResult<unknown>): IncomeResult {
  if (res.ok || isGone(res)) revalidatePath('/(app)/ledger/[kind]', 'layout');
  return { ok: res.ok };
}

export async function addIncomeLine(
  ledgerId: string,
  line: CreateIncomeLineRequest,
): Promise<IncomeResult> {
  return done(
    await serverRequest(income(ledgerId), IncomeLineSchema, { method: 'POST', body: line }),
  );
}

export async function updateIncomeLine(
  ledgerId: string,
  id: string,
  changes: UpdateIncomeLineRequest,
): Promise<IncomeResult> {
  return done(
    await serverRequest(`${income(ledgerId)}/${encodeURIComponent(id)}`, IncomeLineSchema, {
      method: 'PATCH',
      body: changes,
    }),
  );
}

export async function deleteIncomeLine(ledgerId: string, id: string): Promise<IncomeResult> {
  const res = await serverRequest(`${income(ledgerId)}/${encodeURIComponent(id)}`, null, {
    method: 'DELETE',
  });
  return { ok: done(res).ok || isGone(res) };
}

export async function setSavingGoal(
  ledgerId: string,
  month: string,
  savingGoalMinor: number,
): Promise<IncomeResult> {
  return done(
    await serverRequest(
      `/ledgers/${encodeURIComponent(ledgerId)}/months/${encodeURIComponent(month)}`,
      z.unknown(),
      { method: 'PATCH', body: { savingGoalMinor } },
    ),
  );
}
