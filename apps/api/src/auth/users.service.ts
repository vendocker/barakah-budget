import type { AuthUser } from '@barakah/shared';
import { Inject, Injectable } from '@nestjs/common';
import type { Prisma, User } from '../generated/prisma/client.js';
import { createPersonalLedger } from '../ledgers/personal-ledger.js';
import { PrismaService } from '../prisma/prisma.service.js';

type Locale = AuthUser['locale'];

/** What to call a new person: their name, else their email's first part, else 'User'. */
export function displayNameFor({
  name,
  email,
}: {
  name?: string | null;
  email?: string | null;
}): string {
  return name?.trim() || email?.split('@')[0] || 'User';
}

/** Finds the person signing in, or creates them on their first sign-in. */
@Injectable()
export class UsersService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /** `email` as EmailSchema returns it. The name and language are for a new person only. */
  findOrCreateByEmail(email: string, name?: string, locale?: Locale): Promise<User> {
    return this.findOrCreate({ email }, { displayName: displayNameFor({ name, email }), locale });
  }

  /** `phone` in E.164. */
  findOrCreateByPhone(phone: string, locale?: Locale): Promise<User> {
    return this.findOrCreate({ phone }, { displayName: displayNameFor({}), locale });
  }

  private async findOrCreate(
    where: { email: string } | { phone: string },
    profile: Pick<Prisma.UserCreateInput, 'displayName' | 'locale'>,
  ): Promise<User> {
    const found = await this.prisma.user.findUnique({ where });
    if (found) return found;
    try {
      // The user and their personal ledger are created together or not at all.
      return await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({ data: { ...where, ...profile } });
        await createPersonalLedger(tx, created.id);
        return created;
      });
    } catch (e) {
      // Two first sign-ins at once: the other one created the user.
      if ((e as { code?: string }).code !== 'P2002') throw e;
      return this.prisma.user.findUniqueOrThrow({ where });
    }
  }
}
