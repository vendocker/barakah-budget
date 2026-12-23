import type { PrismaClient } from '../../src/generated/prisma/client.js';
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
      await tx.ledger.upsert({
        where: { ownerId: user.id },
        create: { kind: 'PERSONAL', ownerId: user.id },
        update: {},
      });
      members.push({ userId: user.id, role });
    }

    const owner = await tx.user.findUniqueOrThrow({ where: { email: DEMO_HOUSEHOLD.ownerEmail } });
    const home = { name: DEMO_HOUSEHOLD.name, ownerId: owner.id };
    const household =
      (await tx.household.findFirst({ where: home })) ??
      (await tx.household.create({ data: { ...home, ledger: { create: { kind: 'HOUSEHOLD' } } } }));
    for (const m of members) {
      await tx.householdMember.upsert({
        where: { householdId_userId: { householdId: household.id, userId: m.userId } },
        create: { householdId: household.id, ...m },
        update: { role: m.role },
      });
    }
  });
}
