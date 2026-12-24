import { type PlanItem, PlanItemSchema } from '@barakah/shared';
import { serverGet } from './server-api';

/** What is planned in a month of a ledger, by name. */
export const getPlanItems = (ledgerId: string, month: string): Promise<PlanItem[]> =>
  serverGet(
    `/ledgers/${encodeURIComponent(ledgerId)}/plan-items?month=${month}`,
    PlanItemSchema.array(),
  );
