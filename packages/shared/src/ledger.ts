import { z } from 'zod';

export const LedgerKindSchema = z.enum(['personal', 'household']);
export type LedgerKind = z.infer<typeof LedgerKindSchema>;

/** Partners read and write the household's ledger; viewers only read it. */
export const HouseholdRoleSchema = z.enum(['partner', 'viewer']);
export type HouseholdRole = z.infer<typeof HouseholdRoleSchema>;

/** A ledger as its reader sees it. `household` is null for the personal ledger. */
export const LedgerSummarySchema = z.object({
  id: z.uuid(),
  kind: LedgerKindSchema,
  household: z
    .object({
      id: z.uuid(),
      name: z.string(),
      ownerId: z.uuid(),
      /** The caller's own role. */
      role: HouseholdRoleSchema,
    })
    .nullable(),
  canWrite: z.boolean(),
});
export type LedgerSummary = z.infer<typeof LedgerSummarySchema>;
