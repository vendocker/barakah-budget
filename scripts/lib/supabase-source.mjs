/** Reads everything out of dev-taki's Supabase database, in one moment and without changing it. */
import { SOURCE_FIGURES } from './supabase-verify.mjs';

const minor = (column, name = `${column}_minor`) => `round(${column} * 100)::text AS ${name}`;

/**
 * By this app's table names. None has a WHERE, so that what is left out is decided, and can be
 * counted, in one place: `readSource`.
 */
const SELECTS = {
  auth: `
    SELECT u.id, u.email, u.phone, u.created_at,
      u.email_confirmed_at IS NOT NULL AS email_confirmed,
      u.phone_confirmed_at IS NOT NULL AS phone_confirmed,
      EXISTS (SELECT 1 FROM public.household_members WHERE user_id = u.id)
        OR EXISTS (SELECT 1 FROM public.households WHERE owner_id = u.id)
        OR EXISTS (SELECT 1 FROM public.plan_items WHERE created_by = u.id)
        OR EXISTS (SELECT 1 FROM public.expenses WHERE created_by = u.id)
        OR EXISTS (SELECT 1 FROM public.transfers WHERE created_by = u.id)
        OR EXISTS (SELECT 1 FROM public.sector_entries WHERE created_by = u.id)
        OR EXISTS (SELECT 1 FROM public.month_closes WHERE closed_by = u.id)
        OR EXISTS (
          SELECT 1 FROM public.ledgers l WHERE l.owner_id = u.id AND (
            EXISTS (SELECT 1 FROM public.months WHERE ledger_id = l.id)
            OR EXISTS (SELECT 1 FROM public.income_lines WHERE ledger_id = l.id)
            OR EXISTS (SELECT 1 FROM public.verdicts WHERE ledger_id = l.id)
            OR EXISTS (SELECT 1 FROM public.plan_items WHERE ledger_id = l.id)
            OR EXISTS (SELECT 1 FROM public.expenses WHERE ledger_id = l.id)
            OR EXISTS (SELECT 1 FROM public.transfers WHERE l.id IN (from_ledger_id, to_ledger_id))
            OR EXISTS (SELECT 1 FROM public.month_closes WHERE ledger_id = l.id)
            OR EXISTS (
              SELECT 1 FROM public.savings_sectors s JOIN public.sector_entries e ON e.sector_id = s.id
              WHERE s.ledger_id = l.id)
          )
        ) AS has_entries
    FROM auth.users u ORDER BY u.id`,
  profile: `
    SELECT id, display_name, locale, timezone, to_char(reminder_time, 'HH24:MI') AS reminder_time,
      reminders_enabled, reminder_email, reminder_push FROM public.profiles`,
  identity: `SELECT provider, provider_id, user_id FROM auth.identities`,
  household: `SELECT id, name, owner_id FROM public.households`,
  household_member: `SELECT household_id, user_id, role, joined_at FROM public.household_members`,
  household_invite: `
    SELECT id, household_id, role, token, expires_at,
      accepted_by IS NULL AND expires_at > now() AS open FROM public.household_invites`,
  ledger: `SELECT id, kind, household_id, owner_id FROM public.ledgers`,
  savings_sector: `
    SELECT id, ledger_id, name, kind, ${minor('target_amount', 'target_minor')},
      split_percent::text, ${minor('split_amount')}, sort FROM public.savings_sectors`,
  month: `SELECT ledger_id, month::text, ${minor('saving_goal')} FROM public.months`,
  income_line: `
    SELECT id, ledger_id, month::text, label, ${minor('amount')}, kind FROM public.income_lines`,
  verdict: `
    SELECT ledger_id, item_key, tier, answers, override_reason, updated_at FROM public.verdicts`,
  plan_item: `
    SELECT id, ledger_id, month::text, name, item_key, trim_scale(quantity)::text AS quantity,
      ${minor('unit_price')}, tier, excess, created_by, created_at FROM public.plan_items`,
  expense: `
    SELECT id, ledger_id, spent_on::text, name, item_key, ${minor('amount')}, payment_method,
      plan_item_id, tier, created_by, created_at FROM public.expenses`,
  transfer: `
    SELECT id, from_ledger_id, to_ledger_id, ${minor('amount')}, transferred_on::text, created_by
    FROM public.transfers`,
  sector_entry: `
    SELECT id, sector_id, month::text, ${minor('amount')}, note, created_by, created_at
    FROM public.sector_entries`,
  month_close: `SELECT ledger_id, month::text, closed_at, closed_by FROM public.month_closes`,
  push_subscription: `SELECT id, user_id, endpoint, p256dh, auth FROM public.push_subscriptions`,
  reminder_log: `
    SELECT user_id, local_date::text, local_date >= current_date - 2 AS recent
    FROM public.reminder_log`,
};

/**
 * @returns `rows` per table of what is to be copied (`user` rows are `{ auth, profile }`), the
 *   `figures` of these ledgers, and the accounts nobody ever opened (`leftOut`).
 */
export async function readSource(client) {
  // One snapshot, so that the figures belong together even if somebody is still writing. With
  // row_security off, a role that may not see every row gets an error instead of fewer rows.
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  await client.query('SET LOCAL row_security = off');
  const all = {};
  for (const [name, sql] of Object.entries(SELECTS)) all[name] = (await client.query(sql)).rows;
  const { rows: allFigures } = await client.query(SOURCE_FIGURES);
  await client.query('COMMIT');

  const { auth, profile, identity, ...rows } = all;
  const google = identity.filter((i) => i.provider === 'google');
  // Google vouches for the person, also when it gave no address to confirm.
  const withGoogle = new Set(google.map((i) => i.user_id));
  const isOpened = (a) => a.email_confirmed || a.phone_confirmed || withGoogle.has(a.id);
  const leftOut = auth.filter((a) => !isOpened(a));
  const people = new Set(auth.filter(isOpened).map((a) => a.id));

  const profiles = new Map(profile.map((p) => [p.id, p]));
  const ledgers = rows.ledger.filter((l) => l.owner_id === null || people.has(l.owner_id));
  const kept = new Set(ledgers.map((l) => l.id));
  /** An account that was deleted leaves its id behind in dev-taki; here an author exists or is null. */
  const authored = (list, column = 'created_by') =>
    list.map((r) => (people.has(r[column]) ? r : { ...r, [column]: null }));

  return {
    rows: {
      ...rows,
      user: auth
        .filter(isOpened)
        .map((a) => ({ id: a.id, auth: a, profile: profiles.get(a.id) ?? null })),
      oauth_account: google,
      household_invite: rows.household_invite.filter((i) => i.open),
      ledger: ledgers,
      savings_sector: rows.savings_sector.filter((s) => kept.has(s.ledger_id)),
      plan_item: authored(rows.plan_item),
      expense: authored(rows.expense),
      transfer: authored(rows.transfer),
      sector_entry: authored(rows.sector_entry),
      month_close: authored(rows.month_close, 'closed_by'),
      push_subscription: rows.push_subscription.filter((s) => people.has(s.user_id)),
      reminder_log: rows.reminder_log.filter((l) => l.recent && people.has(l.user_id)),
    },
    figures: allFigures.filter((f) => kept.has(f.ledgerId)),
    leftOut,
  };
}
