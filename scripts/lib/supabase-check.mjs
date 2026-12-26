/** The check before the copy: every row this app would refuse, all of them at once. */
import {
  CreateExpenseRequestSchema,
  CreateHouseholdRequestSchema,
  CreateIncomeLineRequestSchema,
  CreatePlanItemRequestSchema,
  CreateTransferRequestSchema,
  EmailSchema,
  ItemKeySchema,
  normalizeItemKey,
  OpenMonthSchema,
  PushSubscriptionRequestSchema,
  ReminderSettingsSchema,
  SaveVerdictRequestSchema,
  SectorSplitsRequestSchema,
  toE164Bangladesh,
  UpdateMonthRequestSchema,
  UpdateProfileRequestSchema,
  UpdateSectorRequestSchema,
  WithdrawRequestSchema,
} from '@barakah/shared';
import { mapUser } from './supabase-mapping.mjs';

const number = (text) => (text === null ? null : Number(text));
const firstDay = (date) => `${date.slice(0, 7)}-01`;

/**
 * What a row would look like if it were sent to this app: `[schema, value, field]`. The field is
 * for a schema of one value; the others name their own.
 */
const REQUESTS = {
  household: (r) => [[CreateHouseholdRequestSchema, { name: r.name }]],
  month: (r) => [
    [OpenMonthSchema, r.month, 'month'],
    [UpdateMonthRequestSchema, { savingGoalMinor: number(r.saving_goal_minor) }],
  ],
  income_line: (r) => [
    [
      CreateIncomeLineRequestSchema,
      { month: r.month, label: r.label, amountMinor: number(r.amount_minor), kind: r.kind },
    ],
  ],
  verdict: (r) => [
    [ItemKeySchema, r.item_key, 'itemKey'],
    [
      SaveVerdictRequestSchema,
      { tier: r.tier, answers: r.answers, overrideReason: r.override_reason ?? undefined },
    ],
  ],
  plan_item: (r) => [
    [
      CreatePlanItemRequestSchema,
      {
        month: r.month,
        name: r.name,
        quantity: r.quantity,
        unitPriceMinor: number(r.unit_price_minor),
        tier: r.tier,
        excess: r.excess,
      },
    ],
  ],
  expense: (r) => [
    [OpenMonthSchema, firstDay(r.spent_on), 'spentOn'],
    [
      CreateExpenseRequestSchema,
      {
        id: r.id,
        spentOn: r.spent_on,
        name: r.name,
        amountMinor: number(r.amount_minor),
        paymentMethod: r.payment_method,
        planItemId: r.plan_item_id,
        tier: r.tier,
      },
    ],
  ],
  transfer: (r) => [
    [OpenMonthSchema, firstDay(r.transferred_on), 'transferredOn'],
    [
      CreateTransferRequestSchema,
      {
        id: r.id,
        fromLedgerId: r.from_ledger_id,
        toLedgerId: r.to_ledger_id,
        amountMinor: number(r.amount_minor),
        transferredOn: r.transferred_on,
      },
    ],
  ],
  savings_sector: (r) => [
    [
      UpdateSectorRequestSchema,
      { name: r.name, targetMinor: number(r.target_minor), sort: r.sort },
    ],
    [
      SectorSplitsRequestSchema,
      [
        {
          sectorId: r.id,
          percent: number(r.split_percent),
          amountMinor: number(r.split_amount_minor),
        },
      ],
    ],
  ],
  sector_entry: (r) => [
    [
      WithdrawRequestSchema,
      {
        id: r.id,
        sectorId: r.sector_id,
        month: r.month,
        amountMinor: Math.abs(number(r.amount_minor)),
        note: r.note ?? undefined,
      },
    ],
  ],
  month_close: (r) => [[OpenMonthSchema, r.month, 'month']],
  push_subscription: (r) => [
    [
      PushSubscriptionRequestSchema,
      { endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } },
    ],
  ],
};

/** What the key of a row is made from. With another key this app would not find its verdict. */
const KEYED = {
  verdict: (r) => r.item_key,
  plan_item: (r) => r.name,
  expense: (r) => r.name,
};
const keyProblems = (table, row) =>
  KEYED[table] && normalizeItemKey(KEYED[table](row)) !== row.item_key
    ? ['itemKey: Not the name in the form it is looked up by']
    : [];

/** A verdict has no id, and its key is what people wrote: its time has to do. */
const nameOf = (table, row) => {
  if (row.id) return row.id;
  return table === 'verdict'
    ? `${row.ledger_id} of ${row.updated_at.toISOString()}`
    : `${row.ledger_id} ${row.month}`;
};

/** Zod's messages say what is allowed, never what was there. */
const issuesOf = ([schema, value, field]) =>
  (schema.safeParse(value).error?.issues ?? []).map(
    (issue) => `${field ?? (issue.path.join('.') || 'the whole row')}: ${issue.message}`,
  );

const isZone = (timeZone) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone });
    return true;
  } catch {
    return false;
  }
};

function userProblems({ auth, profile }, { zones, withGoogle, withLedger }) {
  if (!profile) return ['has no profile'];
  const user = mapUser(auth, profile);
  const problems = [
    [UpdateProfileRequestSchema, { locale: user.locale, displayName: user.displayName }],
    [ReminderSettingsSchema, user],
    ...(user.email === null ? [] : [[EmailSchema, user.email, 'email']]),
  ].flatMap(issuesOf);
  if (user.phone !== null && toE164Bangladesh(user.phone) !== user.phone) {
    problems.push('phone: Not a Bangladeshi mobile number');
  }
  if (!isZone(user.timezone) || !zones.has(user.timezone)) {
    problems.push('timezone: Not known here');
  }
  if (user.email === null && user.phone === null && !withGoogle.has(user.id)) {
    problems.push('has no email, phone or Google account to sign in with');
  }
  if (!withLedger.has(user.id)) problems.push('has no personal ledger');
  return problems;
}

/** People who would share an email or a phone, which are unique here. */
function shared(users, field) {
  const holders = Map.groupBy(
    users.filter((u) => u[field] !== null),
    (u) => u[field],
  );
  return [...holders.values()]
    .filter((people) => people.length > 1)
    .map((people) => `user ${people.map((u) => u.id).join(' and ')}: have the same ${field}`);
}

/**
 * @param source what `readSource` returned
 * @param zones the time zones this app's database knows
 * @returns one line per problem, with ids and never with what people wrote
 */
export function findProblems({ rows, leftOut }, zones) {
  const known = {
    zones,
    withGoogle: new Set(rows.oauth_account.map((a) => a.user_id)),
    withLedger: new Set(rows.ledger.map((l) => l.owner_id ?? l.household_id)),
  };
  const users = rows.user.filter((u) => u.profile).map((u) => mapUser(u.auth, u.profile));
  return [
    ...leftOut
      .filter((a) => a.has_entries)
      .map((a) => `user ${a.id}: was never confirmed, but has entries or a household`),
    ...shared(users, 'email'),
    ...shared(users, 'phone'),
    ...rows.user.flatMap((u) => userProblems(u, known).map((p) => `user ${u.id}: ${p}`)),
    ...rows.household
      .filter((h) => !known.withLedger.has(h.id))
      .map((h) => `household ${h.id}: has no ledger`),
    ...Object.entries(REQUESTS).flatMap(([table, requests]) =>
      rows[table].flatMap((row) =>
        [...requests(row).flatMap(issuesOf), ...keyProblems(table, row)].map(
          (p) => `${table} ${nameOf(table, row)}: ${p}`,
        ),
      ),
    ),
  ];
}

function decoded(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text; // a % that stands for itself
  }
}

/** Takes connection strings and their passwords out of a text that is going to be printed. */
export function redact(text, urls) {
  const secrets = urls.flatMap((url) => {
    if (!url || !URL.canParse(url)) return [];
    const { password } = new URL(url);
    if (!password) return [];
    return [url, password, decoded(password)];
  });
  return secrets.reduce((clean, secret) => clean.replaceAll(secret, '***'), text);
}
