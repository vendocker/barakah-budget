import {
  AuthorNameSchema,
  ExpenseSchema,
  PlanItemSchema,
  TransferSideSchema,
  type AuthorName,
  type Expense,
  type LedgerSummary,
  type PlanItem,
  type TransferSide,
} from '@barakah/shared';
import { getMe, getLedgers } from './ledger-data';
import { serverGet } from './server-api';

export interface ExpensesPageData {
  expenses: Expense[];
  transfers: TransferSide[];
  planItems: PlanItem[];
  authors: AuthorName[];
  me: Awaited<ReturnType<typeof getMe>>;
  ledgers: LedgerSummary[];
}

export async function getExpensesPageData(
  ledgerId: string,
  month: string,
): Promise<ExpensesPageData> {
  const [expenses, transfers, planItems, ledgers, me] = await Promise.all([
    serverGet(
      `/ledgers/${encodeURIComponent(ledgerId)}/expenses?month=${month}`,
      ExpenseSchema.array(),
    ),
    serverGet(
      `/ledgers/${encodeURIComponent(ledgerId)}/transfers?month=${month}`,
      TransferSideSchema.array(),
    ),
    serverGet(
      `/ledgers/${encodeURIComponent(ledgerId)}/plan-items?month=${month}`,
      PlanItemSchema.array(),
    ),
    getLedgers(),
    getMe(),
  ]);
  const current = ledgers.find((ledger) => ledger.id === ledgerId);
  const authors = current?.household
    ? await serverGet(`/households/${current.household.id}/author-names`, AuthorNameSchema.array())
    : [];
  return { expenses, transfers, planItems, authors, me, ledgers };
}
