import { z } from 'zod';
import { MAX_AMOUNT_MINOR } from './domain/amount.js';

export const INCOME_LABEL_MAX = 60;

/** A month: the date of its first day, YYYY-MM-01. */
export const MonthKeySchema = z
  .string()
  .regex(/^(?!0000)\d{4}-(0[1-9]|1[0-2])-01$/, 'Use the first day of a month, YYYY-MM-01');

/** Paisa, up to the largest amount we store. */
export const AmountMinorSchema = z.int().min(0).max(MAX_AMOUNT_MINOR);

export const IncomeKindSchema = z.enum(['exact', 'average']);
export type IncomeKind = z.infer<typeof IncomeKindSchema>;

export const IncomeLineSchema = z.object({
  id: z.uuid(),
  label: z.string(),
  amountMinor: z.number().int(),
  kind: IncomeKindSchema,
});
export type IncomeLine = z.infer<typeof IncomeLineSchema>;

/** The figures of a month (LedgerStatus), in paisa. */
export const LedgerStatusSchema = z.object({
  income: z.number().int(),
  plannedLeft: z.number().int(),
  spent: z.number().int(),
  availableNow: z.number().int(),
  saved: z.number().int(),
  savingGoal: z.number().int(),
});

/** One month of a ledger, as every tab shows it. */
export const MonthViewSchema = z.object({
  month: MonthKeySchema,
  savingGoalMinor: z.number().int(),
  incomeLines: IncomeLineSchema.array(),
  status: LedgerStatusSchema,
  /** From what earlier months saved; null without any. */
  suggestedSavingGoalMinor: z.number().int().nullable(),
  /** The first month that was opened in this ledger; null when none was. */
  earliestMonth: MonthKeySchema.nullable(),
});
export type MonthView = z.infer<typeof MonthViewSchema>;

export const UpdateMonthRequestSchema = z.object({ savingGoalMinor: AmountMinorSchema });
export type UpdateMonthRequest = z.infer<typeof UpdateMonthRequestSchema>;

const incomeFields = {
  label: z.string().trim().min(1).max(INCOME_LABEL_MAX),
  amountMinor: AmountMinorSchema,
  kind: IncomeKindSchema,
};
export const CreateIncomeLineRequestSchema = z.object({ month: MonthKeySchema, ...incomeFields });
export type CreateIncomeLineRequest = z.infer<typeof CreateIncomeLineRequestSchema>;

export const UpdateIncomeLineRequestSchema = z.object(incomeFields).partial();
export type UpdateIncomeLineRequest = z.infer<typeof UpdateIncomeLineRequestSchema>;
