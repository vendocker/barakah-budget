import { randomUUID } from 'node:crypto';
import {
  AcceptedInviteSchema,
  AuthorNameSchema,
  CreatedHouseholdSchema,
  CreatedInviteSchema,
  type HouseholdRole,
  MemberSchema,
  PendingInviteSchema,
} from '@barakah/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { createHousehold, registerNew, type TestUser, testDb } from './helpers.js';
import { createTestApp } from './setup-e2e.js';

// Ports dev-taki's supabase/tests/0003_household_rpc.test.sql.
let app: INestApplication;
let db: PrismaClient;
let wife: TestUser;
let husband: TestUser;
let viewer: TestUser;
let stranger: TestUser;
/** The wife's household. */
let h: string;
let ledgerId: string;

beforeAll(async () => {
  app = await createTestApp();
  db = testDb();
});

afterAll(async () => {
  await app?.close();
  await db?.$disconnect();
});

beforeEach(async () => {
  [wife, husband, viewer, stranger] = await Promise.all([
    registerNew(app, 'Amina'),
    registerNew(app, 'Karim'),
    registerNew(app, 'Mother'),
    registerNew(app, 'Outsider'),
  ]);
  const res = await wife.post('/households', { name: '  আমাদের সংসার ' }).expect(201);
  ({ householdId: h, ledgerId } = CreatedHouseholdSchema.strict().parse(res.body));
});

async function inviteToken(role: HouseholdRole = 'partner', by = wife): Promise<string> {
  const res = await by.post(`/households/${h}/invites`, { role }).expect(201);
  return CreatedInviteSchema.strict().parse(res.body).token;
}
async function join(user: TestUser, role: HouseholdRole): Promise<void> {
  await user.post(`/invites/${await inviteToken(role)}/accept`).expect(200);
}
const code = (expected: string) => (r: request.Response) => expect(r.body.code).toBe(expected);
const roleOf = async (user: TestUser) =>
  (
    await db.householdMember.findUnique({
      where: { householdId_userId: { householdId: h, userId: user.id } },
    })
  )?.role;
const ownerOf = async () => (await db.household.findUnique({ where: { id: h } }))?.ownerId;

describe('POST /households', () => {
  it('makes the creator owner and partner, with one ledger they can write', async () => {
    expect(await db.household.findUnique({ where: { id: h } })).toMatchObject({
      name: 'আমাদের সংসার',
      ownerId: wife.id,
    });
    expect(await roleOf(wife)).toBe('PARTNER');
    const res = await wife.get(`/ledgers/${ledgerId}`).expect(200);
    expect(res.body).toMatchObject({ canWrite: true, household: { id: h } });
  });

  it('refuses a second household to a partner', () =>
    wife.post('/households', { name: 'Second' }).expect(409).expect(code('already_partner')));

  it('creates only one household when the button is pressed twice', async () => {
    const both = await Promise.all([
      stranger.post('/households', { name: 'A' }),
      stranger.post('/households', { name: 'A' }),
    ]);
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(both.find((r) => r.status === 409)?.body.code).toBe('already_partner');
    expect(await db.household.count({ where: { ownerId: stranger.id } })).toBe(1);
  });

  it('needs a name', () =>
    stranger.post('/households', { name: '  ' }).expect(400).expect(code('name_required')));

  it('lets a viewer run a household of their own', async () => {
    await join(viewer, 'viewer');
    await viewer.post('/households', { name: 'Own' }).expect(201);
  });
});

describe('POST /households/:id/invites', () => {
  it('gives a long URL-safe token that works for 7 days', async () => {
    const before = Date.now();
    const res = await wife.post(`/households/${h}/invites`, { role: 'partner' }).expect(201);
    const { token, expiresAt } = CreatedInviteSchema.parse(res.body);
    expect(token).toMatch(/^[\w-]{32}$/);
    const lifetime = new Date(expiresAt).getTime() - before;
    expect(lifetime).toBeGreaterThanOrEqual(7 * 86_400_000);
    expect(lifetime).toBeLessThan(7 * 86_400_000 + 60_000);
  });

  it('knows only partners and viewers', () =>
    wife.post(`/households/${h}/invites`, { role: 'admin' }).expect(400));

  it('is for the owner only', async () => {
    await join(husband, 'partner');
    for (const user of [husband, stranger]) {
      await user
        .post(`/households/${h}/invites`, { role: 'viewer' })
        .expect(403)
        .expect(code('not_owner'));
    }
  });

  it.each(['passes to someone else', 'is deleted'])(
    'refuses an owner whose household %s at that moment',
    async (change) => {
      await join(husband, 'partner');
      const invites = await db.householdInvite.count({ where: { householdId: h } });
      // Holds the household as leaving does, until the invite request waits for it.
      const invite = await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM household WHERE id = ${h}::uuid FOR UPDATE`;
        const pending = Promise.all([wife.post(`/households/${h}/invites`, { role: 'viewer' })]);
        await vi.waitFor(async () => {
          const waiting = await db.$queryRaw<unknown[]>`
            SELECT 1 FROM pg_stat_activity
            WHERE datname = current_database() AND wait_event_type = 'Lock'`;
          expect(waiting).toHaveLength(1);
        });
        if (change === 'is deleted') await tx.household.delete({ where: { id: h } });
        else await tx.household.update({ where: { id: h }, data: { ownerId: husband.id } });
        return { pending };
      });
      const [res] = await invite.pending;
      expect(res.status).toBe(403);
      code('not_owner')(res);
      expect(await db.householdInvite.count({ where: { householdId: h } })).toBe(
        change === 'is deleted' ? 0 : invites,
      );
    },
  );
});

describe('the unused invites of a household', () => {
  const list = async () =>
    PendingInviteSchema.strict()
      .array()
      .parse((await wife.get(`/households/${h}/invites`).expect(200)).body);

  it('are listed for the owner without the link, until they are used or expire', async () => {
    expect(await list()).toEqual([]);
    const res = await wife.post(`/households/${h}/invites`, { role: 'viewer' }).expect(201);
    const { id, token, expiresAt } = CreatedInviteSchema.parse(res.body);
    expect(await list()).toEqual([{ id, role: 'viewer', expiresAt }]);

    await viewer.post(`/invites/${token}/accept`).expect(200);
    await inviteToken('partner');
    await db.householdInvite.updateMany({
      where: { householdId: h, acceptedById: null },
      data: { expiresAt: new Date(Date.now() - 1) },
    });
    expect(await list()).toEqual([]);
  });

  it('can be cancelled one by one', async () => {
    const [first, second] = [await inviteToken('partner'), await inviteToken('viewer')];
    const partner = (await list()).find((i) => i.role === 'partner')?.id as string;
    await wife.delete(`/households/${h}/invites/${partner}`).expect(204);
    // Gone is gone, also when it was cancelled on another device a moment ago.
    await wife.delete(`/households/${h}/invites/${partner}`).expect(204);
    await wife.delete(`/households/${h}/invites/x`).expect(204);
    await husband.post(`/invites/${first}/accept`).expect(404).expect(code('invalid_invite'));
    await viewer.post(`/invites/${second}/accept`).expect(200);
  });

  it('are nobody else’s business, and a used one stays', async () => {
    await join(husband, 'partner');
    const used = await db.householdInvite.findFirstOrThrow({ where: { householdId: h } });
    await wife.delete(`/households/${h}/invites/${used.id}`).expect(204);
    expect(await db.householdInvite.count({ where: { id: used.id } })).toBe(1);

    await inviteToken('viewer');
    const id = (await list())[0]?.id;
    for (const other of [husband, stranger]) {
      await other.get(`/households/${h}/invites`).expect(403).expect(code('not_owner'));
      await other.delete(`/households/${h}/invites/${id}`).expect(403).expect(code('not_owner'));
    }
    const { householdId } = CreatedHouseholdSchema.parse(
      (await stranger.post('/households', { name: 'x' }).expect(201)).body,
    );
    await stranger.delete(`/households/${householdId}/invites/${id}`).expect(204);
    expect(await list()).toHaveLength(1);
  });
});

describe('POST /invites/:token/accept', () => {
  it('answers the person who used it the same again, unless they were removed since', async () => {
    const token = await inviteToken('partner');
    const first = await husband.post(`/invites/${token}/accept`).expect(200);
    const again = await husband.post(`/invites/${token}/accept`).expect(200);
    expect(again.body).toEqual(first.body);
    expect(await db.householdMember.count({ where: { householdId: h } })).toBe(2);
    await wife.delete(`/households/${h}/members/${husband.id}`).expect(204);
    await husband.post(`/invites/${token}/accept`).expect(404).expect(code('invalid_invite'));
  });

  it('joins with the role of the invite: partners write, viewers only read', async () => {
    const token = await inviteToken('partner');
    const res = await husband.post(`/invites/${token}/accept`).expect(200);
    expect(AcceptedInviteSchema.strict().parse(res.body)).toEqual({ householdId: h });
    await join(viewer, 'viewer');
    expect((await husband.get(`/ledgers/${ledgerId}`)).body.canWrite).toBe(true);
    expect((await viewer.get(`/ledgers/${ledgerId}`)).body.canWrite).toBe(false);
  });

  it('refuses unknown, malformed, expired and used tokens alike', async () => {
    const used = await inviteToken();
    await husband.post(`/invites/${used}/accept`).expect(200);
    const expired = await inviteToken();
    await db.householdInvite.update({
      where: { token: expired },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    for (const token of ['no-such-token', 'a%00b', used, expired]) {
      await stranger.post(`/invites/${token}/accept`).expect(404).expect(code('invalid_invite'));
    }
  });

  it('lets only one of two concurrent accepts win', async () => {
    const token = await inviteToken();
    const both = await Promise.all([
      husband.post(`/invites/${token}/accept`),
      stranger.post(`/invites/${token}/accept`),
    ]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 404]);
    expect(both.find((r) => r.status === 404)?.body.code).toBe('invalid_invite');
    expect(await db.householdMember.count({ where: { householdId: h } })).toBe(2);
  });

  it('tells a member they are already in, and keeps the invite usable', async () => {
    const token = await inviteToken('viewer');
    await wife.post(`/invites/${token}/accept`).expect(409).expect(code('already_member'));
    await viewer.post(`/invites/${token}/accept`).expect(200);
  });

  it('refuses a partner of another household as partner, but not as viewer', async () => {
    await createHousehold(db, 'Other', [[stranger, 'PARTNER']]);
    await stranger
      .post(`/invites/${await inviteToken('partner')}/accept`)
      .expect(409)
      .expect(code('already_partner'));
    await stranger.post(`/invites/${await inviteToken('viewer')}/accept`).expect(200);
  });
});

describe('GET /households/:id/members', () => {
  it('lists the members in the order they joined, for any member', async () => {
    await join(husband, 'partner');
    await join(viewer, 'viewer');
    const res = await viewer.get(`/households/${h}/members`).expect(200);
    const members = MemberSchema.strict().array().parse(res.body);
    expect(members.map(({ userId, displayName, role }) => ({ userId, displayName, role }))).toEqual(
      [
        { userId: wife.id, displayName: 'Amina', role: 'partner' },
        { userId: husband.id, displayName: 'Karim', role: 'partner' },
        { userId: viewer.id, displayName: 'Mother', role: 'viewer' },
      ],
    );
  });

  it('hides the household from strangers, like one that does not exist', async () => {
    for (const id of [h, randomUUID(), 'not-a-uuid']) {
      await stranger.get(`/households/${id}/members`).expect(404).expect(code('not_member'));
    }
  });
});

describe('DELETE /households/:id/members/:userId', () => {
  it('removes a member, who then loses the ledger at once', async () => {
    await join(husband, 'partner');
    await wife.delete(`/households/${h}/members/${husband.id}`).expect(204);
    await husband.get(`/ledgers/${ledgerId}`).expect(404);
    await husband.get(`/households/${h}/members`).expect(404);
    await husband.get(`/households/${h}/author-names`).expect(404).expect(code('not_member'));
  });

  it('cancels every unused invite, which the removed person may still have', async () => {
    await join(husband, 'partner');
    const kept = await inviteToken('viewer');
    await wife.delete(`/households/${h}/members/${husband.id}`).expect(204);
    await husband.post(`/invites/${kept}/accept`).expect(404).expect(code('invalid_invite'));
    // Used ones stay, and a new one works.
    expect(await db.householdInvite.count({ where: { householdId: h } })).toBe(1);
    await join(stranger, 'viewer');
  });

  it('keeps the invites when nobody was removed', async () => {
    const token = await inviteToken('viewer');
    await wife.delete(`/households/${h}/members/${stranger.id}`).expect(404);
    await viewer.post(`/invites/${token}/accept`).expect(200);
  });

  it('is for the owner only', async () => {
    await join(husband, 'partner');
    await join(viewer, 'viewer');
    for (const user of [husband, viewer, stranger]) {
      await user
        .delete(`/households/${h}/members/${viewer.id}`)
        .expect(403)
        .expect(code('not_owner'));
    }
    expect(await roleOf(viewer)).toBe('VIEWER');
  });

  it('does not let the owner remove themselves', () =>
    wife
      .delete(`/households/${h}/members/${wife.id}`)
      .expect(400)
      .expect(code('owner_cannot_remove_self')));

  it('says when the person is not a member', async () => {
    for (const id of [stranger.id, 'not-a-uuid']) {
      await wife.delete(`/households/${h}/members/${id}`).expect(404).expect(code('not_member'));
    }
  });
});

describe('GET /households/:id/author-names', () => {
  it('names the current members for a member', async () => {
    await join(viewer, 'viewer');
    const res = await viewer.get(`/households/${h}/author-names`).expect(200);
    const names = AuthorNameSchema.strict().array().parse(res.body);
    expect(names).toHaveLength(2);
    expect(names).toEqual(
      expect.arrayContaining([
        { userId: wife.id, displayName: 'Amina', isMember: true },
        { userId: viewer.id, displayName: 'Mother', isMember: true },
      ]),
    );
  });

  it('still names someone who planned an item and has left', async () => {
    await join(husband, 'partner');
    const item = { month: '2026-12-01', name: 'Rice', quantity: '1', unitPriceMinor: 100 };
    for (const user of [husband, wife]) {
      await user
        .post(`/ledgers/${ledgerId}/plan-items`, { ...item, tier: 'need', excess: false })
        .expect(201);
    }
    await husband.post(`/households/${h}/leave`).expect(204);
    const res = await wife.get(`/households/${h}/author-names`).expect(200);
    const names = AuthorNameSchema.strict().array().parse(res.body);
    expect(names.map(({ userId, isMember }) => [userId, isMember])).toEqual([
      [wife.id, true],
      [husband.id, false],
    ]);
  });

  it('tells a stranger nothing', () =>
    stranger.get(`/households/${h}/author-names`).expect(404).expect(code('not_member')));
});

describe('POST /households/:id/leave', () => {
  it('passes ownership to the earliest partner when the owner leaves', async () => {
    await join(viewer, 'viewer');
    await join(husband, 'partner');
    const third = await registerNew(app);
    await join(third, 'partner');
    await wife.post(`/households/${h}/leave`).expect(204);
    expect(await ownerOf()).toBe(husband.id);
    expect(await roleOf(wife)).toBeUndefined();
    await wife.get(`/ledgers/${ledgerId}`).expect(404);
  });

  it('cancels the unused invites of an owner who leaves', async () => {
    await join(husband, 'partner');
    const kept = await inviteToken('partner');
    await wife.post(`/households/${h}/leave`).expect(204);
    await wife.post(`/invites/${kept}/accept`).expect(404).expect(code('invalid_invite'));
    expect(await roleOf(wife)).toBeUndefined();
  });

  it('keeps the invites when someone else leaves', async () => {
    await join(viewer, 'viewer');
    const token = await inviteToken('viewer');
    await viewer.post(`/households/${h}/leave`).expect(204);
    await stranger.post(`/invites/${token}/accept`).expect(200);
  });

  it('refuses the last partner leaving while viewers remain', async () => {
    await join(viewer, 'viewer');
    await wife.post(`/households/${h}/leave`).expect(400).expect(code('last_partner'));
    expect(await roleOf(wife)).toBe('PARTNER');
  });

  it('lets anyone but the owner leave without changing the owner', async () => {
    await join(viewer, 'viewer');
    await viewer.post(`/households/${h}/leave`).expect(204);
    expect(await ownerOf()).toBe(wife.id);
  });

  it('deletes nothing when the last member did not agree to it', async () => {
    await wife.post(`/households/${h}/leave`).expect(409).expect(code('last_member'));
    await wife
      .post(`/households/${h}/leave`, { deleteIfLast: false })
      .expect(409)
      .expect(code('last_member'));
    expect(await ownerOf()).toBe(wife.id);
    expect(await roleOf(wife)).toBe('PARTNER');
    await wife.get(`/ledgers/${ledgerId}`).expect(200);
  });

  it('only leaves when others stay, whatever was agreed to', async () => {
    await join(husband, 'partner');
    await wife.post(`/households/${h}/leave`, { deleteIfLast: true }).expect(204);
    expect(await ownerOf()).toBe(husband.id);
    await husband.get(`/ledgers/${ledgerId}`).expect(200);
  });

  it('refuses an agreement that is not a yes or no', () =>
    wife.post(`/households/${h}/leave`, { deleteIfLast: 'yes' }).expect(400));

  it('deletes the household, its ledger and its invites when the last member agrees', async () => {
    await inviteToken();
    await wife.post(`/households/${h}/leave`, { deleteIfLast: true }).expect(204);
    expect(await db.household.findUnique({ where: { id: h } })).toBeNull();
    expect(await db.ledger.findUnique({ where: { id: ledgerId } })).toBeNull();
    expect(await db.householdInvite.count({ where: { householdId: h } })).toBe(0);
  });

  it('keeps the budget with whoever comes second when both partners leave at once', async () => {
    await join(husband, 'partner');
    const both = await Promise.all([
      wife.post(`/households/${h}/leave`),
      husband.post(`/households/${h}/leave`),
    ]);
    expect(both.map((r) => r.status).sort()).toEqual([204, 409]);
    const stayed = both[0].status === 409 ? wife : husband;
    expect(await ownerOf()).toBe(stayed.id);
    await stayed.get(`/ledgers/${ledgerId}`).expect(200);
  });

  it('never hands the household to someone being removed at that moment', async () => {
    await join(husband, 'partner');
    await Promise.all([
      wife.post(`/households/${h}/leave`),
      wife.delete(`/households/${h}/members/${husband.id}`),
    ]);
    const left = await db.household.findUnique({ where: { id: h }, include: { members: true } });
    if (left) expect(left.members.map((m) => m.userId)).toContain(left.ownerId);
  });

  it('ends cleanly when someone joins while the last member leaves', async () => {
    const token = await inviteToken();
    const [left, joined] = await Promise.all([
      wife.post(`/households/${h}/leave`, { deleteIfLast: true }),
      husband.post(`/invites/${token}/accept`),
    ]);
    expect(left.status).toBe(204);
    expect([200, 404]).toContain(joined.status);
    expect(await ownerOf()).toBe(joined.status === 200 ? husband.id : undefined);
  });

  it('hides the household from strangers', () =>
    stranger.post(`/households/${h}/leave`).expect(404).expect(code('not_member')));
});

it('needs a session everywhere', async () => {
  const http = request(app.getHttpServer());
  await http.post('/api/households').send({ name: 'x' }).expect(401);
  await http.post(`/api/households/${h}/invites`).send({ role: 'viewer' }).expect(401);
  await http.post('/api/invites/x/accept').expect(401);
  await http.get(`/api/households/${h}/members`).expect(401);
  await http.delete(`/api/households/${h}/members/${wife.id}`).expect(401);
  await http.post(`/api/households/${h}/leave`).expect(401);
  await http.get(`/api/households/${h}/author-names`).expect(401);
});
