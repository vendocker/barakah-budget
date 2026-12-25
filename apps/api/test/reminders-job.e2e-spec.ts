import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { fromDateOnly } from '../src/common/dates.js';
import type { PrismaClient, User } from '../src/generated/prisma/client.js';
import { type Mail, Mailer } from '../src/mail/mailer.service.js';
import { dueReminders } from '../src/reminders/due-reminders.js';
import { PushSender } from '../src/reminders/push-sender.js';
import { RemindersJob } from '../src/reminders/reminders.job.js';
import { registerNew, testDb } from './helpers.js';
import { createTestApp, FakeMailer, FakePushSender } from './setup-e2e.js';

// Ports the job cases of dev-taki's supabase/tests/0005_reminders.test.sql.
// Dhaka is UTC+6, so 21:00 there is 15:00Z.
const DUE = new Date('2026-11-30T15:01:00Z');

let app: INestApplication;
let db: PrismaClient;
let job: RemindersJob;
let mailer: FakeMailer;
let push: FakePushSender;

beforeAll(async () => {
  app = await createTestApp({
    REMINDERS_ENABLED: 'true',
    VAPID_PUBLIC_KEY: 'public',
    VAPID_PRIVATE_KEY: 'private',
    VAPID_SUBJECT: 'mailto:a@b.example',
  });
  db = testDb();
  job = app.get(RemindersJob);
  mailer = app.get<FakeMailer>(Mailer);
  push = app.get<FakePushSender>(PushSender);
});
afterAll(async () => {
  await app?.close();
  await db?.$disconnect();
});
beforeEach(async () => {
  // The database is shared: nobody from another test is to be reminded here.
  await db.user.updateMany({ data: { remindersEnabled: false } });
  mailer.reset();
  push.reset();
});

type Settings = Partial<
  Pick<User, 'locale' | 'timezone' | 'reminderTime' | 'reminderEmail' | 'reminderPush' | 'email'>
>;
async function person(settings: Settings = {}): Promise<User> {
  const { id } = await registerNew(app);
  return db.user.update({ where: { id }, data: { remindersEnabled: true, ...settings } });
}
const subscribe = ({ id: userId }: User, name = userId) =>
  db.pushSubscription.create({
    data: { userId, endpoint: `https://fcm.googleapis.com/${name}`, p256dh: 'p', auth: 'a' },
  });
const mailsTo = ({ email }: User) => mailer.sent.filter((m: Mail) => m.to === email);
const isDue = async ({ id }: User, at: string) =>
  (await dueReminders(db, new Date(at))).some((row) => row.userId === id);
const claimed = async ({ id: userId }: User) =>
  (await db.reminderLog.count({ where: { userId } })) === 1;

describe('who is due', () => {
  it('goes by the clock of each person', async () => {
    const wife = await person();
    const traveller = await person({ timezone: 'America/New_York' });
    expect(await isDue(wife, '2026-11-30T14:59:00Z')).toBe(false);
    expect(await isDue(wife, '2026-11-30T15:00:00Z')).toBe(true);
    expect(await isDue(traveller, '2026-11-30T15:01:00Z')).toBe(false);
    expect(await isDue(traveller, '2026-12-01T02:01:00Z')).toBe(true);
  });

  it('comes at 23:50 too', async () => {
    const late = await person({ timezone: 'Europe/London', reminderTime: '23:50' });
    expect(await isDue(late, '2026-12-02T23:49:00Z')).toBe(false);
    expect(await isDue(late, '2026-12-02T23:50:00Z')).toBe(true);
  });

  it('is once per local day', async () => {
    const [wife, viewer] = [await person(), await person()];
    await db.reminderLog.create({
      data: { userId: wife.id, localDate: fromDateOnly('2026-11-30') },
    });
    expect(await isDue(wife, '2026-11-30T15:01:00Z')).toBe(false);
    expect(await isDue(wife, '2026-11-30T17:30:00Z')).toBe(false);
    // 00:30 on 1 December in Dhaka: the new day has not reached 21:00.
    expect(await isDue(wife, '2026-11-30T18:30:00Z')).toBe(false);
    expect(await isDue(wife, '2026-12-01T15:01:00Z')).toBe(true);
    expect(await isDue(viewer, '2026-11-30T15:01:00Z')).toBe(true);
  });

  it('is nobody who turned reminders off', async () => {
    const viewer = await person();
    await db.user.update({ where: { id: viewer.id }, data: { remindersEnabled: false } });
    expect(await isDue(viewer, '2026-11-30T15:01:00Z')).toBe(false);
  });

  it('comes with how to reach them, their own date and nothing from the ledger', async () => {
    const traveller = await person({
      timezone: 'America/New_York',
      reminderPush: true,
      locale: 'en',
    });
    await subscribe(traveller);
    expect(await dueReminders(db, new Date('2026-12-01T02:01:00Z'))).toEqual([
      {
        userId: traveller.id,
        email: traveller.email,
        locale: 'en',
        loggedRecently: false,
        wantEmail: true,
        wantPush: true,
        localDate: '2026-11-30',
      },
    ]);
  });
});

describe('what it says', () => {
  const ledgerOf = async ({ id: ownerId }: User) =>
    (await db.ledger.findUniqueOrThrow({ where: { ownerId } })).id;
  const expense = async (user: User, at: string) =>
    db.expense.create({
      data: {
        ledgerId: await ledgerOf(user),
        spentOn: fromDateOnly(at.slice(0, 10)),
        name: 'Rice',
        itemKey: 'rice',
        amountMinor: 987_654n,
        paymentMethod: 'CASH',
        tier: 'NECESSITY',
        createdById: user.id,
        createdAt: new Date(at),
      },
    });

  it('depends on whether they wrote something down in the last 24 hours', async () => {
    const [today, yesterday, planned] = [
      await person({ locale: 'en' }),
      await person({ locale: 'en' }),
      await person({ locale: 'en' }),
    ];
    await expense(today, '2026-11-30T14:00:00Z');
    await expense(yesterday, '2026-11-29T14:00:00Z');
    await db.planItem.create({
      data: {
        ledgerId: await ledgerOf(planned),
        month: fromDateOnly('2026-11-01'),
        name: 'Lentils',
        itemKey: 'dal',
        quantity: 1,
        unitPriceMinor: 5_000n,
        tier: 'NECESSITY',
        createdById: planned.id,
        createdAt: new Date('2026-11-30T13:00:00Z'),
      },
    });
    await job.tick(DUE);
    expect(mailsTo(today)[0]?.text).toContain('Anything else to add today?');
    expect(mailsTo(planned)[0]?.text).toContain('Anything else to add today?');
    expect(mailsTo(yesterday)[0]?.text).toContain('Nothing has been added today.');
    // Never what they bought or for how much.
    expect(JSON.stringify(mailer.sent)).not.toMatch(/Rice|Lentils|9,?876/);
  });

  it('is the same by push, and opens the app', async () => {
    const user = await person({ reminderEmail: false, reminderPush: true });
    await subscribe(user);
    await job.tick(DUE);
    expect(push.sent).toEqual([
      {
        endpoint: `https://fcm.googleapis.com/${user.id}`,
        payload: { title: 'বারাকাহ বাজেট', body: 'আজ এখনো কিছু যোগ করা হয়নি।', url: '/' },
      },
    ]);
    expect(mailer.sent).toEqual([]);
  });
});

describe('sending', () => {
  it('once, when two servers tick at the same moment', async () => {
    const people = await Promise.all([person(), person(), person()]);
    await Promise.all([job.tick(DUE), job.tick(DUE)]);
    await job.tick(DUE);
    for (const user of people) expect(mailsTo(user)).toHaveLength(1);
    expect(mailer.sent).toHaveLength(people.length);
  });

  it('forgets a browser that is gone, and never tries it again', async () => {
    const user = await person({ reminderEmail: false, reminderPush: true });
    const old = await subscribe(user, `${user.id}-old`);
    const current = await subscribe(user, `${user.id}-new`);
    push.answer = async ({ endpoint }) =>
      endpoint === old.endpoint ? { ok: false, status: 410 } : { ok: true, status: 201 };
    await job.tick(DUE);
    expect(await db.pushSubscription.findMany({ where: { userId: user.id } })).toEqual([current]);
    push.reset();
    await job.tick(new Date('2026-12-01T15:01:00Z'));
    expect(push.sent.map((p) => p.endpoint)).toEqual([current.endpoint]);
  });

  it('keeps a browser that subscribed again meanwhile', async () => {
    const user = await person({ reminderEmail: false, reminderPush: true });
    const { id } = await subscribe(user);
    push.answer = async () => {
      await db.pushSubscription.update({ where: { id }, data: { auth: 'new' } });
      return { ok: false, status: 410 };
    };
    await job.tick(DUE);
    expect(await db.pushSubscription.count({ where: { id } })).toBe(1);
  });

  // They turned it off, or signed out, in every browser: not to be tried again until midnight.
  it('is done for the day for someone with push only and no browser left', async () => {
    const user = await person({ reminderEmail: false, reminderPush: true });
    await job.tick(DUE);
    expect(push.sent).toEqual([]);
    expect(await claimed(user)).toBe(true);
  });

  it('reaches the other browsers of someone who turned one off', async () => {
    const user = await person({ reminderEmail: false, reminderPush: true });
    const laptop = await subscribe(user, `${user.id}-laptop`);
    const phone = await subscribe(user, `${user.id}-phone`);
    await db.pushSubscription.delete({ where: { id: laptop.id } });
    await job.tick(DUE);
    expect(push.sent.map((p) => p.endpoint)).toEqual([phone.endpoint]);
  });

  it('keeps a browser whose push service has a problem of its own', async () => {
    const user = await person({ reminderPush: true });
    await subscribe(user);
    push.answer = async () => ({ ok: false, status: 500 });
    await job.tick(DUE);
    expect(await db.pushSubscription.count({ where: { userId: user.id } })).toBe(1);
  });

  it('again at the next tick when every channel failed', async () => {
    const user = await person({ reminderPush: true });
    await subscribe(user);
    push.answer = async () => ({ ok: false, status: 500 });
    mailer.fail = () => true;
    await job.tick(DUE);
    expect(await claimed(user)).toBe(false);
    mailer.fail = () => false;
    await job.tick(new Date('2026-11-30T15:06:00Z'));
    expect(mailsTo(user)).toHaveLength(1);
    expect(await claimed(user)).toBe(true);
  });

  it('not again when one channel got through', async () => {
    const user = await person({ reminderPush: true });
    await subscribe(user);
    mailer.fail = () => true;
    await job.tick(DUE);
    expect(push.sent).toHaveLength(1);
    expect(await claimed(user)).toBe(true);
  });

  it('goes on after someone it failed for', async () => {
    const [unlucky, lucky] = [await person(), await person()];
    mailer.fail = (mail) => mail.to === unlucky.email;
    await job.tick(DUE);
    expect(mailsTo(lucky)).toHaveLength(1);
    expect(await claimed(unlucky)).toBe(false);
  });

  it('skips email for someone without an address', async () => {
    const user = await person({ email: null });
    await job.tick(DUE);
    expect(mailer.sent).toEqual([]);
    expect(await claimed(user)).toBe(true);
  });

  it('does not wait for a push service that never answers', async () => {
    const stuck = await person({ reminderEmail: false, reminderPush: true });
    await subscribe(stuck);
    const others = await Promise.all(Array.from({ length: 6 }, () => person()));
    push.answer = () => new Promise(() => {});
    await job.tick(DUE);
    for (const user of others) expect(mailsTo(user)).toHaveLength(1);
    // It may have arrived all the same: better none than two.
    expect(await claimed(stuck)).toBe(true);
  }, 20_000);

  it('goes in small groups', async () => {
    const people = await Promise.all(Array.from({ length: 7 }, () => person()));
    let sending = 0;
    let most = 0;
    mailer.before = async () => {
      most = Math.max(most, ++sending);
      await new Promise((resolve) => setTimeout(resolve, 50));
      sending--;
    };
    await job.tick(DUE);
    expect(mailer.sent).toHaveLength(people.length);
    expect(most).toBeGreaterThan(1);
    expect(most).toBeLessThanOrEqual(5);
  });
});

it('without push set up, push is not tried', async () => {
  const noPush = await createTestApp({ REMINDERS_ENABLED: 'true' });
  try {
    const user = await person({ reminderEmail: false, reminderPush: true });
    await subscribe(user);
    await noPush.get(RemindersJob).tick(DUE);
    expect(noPush.get<FakePushSender>(PushSender).sent).toEqual([]);
    expect(await claimed(user)).toBe(true);
  } finally {
    await noPush.close();
  }
});
