import { z } from 'zod';

// ---- Building blocks -------------------------------------------------------

/** Money in integer minor units (e.g. paisa). z.int() only accepts safe integers: no floats, no overflow. */
export const MinorAmountSchema = z.int({ error: 'Enter a whole number of minor units' });
/** Transaction amounts are positive; the kind says which way the money moved. */
export const PositiveMinorAmountSchema = z
  .int({ error: 'Enter a whole number of minor units' })
  .positive({ error: 'Enter an amount greater than 0' });

export const LedgerRoleSchema = z.enum(['OWNER', 'MEMBER']);
export const AccountTypeSchema = z.enum(['CASH', 'BANK', 'MOBILE_WALLET', 'CARD']);
export const CategoryKindSchema = z.enum(['INCOME', 'EXPENSE']);
export type AccountType = z.infer<typeof AccountTypeSchema>;
export type CategoryKind = z.infer<typeof CategoryKindSchema>;

/** Calendar date, YYYY-MM-DD (no time zone). */
export const DateOnlySchema = z.iso.date({ error: 'Enter a valid date' });
const NameSchema = z
  .string()
  .trim()
  .min(1, { error: 'Enter a name' })
  .max(60, { error: 'Use at most 60 characters' });
const NoteSchema = z
  .string()
  .trim()
  .max(500, { error: 'Use at most 500 characters' })
  .transform((s) => (s === '' ? null : s));

function atLeastOneField<T extends z.ZodObject>(schema: T) {
  return schema.refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });
}

// ---- Ledgers ---------------------------------------------------------------

export const LedgerSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  currencyCode: z.string().length(3),
  role: LedgerRoleSchema,
});
export type Ledger = z.infer<typeof LedgerSchema>;

// ---- Accounts --------------------------------------------------------------

export const AccountSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  type: AccountTypeSchema,
  openingBalanceMinor: MinorAmountSchema,
  /** Opening balance + income - expenses. */
  balanceMinor: MinorAmountSchema,
  archived: z.boolean(),
});
export type Account = z.infer<typeof AccountSchema>;

export const CreateAccountRequestSchema = z.object({
  name: NameSchema,
  type: AccountTypeSchema,
  openingBalanceMinor: MinorAmountSchema.default(0),
});
export type CreateAccountRequest = z.infer<typeof CreateAccountRequestSchema>;

export const UpdateAccountRequestSchema = atLeastOneField(
  z.object({
    name: NameSchema.optional(),
    type: AccountTypeSchema.optional(),
    openingBalanceMinor: MinorAmountSchema.optional(),
    archived: z.boolean().optional(),
  }),
);
export type UpdateAccountRequest = z.infer<typeof UpdateAccountRequestSchema>;

// ---- Categories ------------------------------------------------------------

export const CategorySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  kind: CategoryKindSchema,
  archived: z.boolean(),
});
export type Category = z.infer<typeof CategorySchema>;

export const CreateCategoryRequestSchema = z.object({
  name: NameSchema,
  kind: CategoryKindSchema,
});
export type CreateCategoryRequest = z.infer<typeof CreateCategoryRequestSchema>;

/** Kind can't change: existing transactions depend on it. */
export const UpdateCategoryRequestSchema = atLeastOneField(
  z.object({ name: NameSchema.optional(), archived: z.boolean().optional() }),
);
export type UpdateCategoryRequest = z.infer<typeof UpdateCategoryRequestSchema>;

// ---- Transactions ----------------------------------------------------------

export const TransactionSchema = z.object({
  id: z.uuid(),
  accountId: z.uuid(),
  categoryId: z.uuid().nullable(),
  kind: CategoryKindSchema,
  amountMinor: PositiveMinorAmountSchema,
  occurredOn: DateOnlySchema,
  note: z.string().nullable(),
  createdAt: z.iso.datetime(),
});
export type Transaction = z.infer<typeof TransactionSchema>;

export const CreateTransactionRequestSchema = z.object({
  accountId: z.uuid(),
  categoryId: z.uuid().nullable().default(null),
  kind: CategoryKindSchema,
  amountMinor: PositiveMinorAmountSchema,
  occurredOn: DateOnlySchema,
  note: NoteSchema.nullable().default(null),
});
export type CreateTransactionRequest = z.infer<typeof CreateTransactionRequestSchema>;

export const UpdateTransactionRequestSchema = atLeastOneField(
  z.object({
    accountId: z.uuid().optional(),
    categoryId: z.uuid().nullable().optional(),
    kind: CategoryKindSchema.optional(),
    amountMinor: PositiveMinorAmountSchema.optional(),
    occurredOn: DateOnlySchema.optional(),
    note: NoteSchema.nullable().optional(),
  }),
);
export type UpdateTransactionRequest = z.infer<typeof UpdateTransactionRequestSchema>;

export const TransactionListQuerySchema = z
  .object({
    from: DateOnlySchema.optional(),
    to: DateOnlySchema.optional(),
    accountId: z.uuid().optional(),
    categoryId: z.uuid().optional(),
    cursor: z.uuid().optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, {
    message: '`from` must not be after `to`',
    path: ['from'],
  });
export type TransactionListQuery = z.infer<typeof TransactionListQuerySchema>;

export const TransactionPageSchema = z.object({
  items: z.array(TransactionSchema),
  /** Pass as `cursor` to get the next page; null on the last page. */
  nextCursor: z.uuid().nullable(),
});
export type TransactionPage = z.infer<typeof TransactionPageSchema>;
