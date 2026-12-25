import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPersonalLedger } from '../../src/ledgers/personal-ledger.js';
import { seedSectors } from '../../src/savings/seed-sectors.js';
import { DEMO_HOUSEHOLD, DEMO_USERS } from './data.js';
import { assertDemoAllowed } from './guard.js';

/** Sample data for development and staging. Refuses to run anywhere else. Safe to run repeatedly. */
export async function seedDemo(prisma: PrismaClient, appEnv: string | undefined): Promise<void> {
  assertDemoAllowed(appEnv);
  await prisma.$transaction(async (tx) => {
    const members: { userId: string; role: (typeof DEMO_USERS)[number]['role'] }[] = [];
    for (const { email, displayName, role } of DEMO_USERS) {
      const user = await tx.user.upsert({
        where: { email },
        create: { email, displayName },
        update: { displayName },
      });
      if (!(await tx.ledger.findUnique({ where: { ownerId: user.id } }))) {
        await createPersonalLedger(tx, user.id);
      }
      members.push({ userId: user.id, role });
    }

    // People try things out here: someone who now runs another household stays there, and after the
    // demo user left, the household is the partner's until they are brought back.
    const ids = members.map((m) => m.userId);
    const demo = await tx.user.findUniqueOrThrow({ where: { email: DEMO_HOUSEHOLD.ownerEmail } });
    const runs = new Map(
      (await tx.householdMember.findMany({ where: { userId: { in: ids }, role: 'PARTNER' } })).map(
        (m) => [m.userId, m.householdId],
      ),
    );
    const { name } = DEMO_HOUSEHOLD;
    let household = await tx.household.findFirst({ where: { name, ownerId: { in: ids } } });
    if (!household) {
      if (runs.has(demo.id)) return;
      household = await tx.household.create({ data: { name, ownerId: demo.id } });
      const ledger = await tx.ledger.create({
        data: { kind: 'HOUSEHOLD', householdId: household.id },
      });
      await seedSectors(tx, ledger.id);
    }
    for (const m of members) {
      const elsewhere = runs.has(m.userId) && runs.get(m.userId) !== household.id;
      if (m.role === 'PARTNER' && elsewhere) continue;
      await tx.householdMember.upsert({
        where: { householdId_userId: { householdId: household.id, userId: m.userId } },
        create: { householdId: household.id, ...m },
        update: { role: m.role },
      });
      if (m.userId === demo.id) {
        await tx.household.update({ where: { id: household.id }, data: { ownerId: demo.id } });
      }
    }
  });
}
