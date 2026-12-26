/**
 * One row of dev-taki's Supabase database to one row of this app, as Prisma's `create` data.
 * Amounts arrive as paisa in text (the SELECT makes them) and dates as `YYYY-MM-DD`.
 */
import { PushEndpointSchema, toE164Bangladesh } from '@barakah/shared';

/**
 * This app's tables in the order they are written; each group is one transaction. The sectors go
 * together with their ledgers: the seed of a deploy gives five new ones to any ledger without.
 */
export const GROUPS = {
  people: ['user', 'oauth_account'],
  households: ['household', 'household_member', 'household_invite', 'ledger', 'savings_sector'],
  budgets: [
    'month',
    'income_line',
    'verdict',
    'plan_item',
    'expense',
    'transfer',
    'sector_entry',
    'month_close',
  ],
  reminders: ['push_subscription', 'reminder_log'],
};
export const ORDER = Object.values(GROUPS).flat();

const day = (date) => new Date(`${date}T00:00:00.000Z`);
const paisa = (text) => (text === null ? null : BigInt(text));
const upper = (value) => value.toUpperCase();

/**
 * Whoever holds an address or a number can sign in with it, so one that was never confirmed is not
 * taken over: its real owner would get into this account. Supabase may hold '' for none.
 */
export function mapUser(authRow, profileRow) {
  const email = (authRow.email_confirmed && authRow.email?.trim().toLowerCase()) || null;
  const phone = (authRow.phone_confirmed && authRow.phone) || null;
  return {
    id: authRow.id,
    email,
    // Supabase leaves out the plus sign.
    phone: phone && (toE164Bangladesh(phone) ?? `+${phone}`),
    displayName: profileRow.display_name,
    locale: profileRow.locale,
    timezone: profileRow.timezone,
    remindersEnabled: profileRow.reminders_enabled,
    reminderTime: profileRow.reminder_time,
    reminderEmail: profileRow.reminder_email,
    reminderPush: profileRow.reminder_push,
    createdAt: authRow.created_at ?? undefined,
  };
}

export const mapOAuthAccount = (r) => ({
  provider: 'google',
  subject: r.provider_id,
  userId: r.user_id,
});

export const mapHousehold = (r) => ({ id: r.id, name: r.name, ownerId: r.owner_id });

export const mapHouseholdMember = (r) => ({
  householdId: r.household_id,
  userId: r.user_id,
  role: upper(r.role),
  joinedAt: r.joined_at,
});

export const mapHouseholdInvite = (r) => ({
  id: r.id,
  householdId: r.household_id,
  role: upper(r.role),
  token: r.token,
  expiresAt: r.expires_at,
});

export const mapLedger = (r) => ({
  id: r.id,
  kind: upper(r.kind),
  householdId: r.household_id,
  ownerId: r.owner_id,
});

export const mapSavingsSector = (r) => ({
  id: r.id,
  ledgerId: r.ledger_id,
  name: r.name,
  kind: upper(r.kind),
  targetMinor: paisa(r.target_minor),
  splitPercent: r.split_percent,
  splitAmountMinor: paisa(r.split_amount_minor),
  sort: r.sort,
});

export const mapMonth = (r) => ({
  ledgerId: r.ledger_id,
  month: day(r.month),
  savingGoalMinor: paisa(r.saving_goal_minor),
});

export const mapIncomeLine = (r) => ({
  id: r.id,
  ledgerId: r.ledger_id,
  month: day(r.month),
  label: r.label,
  amountMinor: paisa(r.amount_minor),
  kind: upper(r.kind),
});

export const mapVerdict = (r) => ({
  ledgerId: r.ledger_id,
  itemKey: r.item_key,
  tier: upper(r.tier),
  answers: r.answers,
  overrideReason: r.override_reason,
  updatedAt: r.updated_at,
});

export const mapPlanItem = (r) => ({
  id: r.id,
  ledgerId: r.ledger_id,
  month: day(r.month),
  name: r.name,
  itemKey: r.item_key,
  quantity: r.quantity,
  unitPriceMinor: paisa(r.unit_price_minor),
  tier: upper(r.tier),
  excess: r.excess,
  createdById: r.created_by,
  createdAt: r.created_at,
});

export const mapExpense = (r) => ({
  id: r.id,
  ledgerId: r.ledger_id,
  spentOn: day(r.spent_on),
  name: r.name,
  itemKey: r.item_key,
  amountMinor: paisa(r.amount_minor),
  paymentMethod: upper(r.payment_method),
  planItemId: r.plan_item_id,
  originalPlanItemId: r.plan_item_id,
  tier: upper(r.tier),
  createdById: r.created_by,
  createdAt: r.created_at,
});

export const mapTransfer = (r) => ({
  id: r.id,
  fromLedgerId: r.from_ledger_id,
  toLedgerId: r.to_ledger_id,
  amountMinor: paisa(r.amount_minor),
  transferredOn: day(r.transferred_on),
  createdById: r.created_by,
});

export const mapSectorEntry = (r) => ({
  id: r.id,
  sectorId: r.sector_id,
  month: day(r.month),
  amountMinor: paisa(r.amount_minor),
  note: r.note,
  createdById: r.created_by,
  createdAt: r.created_at,
});

export const mapMonthClose = (r) => ({
  ledgerId: r.ledger_id,
  month: day(r.month),
  closedAt: r.closed_at,
  closedById: r.closed_by,
});

/** The app looks a browser up by the address in the form the schema gives it. */
export const mapPushSubscription = (r) => ({
  id: r.id,
  userId: r.user_id,
  endpoint: PushEndpointSchema.parse(r.endpoint),
  p256dh: r.p256dh,
  auth: r.auth,
});

export const mapReminderLog = (r) => ({ userId: r.user_id, localDate: day(r.local_date) });
