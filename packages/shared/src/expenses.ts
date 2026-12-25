import { shiftMonth } from './domain/month.js';
import { TextSchema } from './text.js';
import { z } from 'zod';
import { AmountMinorSchema } from './months.js';
import { TierSchema } from './plan.js';

export const PAYMENT_METHODS = ['cash', 'bkash', 'nagad', 'bank', 'card'] as const;
export const PaymentMethodSchema = z.enum(PAYMENT_METHODS);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

export const DateOnlySchema = z.iso.date();
const PositiveAmountMinorSchema = AmountMinorSchema.min(1);

export const ExpenseSchema = z.object({
  id: z.uuid(),
  spentOn: DateOnlySchema,
  name: z.string(),
  itemKey: z.string(),
  amountMinor: z.number().int(),
  paymentMethod: PaymentMethodSchema,
  planItemId: z.uuid().nullable(),
  tier: TierSchema,
  createdBy: z.uuid().nullable(),
  createdAt: z.iso.datetime(),
});
export type Expense = z.infer<typeof ExpenseSchema>;

export const CreateExpenseRequestSchema = z.object({
  id: z.uuid(),
  spentOn: DateOnlySchema,
  name: TextSchema.trim().min(1).max(60),
  amountMinor: PositiveAmountMinorSchema,
  paymentMethod: PaymentMethodSchema,
  planItemId: z.uuid().nullable(),
  tier: TierSchema,
});
export type CreateExpenseRequest = z.infer<typeof CreateExpenseRequestSchema>;

export const TransferSideSchema = z.object({
  id: z.uuid(),
  direction: z.enum(['in', 'out']),
  counterpartName: z.string().nullable(),
  amountMinor: z.number().int(),
  transferredOn: DateOnlySchema,
});
export type TransferSide = z.infer<typeof TransferSideSchema>;

export const CreateTransferRequestSchema = z.object({
  id: z.uuid(),
  fromLedgerId: z.uuid(),
  toLedgerId: z.uuid(),
  amountMinor: PositiveAmountMinorSchema,
  transferredOn: DateOnlySchema,
});
export type CreateTransferRequest = z.infer<typeof CreateTransferRequestSchema>;

export const CreatedTransferSchema = z.object({
  id: z.uuid(),
  amountMinor: z.number().int(),
  transferredOn: DateOnlySchema,
});
export type CreatedTransfer = z.infer<typeof CreatedTransferSchema>;

/** Inclusive dates reachable with the ledger month arrows. For transfers both must be reachable. */
export function entryBounds(current: string, ...earliest: (string | null)[]) {
  const min =
    earliest
      .map((first) => (first && first < current ? first : current))
      .sort()
      .at(-1) ?? current;
  const end = new Date(shiftMonth(current, 2));
  end.setUTCDate(0);
  return { min, max: end.toISOString().slice(0, 10) };
}
