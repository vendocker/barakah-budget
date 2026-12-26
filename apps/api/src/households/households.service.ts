import { randomBytes } from 'node:crypto';
import type {
  AcceptedInvite,
  AuthorName,
  CreatedHousehold,
  CreatedInvite,
  HouseholdRole,
  Member,
  PendingInvite,
} from '@barakah/shared';
import { Inject, Injectable } from '@nestjs/common';
import type { HouseholdRole as HouseholdRoleRow, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { seedSectors } from '../savings/seed-sectors.js';
import { householdError } from './household-errors.js';

const INVITE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

type Tx = Prisma.TransactionClient;

/**
 * Who belongs to which household (dev-taki's 0003_household_rpc.sql). Changes to one household's
 * members and invites lock its row first, so they happen one after the other.
 */
@Injectable()
export class HouseholdsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /** Starts a household with its ledger and default sectors. The creator owns it and is its first partner. */
  async create(userId: string, name: string): Promise<CreatedHousehold> {
    const trimmed = name.trim();
    if (!trimmed) throw householdError('name_required');
    return this.onePartnerHousehold(async (tx) => {
      if (await isPartnerSomewhere(tx, userId)) throw householdError('already_partner');
      const { id, ledger } = await tx.household.create({
        data: {
          name: trimmed,
          ownerId: userId,
          members: { create: { userId, role: 'PARTNER' } },
          ledger: { create: { kind: 'HOUSEHOLD' } },
        },
        select: { id: true, ledger: { select: { id: true } } },
      });
      const ledgerId = (ledger as { id: string }).id;
      await seedSectors(tx, ledgerId);
      return { householdId: id, ledgerId };
    });
  }

  async createInvite(
    userId: string,
    householdId: string,
    role: HouseholdRole,
  ): Promise<CreatedInvite> {
    const invite = await this.prisma.$transaction(async (tx) => {
      await lockHousehold(tx, householdId);
      await assertOwner(tx, userId, householdId);
      return tx.householdInvite.create({
        data: {
          householdId,
          role: role === 'partner' ? 'PARTNER' : 'VIEWER',
          token: randomBytes(24).toString('base64url'),
          expiresAt: new Date(Date.now() + INVITE_LIFETIME_MS),
        },
      });
    });
    return { id: invite.id, token: invite.token, expiresAt: invite.expiresAt.toISOString() };
  }

  /** The invites that still work, for the owner: who has a link can join the household. */
  async invites(userId: string, householdId: string): Promise<PendingInvite[]> {
    await assertOwner(this.prisma, userId, householdId);
    const invites = await this.prisma.householdInvite.findMany({
      where: { householdId, acceptedById: null, expiresAt: { gt: new Date() } },
      orderBy: [{ expiresAt: 'asc' }, { id: 'asc' }],
    });
    return invites.map(({ id, role, expiresAt }) => ({
      id,
      role: toRole(role),
      expiresAt: expiresAt.toISOString(),
    }));
  }

  /** Does nothing when the invite was used or is gone already. */
  async cancelInvite(userId: string, householdId: string, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await lockHousehold(tx, householdId);
      await assertOwner(tx, userId, householdId);
      await tx.householdInvite.deleteMany({ where: { id, householdId, acceptedById: null } });
    });
  }

  async acceptInvite(userId: string, token: string): Promise<AcceptedInvite> {
    // Anything else was never a token, and may be text the database refuses.
    if (!/^[\w-]+$/.test(token)) throw householdError('invalid_invite');
    return this.onePartnerHousehold(async (tx) => {
      const found = await tx.householdInvite.findUnique({ where: { token } });
      if (!found) throw householdError('invalid_invite');
      const { id, householdId } = found;
      // The household before the invite: the last member leaving takes them in that order too.
      await lockHousehold(tx, householdId);
      await tx.$queryRaw`SELECT id FROM household_invite WHERE id = ${id}::uuid FOR UPDATE`;
      // Read again: it may have been used, or gone with its household, while waiting.
      const invite = await tx.householdInvite.findUnique({ where: { id } });
      // Their answer to the first time may have been lost on the way.
      if (invite?.acceptedById === userId && (await isMember(tx, userId, householdId))) {
        return { householdId };
      }
      if (!invite || invite.acceptedById || invite.expiresAt <= new Date()) {
        throw householdError('invalid_invite');
      }
      if (await isMember(tx, userId, householdId)) throw householdError('already_member');
      if (invite.role === 'PARTNER' && (await isPartnerSomewhere(tx, userId))) {
        throw householdError('already_partner');
      }
      await tx.householdMember.create({ data: { householdId, userId, role: invite.role } });
      await tx.householdInvite.update({ where: { id }, data: { acceptedById: userId } });
      return { householdId };
    });
  }

  async removeMember(userId: string, householdId: string, targetUserId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await lockHousehold(tx, householdId);
      await assertOwner(tx, userId, householdId);
      if (targetUserId === userId) throw householdError('owner_cannot_remove_self');
      const { count } = await tx.householdMember.deleteMany({
        where: { householdId, userId: targetUserId },
      });
      if (count === 0) throw householdError('not_member');
      await cancelInvites(tx, householdId);
    });
  }

  /**
   * Ownership passes to the partner who joined first. The last partner cannot leave viewers behind,
   * and the last member takes the household with its ledger and invites with them, if they agreed to
   * that: the others may have left without them knowing.
   */
  async leave(userId: string, householdId: string, deleteIfLast: boolean): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await lockHousehold(tx, householdId);
      const household = await tx.household.findUnique({
        where: { id: householdId },
        select: {
          ownerId: true,
          members: { orderBy: [{ joinedAt: 'asc' }, { userId: 'asc' }] },
        },
      });
      if (!household?.members.some((m) => m.userId === userId)) throw householdError('not_member');

      const others = household.members.filter((m) => m.userId !== userId);
      if (others.length === 0) {
        if (!deleteIfLast) throw householdError('last_member');
        await tx.household.delete({ where: { id: householdId } });
        await tx.transfer.deleteMany({ where: { fromLedgerId: null, toLedgerId: null } });
        return;
      }
      if (household.ownerId === userId) {
        const next = others.find((m) => m.role === 'PARTNER');
        if (!next) throw householdError('last_partner');
        await tx.household.update({
          where: { id: householdId },
          data: { ownerId: next.userId },
        });
        await cancelInvites(tx, householdId);
      }
      await tx.householdMember.delete({
        where: { householdId_userId: { householdId, userId } },
      });
    });
  }

  /** In the order they joined. For members only. */
  async members(userId: string, householdId: string): Promise<Member[]> {
    const members = await this.prisma.householdMember.findMany({
      where: { householdId },
      orderBy: [{ joinedAt: 'asc' }, { userId: 'asc' }],
      include: { user: { select: { displayName: true } } },
    });
    if (!members.some((m) => m.userId === userId)) throw householdError('not_member');
    return members.map((m) => ({
      userId: m.userId,
      displayName: m.user.displayName,
      role: toRole(m.role),
      joinedAt: m.joinedAt.toISOString(),
    }));
  }

  /**
   * Names for everyone who appears on the household's ledger: its members, then whoever planned an
   * item or recorded an expense or transfer there and has since left.
   */
  async authorNames(userId: string, householdId: string): Promise<AuthorName[]> {
    const members = await this.members(userId, householdId);
    const left = await this.prisma.user.findMany({
      where: {
        id: { notIn: members.map((m) => m.userId) },
        OR: [
          { planItems: { some: { ledger: { householdId } } } },
          { expenses: { some: { ledger: { householdId } } } },
          {
            transfers: {
              some: { OR: [{ fromLedger: { householdId } }, { toLedger: { householdId } }] },
            },
          },
        ],
      },
      orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
      select: { id: true, displayName: true },
    });
    return [
      ...members.map((m) => ({ userId: m.userId, displayName: m.displayName, isMember: true })),
      ...left.map((u) => ({ userId: u.id, displayName: u.displayName, isMember: false })),
    ];
  }

  /** Two requests at once can both pass the partner check; the index then stops the second. */
  private async onePartnerHousehold<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(work);
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') throw householdError('already_partner');
      throw e;
    }
  }
}

const toRole = (role: HouseholdRoleRow): HouseholdRole =>
  role === 'PARTNER' ? 'partner' : 'viewer';

async function lockHousehold(tx: Tx, householdId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM household WHERE id = ${householdId}::uuid FOR UPDATE`;
}

async function assertOwner(tx: Tx, userId: string, householdId: string): Promise<void> {
  const owned = await tx.household.count({ where: { id: householdId, ownerId: userId } });
  if (!owned) throw householdError('not_owner');
}

/**
 * Unused invites stop working when someone is removed or ownership passes on: whoever went may
 * still have a link and come back with it, and a new owner does not know who has one.
 */
async function cancelInvites(tx: Tx, householdId: string): Promise<void> {
  await tx.householdInvite.deleteMany({ where: { householdId, acceptedById: null } });
}

async function isMember(tx: Tx, userId: string, householdId: string): Promise<boolean> {
  return (await tx.householdMember.count({ where: { userId, householdId } })) > 0;
}

async function isPartnerSomewhere(tx: Tx, userId: string): Promise<boolean> {
  return (await tx.householdMember.count({ where: { userId, role: 'PARTNER' } })) > 0;
}
