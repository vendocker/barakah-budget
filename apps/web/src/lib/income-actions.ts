'use server';

import {
  type CreateIncomeLineRequest,
  IncomeLineSchema,
  type UpdateIncomeLineRequest,
} from '@barakah/shared';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { serverRequest } from './server-api';

export type IncomeResult = { ok: boolean };

const income = (ledgerId: string) => `/ledgers/${encodeURIComponent(ledgerId)}/income-lines`;

/** After a change the status above every tab is another one. */
function done({ ok }: { ok: boolean }): IncomeResult {
  if (ok) revalidatePath('/(app)/ledger/[kind]', 'layout');
  return { ok };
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
  return done(
    await serverRequest(`${income(ledgerId)}/${encodeURIComponent(id)}`, null, {
      method: 'DELETE',
    }),
  );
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
