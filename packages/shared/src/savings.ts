import { z } from 'zod';
import { MAX_AMOUNT_MINOR } from './domain/amount.js';
import type { SectorKind } from './domain/savings.js';
import { AmountMinorSchema, OpenMonthSchema } from './months.js';
import { TextSchema } from './text.js';

export const SECTOR_NAME_MAX = 60;
export const ENTRY_NOTE_MAX = 500;

export const SectorKindSchema = z.enum([
  'emergency',
  'sadaqah',
  'investment',
  'goal',
  'family',
  'custom',
  'unallocated',
]) satisfies z.ZodType<SectorKind>;

/**
 * The names the default sectors and the Sunnah template's family sector are stored under. A sector
 * that still has its own is shown in the reader's language.
 */
export const SEEDED_SECTOR_NAMES = {
  emergency: 'জরুরি তহবিল',
  sadaqah: 'সদকা',
  investment: 'হালাল বিনিয়োগ',
  goal: 'লক্ষ্য',
  family: 'পরিবার',
  unallocated: 'অবণ্টিত',
} as const satisfies Partial<Record<SectorKind, string>>;

/** Somewhere a ledger's savings go, with what is in it. Amounts are paisa. */
export const SectorSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  kind: SectorKindSchema,
  targetMinor: z.number().int().nullable(),
  /** A percent or a fixed amount, never both; neither when it is not in the monthly split. */
  splitPercent: z.number().nullable(),
  splitAmountMinor: z.number().int().nullable(),
  sort: z.number().int(),
  balanceMinor: z.number().int(),
});
export type Sector = z.infer<typeof SectorSchema>;

const SectorNameSchema = TextSchema.trim().min(1).max(SECTOR_NAME_MAX);

/** The family sector always starts under its seeded name. */
export const CreateSectorRequestSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('custom'), name: SectorNameSchema }),
  z.object({ kind: z.literal('family') }),
]);
export type CreateSectorRequest = z.infer<typeof CreateSectorRequestSchema>;

export const UpdateSectorRequestSchema = z
  .object({
    name: SectorNameSchema,
    targetMinor: AmountMinorSchema.nullable(),
    sort: z.int().min(0).max(1_000_000),
  })
  .partial();
export type UpdateSectorRequest = z.infer<typeof UpdateSectorRequestSchema>;

/** The new split of some sectors; without a percent or an amount one leaves the split. */
export const SectorSplitsRequestSchema = z
  .object({
    sectorId: z.uuid(),
    /** Kept to two decimals. */
    percent: z
      .number()
      .min(0)
      .max(100)
      .transform((p) => Math.round(p * 100) / 100)
      .nullable()
      .optional(),
    amountMinor: AmountMinorSchema.nullable().optional(),
  })
  .refine(({ percent, amountMinor }) => percent == null || amountMinor == null)
  .array()
  .max(500);
export type SectorSplitsRequest = z.infer<typeof SectorSplitsRequestSchema>;

/** The form makes the ids of its entries, so that sending it again writes nothing twice. */
const entry = {
  month: OpenMonthSchema,
  amountMinor: AmountMinorSchema.min(1),
  note: TextSchema.trim().max(ENTRY_NOTE_MAX).optional(),
};
export const WithdrawRequestSchema = z.object({ id: z.uuid(), sectorId: z.uuid(), ...entry });
export type WithdrawRequest = z.infer<typeof WithdrawRequestSchema>;

const sameId = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export const MoveRequestSchema = z
  .object({
    /** Of the entry that takes the money out, and of the one that puts it in. */
    outId: z.uuid(),
    inId: z.uuid(),
    fromId: z.uuid(),
    toId: z.uuid(),
    ...entry,
  })
  .refine(({ fromId, toId, outId, inId }) => !sameId(fromId, toId) && !sameId(outId, inId));
export type MoveRequest = z.infer<typeof MoveRequestSchema>;

/**
 * What was saved in a month that has ended, put into sectors. An amount that is not above zero gets
 * its own answer from the API (`allocation_not_positive`).
 */
export const CloseMonthRequestSchema = z.object({
  entries: z
    .object({
      sectorId: z.uuid(),
      amountMinor: z.int().max(MAX_AMOUNT_MINOR),
      note: entry.note,
    })
    .array()
    .max(500),
});
export type CloseMonthRequest = z.infer<typeof CloseMonthRequestSchema>;
export type CloseEntry = CloseMonthRequest['entries'][number];

/** What a ledger spends in a month, for the emergency fund range; null when nothing is known. */
export const AverageSpentSchema = z.object({ averageMinor: z.number().int().nullable() });
export type AverageSpent = z.infer<typeof AverageSpentSchema>;
