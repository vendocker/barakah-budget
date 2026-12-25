import { z } from 'zod';
import { QUANTITY_DECIMALS } from './domain/amount.js';
import { type Answers, classify, type Tier } from './domain/classify.js';
import { isItemName, normalizeItemKey } from './domain/itemKey.js';
import { AmountMinorSchema, MonthKeySchema, OpenMonthSchema } from './months.js';
import { TextSchema } from './text.js';

export const ITEM_NAME_MAX = 60;
export const OVERRIDE_REASON_MAX = 500;

export const TierSchema = z.enum(['necessity', 'need', 'want']) satisfies z.ZodType<Tier>;

export const AnswersSchema = z.object({
  halal: z.boolean(),
  risk: z.boolean().optional(),
  hardship: z.boolean().optional(),
  excess: z.boolean().optional(),
}) satisfies z.ZodType<Answers>;

/** An item's name as the verdicts know it, whatever the spelling it was typed in. */
export const ItemKeySchema = TextSchema.transform(normalizeItemKey).pipe(
  z.string().min(1).max(200),
);

export const VerdictSchema = z.object({
  itemKey: z.string(),
  tier: TierSchema,
  answers: AnswersSchema,
  /** Why they chose another tier than the answers give. */
  overrideReason: z.string().nullable(),
});
export type Verdict = z.infer<typeof VerdictSchema>;

/**
 * Something that is not halal gets no verdict. The answers must be complete, and another tier than
 * they give needs a reason.
 */
export const SaveVerdictRequestSchema = z
  .object({
    tier: TierSchema,
    answers: AnswersSchema.extend({ halal: z.literal(true) }),
    overrideReason: TextSchema.trim().min(1).max(OVERRIDE_REASON_MAX).optional(),
  })
  .refine(({ tier, answers, overrideReason }) => {
    const result = classify(answers);
    return result.status === 'classified' && (result.tier === tier || overrideReason !== undefined);
  });
export type SaveVerdictRequest = z.infer<typeof SaveVerdictRequestSchema>;

export const PlanItemSchema = z.object({
  id: z.uuid(),
  month: MonthKeySchema,
  name: z.string(),
  itemKey: z.string(),
  /** A decimal number, as text so that nothing is lost. */
  quantity: z.string(),
  unitPriceMinor: z.number().int(),
  tier: TierSchema,
  excess: z.boolean(),
  /** Null once their account is gone. */
  createdBy: z.uuid().nullable(),
  createdAt: z.iso.datetime(),
});
export type PlanItem = z.infer<typeof PlanItemSchema>;

const amounts = {
  quantity: z
    .string()
    .max(20)
    .regex(new RegExp(`^\\d+(\\.\\d{1,${QUANTITY_DECIMALS}})?$`))
    .refine((q) => Number(q) > 0),
  unitPriceMinor: AmountMinorSchema,
};
export const CreatePlanItemRequestSchema = z.object({
  month: OpenMonthSchema,
  name: TextSchema.trim().max(ITEM_NAME_MAX).refine(isItemName),
  ...amounts,
  tier: TierSchema,
  excess: z.boolean(),
});
export type CreatePlanItemRequest = z.infer<typeof CreatePlanItemRequestSchema>;

export const UpdatePlanItemRequestSchema = z.object(amounts).partial();
export type UpdatePlanItemRequest = z.infer<typeof UpdatePlanItemRequestSchema>;
