'use server';

import {
  CreatedTransferSchema,
  ExpenseSchema,
  type CreateExpenseRequest,
  type CreateTransferRequest,
} from '@barakah/shared';
import { revalidatePath } from 'next/cache';
import type { ApiResult } from './api-client';
import { ledgerChange, type SaveResult } from './ledger-change';
import { serverRequest } from './server-api';

export type EntryResult = SaveResult & { code?: string };
function result(response: ApiResult<unknown>): EntryResult {
  const { result } = ledgerChange(response, 'plan_item_not_found');
  if (response.ok) return result;
  if (response.code === 'id_taken') revalidatePath('/(app)/ledger/[kind]', 'layout');
  return { ...result, ...(response.code && { code: response.code }) };
}

export async function addExpense(
  ledgerId: string,
  body: CreateExpenseRequest,
): Promise<EntryResult> {
  const response = await serverRequest(
    `/ledgers/${encodeURIComponent(ledgerId)}/expenses`,
    ExpenseSchema,
    { method: 'POST', body },
  );
  return result(response);
}

export async function addTransfer(body: CreateTransferRequest): Promise<EntryResult> {
  const response = await serverRequest('/transfers', CreatedTransferSchema, {
    method: 'POST',
    body,
  });
  return result(response);
}
