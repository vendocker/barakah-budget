import { expect, test } from 'vitest';
import {
  mapExpense,
  mapHousehold,
  mapHouseholdInvite,
  mapHouseholdMember,
  mapIncomeLine,
  mapLedger,
  mapMonth,
  mapMonthClose,
  mapOAuthAccount,
  mapPlanItem,
  mapPushSubscription,
  mapReminderLog,
  mapSavingsSector,
  mapSectorEntry,
  mapTransfer,
  mapUser,
  mapVerdict,
  ORDER,
} from './supabase-mapping.mjs';

const at = new Date('2026-01-02T04:00:00.000Z');
const january = new Date('2026-01-01T00:00:00.000Z');

const auth = {
  id: 'u1',
  email: 'Amina@Example.com',
  phone: '8801712345678',
  email_confirmed: true,
  phone_confirmed: true,
  created_at: at,
};
const profile = {
  id: 'u1',
  display_name: ' আমিনা ',
  locale: 'en',
  timezone: 'Asia/Riyadh',
  reminder_time: '07:35',
  reminders_enabled: false,
  reminder_email: false,
  reminder_push: true,
};

test('a user keeps the name, and gets a lowercase email and an E.164 phone', () => {
  expect(mapUser(auth, profile)).toEqual({
    id: 'u1',
    email: 'amina@example.com',
    phone: '+8801712345678',
    displayName: ' আমিনা ',
    locale: 'en',
    timezone: 'Asia/Riyadh',
    remindersEnabled: false,
    reminderTime: '07:35',
    reminderEmail: false,
    reminderPush: true,
    createdAt: at,
  });
});

test.each(['', null])('an email or phone that is %j is stored as null', (nothing) => {
  expect(mapUser({ ...auth, email: nothing, phone: nothing }, profile)).toMatchObject({
    email: null,
    phone: null,
  });
});

test('an address or number that was never confirmed is not taken over: it may be someone else’s', () => {
  expect(mapUser({ ...auth, email_confirmed: false }, profile)).toMatchObject({
    email: null,
    phone: '+8801712345678',
  });
  expect(mapUser({ ...auth, phone_confirmed: false }, profile)).toMatchObject({
    email: 'amina@example.com',
    phone: null,
  });
});

test('a phone from another country is left as it is, for the check before the copy to report', () => {
  expect(mapUser({ ...auth, phone: '14155550100' }, profile).phone).toBe('+14155550100');
});

test('a Google account', () => {
  expect(mapOAuthAccount({ provider_id: 'sub', user_id: 'u1' })).toEqual({
    provider: 'google',
    subject: 'sub',
    userId: 'u1',
  });
});

test('households, members, invites and ledgers', () => {
  expect(mapHousehold({ id: 'h', name: 'Home', owner_id: 'u1' })).toEqual({
    id: 'h',
    name: 'Home',
    ownerId: 'u1',
  });
  expect(
    mapHouseholdMember({ household_id: 'h', user_id: 'u1', role: 'partner', joined_at: at }),
  ).toEqual({ householdId: 'h', userId: 'u1', role: 'PARTNER', joinedAt: at });
  expect(
    mapHouseholdInvite({
      id: 'i',
      household_id: 'h',
      role: 'viewer',
      token: 't',
      expires_at: at,
      open: true,
    }),
  ).toEqual({ id: 'i', householdId: 'h', role: 'VIEWER', token: 't', expiresAt: at });
  expect(mapLedger({ id: 'l', kind: 'household', household_id: 'h', owner_id: null })).toEqual({
    id: 'l',
    kind: 'HOUSEHOLD',
    householdId: 'h',
    ownerId: null,
  });
});

test('months, income and verdicts', () => {
  expect(mapMonth({ ledger_id: 'l', month: '2026-01-01', saving_goal_minor: '50050' })).toEqual({
    ledgerId: 'l',
    month: january,
    savingGoalMinor: 50050n,
  });
  const line = { id: 'n', ledger_id: 'l', month: '2026-01-01', label: 'বেতন', kind: 'exact' };
  expect(mapIncomeLine({ ...line, amount_minor: '4500029' })).toEqual({
    id: 'n',
    ledgerId: 'l',
    month: january,
    label: 'বেতন',
    amountMinor: 4500029n,
    kind: 'EXACT',
  });
  const answers = { halal: true, risk: true, excess: false };
  expect(
    mapVerdict({
      ledger_id: 'l',
      item_key: 'চাল',
      tier: 'necessity',
      answers,
      override_reason: null,
      updated_at: at,
    }),
  ).toEqual({
    ledgerId: 'l',
    itemKey: 'চাল',
    tier: 'NECESSITY',
    answers,
    overrideReason: null,
    updatedAt: at,
  });
});

test('plan items keep the quantity as text, and expenses their link', () => {
  expect(
    mapPlanItem({
      id: 'p',
      ledger_id: 'l',
      month: '2026-01-01',
      name: 'চাল',
      item_key: 'চাল',
      quantity: '2.125',
      unit_price_minor: '7035',
      tier: 'need',
      excess: true,
      created_by: 'u1',
      created_at: at,
    }),
  ).toEqual({
    id: 'p',
    ledgerId: 'l',
    month: january,
    name: 'চাল',
    itemKey: 'চাল',
    quantity: '2.125',
    unitPriceMinor: 7035n,
    tier: 'NEED',
    excess: true,
    createdById: 'u1',
    createdAt: at,
  });
  expect(
    mapExpense({
      id: 'e',
      ledger_id: 'l',
      spent_on: '2026-01-31',
      name: 'চাল',
      item_key: 'চাল',
      amount_minor: '999999999999',
      payment_method: 'bkash',
      plan_item_id: 'p',
      tier: 'want',
      created_by: null,
      created_at: at,
    }),
  ).toEqual({
    id: 'e',
    ledgerId: 'l',
    spentOn: new Date('2026-01-31T00:00:00.000Z'),
    name: 'চাল',
    itemKey: 'চাল',
    amountMinor: 999999999999n,
    paymentMethod: 'BKASH',
    planItemId: 'p',
    originalPlanItemId: 'p',
    tier: 'WANT',
    createdById: null,
    createdAt: at,
  });
});

test('transfers, sectors, entries and closed months', () => {
  expect(
    mapTransfer({
      id: 't',
      from_ledger_id: 'a',
      to_ledger_id: 'b',
      amount_minor: '1',
      transferred_on: '2026-01-01',
      created_by: 'u1',
    }),
  ).toEqual({
    id: 't',
    fromLedgerId: 'a',
    toLedgerId: 'b',
    amountMinor: 1n,
    transferredOn: january,
    createdById: 'u1',
  });
  const sector = { id: 's', ledger_id: 'l', name: 'x', kind: 'unallocated', sort: 5 };
  expect(
    mapSavingsSector({
      ...sector,
      target_minor: null,
      split_percent: '33.33',
      split_amount_minor: null,
    }),
  ).toEqual({
    id: 's',
    ledgerId: 'l',
    name: 'x',
    kind: 'UNALLOCATED',
    targetMinor: null,
    splitPercent: '33.33',
    splitAmountMinor: null,
    sort: 5,
  });
  expect(
    mapSavingsSector({
      ...sector,
      target_minor: '0',
      split_percent: null,
      split_amount_minor: '7',
    }),
  ).toMatchObject({ targetMinor: 0n, splitPercent: null, splitAmountMinor: 7n });
  expect(
    mapSectorEntry({
      id: 'n',
      sector_id: 's',
      month: '2026-01-01',
      amount_minor: '-11',
      note: null,
      created_by: 'u1',
      created_at: at,
    }),
  ).toEqual({
    id: 'n',
    sectorId: 's',
    month: january,
    amountMinor: -11n,
    note: null,
    createdById: 'u1',
    createdAt: at,
  });
  expect(
    mapMonthClose({ ledger_id: 'l', month: '2026-01-01', closed_at: at, closed_by: 'u1' }),
  ).toEqual({ ledgerId: 'l', month: january, closedAt: at, closedById: 'u1' });
});

test('push subscriptions get the address in the form the app looks for, and the reminder log', () => {
  expect(
    mapPushSubscription({
      id: 'p',
      user_id: 'u1',
      endpoint: 'https://FCM.googleapis.com/fcm/send/x',
      p256dh: 'k',
      auth: 'a',
    }),
  ).toEqual({
    id: 'p',
    userId: 'u1',
    endpoint: 'https://fcm.googleapis.com/fcm/send/x',
    p256dh: 'k',
    auth: 'a',
  });
  expect(mapReminderLog({ user_id: 'u1', local_date: '2026-01-01' })).toEqual({
    userId: 'u1',
    localDate: january,
  });
});

test('every table comes after the ones it points to', () => {
  const before = (a, b) => expect(ORDER.indexOf(a), `${a} < ${b}`).toBeLessThan(ORDER.indexOf(b));
  expect(ORDER).toHaveLength(17);
  before('user', 'oauth_account');
  before('household', 'household_member');
  before('household_invite', 'ledger');
  before('plan_item', 'expense');
  before('savings_sector', 'sector_entry');
  before('ledger', 'month');
});
