-- Sign-in has no passwords. Since v1.0.0 Prisma ignores this column, so that version still works
-- without it (docs/database.md, expand/contract).
-- AlterTable
ALTER TABLE "user" DROP COLUMN "passwordHash";
