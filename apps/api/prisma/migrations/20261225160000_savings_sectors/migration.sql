-- CreateEnum
CREATE TYPE "SectorKind" AS ENUM ('EMERGENCY', 'SADAQAH', 'INVESTMENT', 'GOAL', 'FAMILY', 'CUSTOM', 'UNALLOCATED');

-- CreateTable
CREATE TABLE "savings_sector" (
    "id" UUID NOT NULL,
    "ledger_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "SectorKind" NOT NULL,
    "target_minor" BIGINT,
    "split_percent" DECIMAL(5,2),
    "split_amount_minor" BIGINT,
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "savings_sector_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sector_entry" (
    "id" UUID NOT NULL,
    "sector_id" UUID NOT NULL,
    "month" DATE NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "note" TEXT,
    "created_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sector_entry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "savings_sector_ledger_id_idx" ON "savings_sector"("ledger_id");

-- CreateIndex
CREATE INDEX "sector_entry_sector_id_idx" ON "sector_entry"("sector_id");

-- CreateIndex
CREATE INDEX "sector_entry_created_by_idx" ON "sector_entry"("created_by");

-- AddForeignKey
ALTER TABLE "savings_sector" ADD CONSTRAINT "savings_sector_ledger_id_fkey" FOREIGN KEY ("ledger_id") REFERENCES "ledger"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sector_entry" ADD CONSTRAINT "sector_entry_sector_id_fkey" FOREIGN KEY ("sector_id") REFERENCES "savings_sector"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sector_entry" ADD CONSTRAINT "sector_entry_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- From dev-taki 0004_savings.sql: every ledger has exactly one place for money nobody has assigned
-- yet, and at most one sector of the Sunnah template.
CREATE UNIQUE INDEX "one_unallocated_sector" ON "savings_sector"("ledger_id") WHERE "kind" = 'UNALLOCATED';
CREATE UNIQUE INDEX "one_family_sector" ON "savings_sector"("ledger_id") WHERE "kind" = 'FAMILY';

-- From dev-taki 0004_savings.sql: a sector has a name, and a percent or a fixed amount but not both.
ALTER TABLE "savings_sector" ADD CONSTRAINT "savings_sector_name" CHECK (btrim("name") <> '');
ALTER TABLE "savings_sector" ADD CONSTRAINT "savings_sector_target" CHECK ("target_minor" >= 0);
ALTER TABLE "savings_sector" ADD CONSTRAINT "savings_sector_split_percent" CHECK ("split_percent" BETWEEN 0 AND 100);
ALTER TABLE "savings_sector" ADD CONSTRAINT "savings_sector_split_amount" CHECK ("split_amount_minor" >= 0);
ALTER TABLE "savings_sector" ADD CONSTRAINT "savings_sector_one_split" CHECK ("split_percent" IS NULL OR "split_amount_minor" IS NULL);

-- From dev-taki 0004_savings.sql: a month is its first day, and an entry moves some money.
ALTER TABLE "sector_entry" ADD CONSTRAINT "sector_entry_first_day" CHECK (EXTRACT(DAY FROM "month") = 1);
ALTER TABLE "sector_entry" ADD CONSTRAINT "sector_entry_amount" CHECK ("amount_minor" <> 0);

-- From dev-taki 0004_savings.sql: the default sectors, for the ledgers that are already here. New
-- ledgers get the same ones from the API (`seedSectors`).
INSERT INTO "savings_sector" ("id", "ledger_id", "name", "kind", "split_percent", "sort")
SELECT gen_random_uuid(), l."id", d."name", d."kind"::"SectorKind", d."split_percent", d."sort"
FROM "ledger" l
CROSS JOIN (VALUES
  ('জরুরি তহবিল', 'EMERGENCY', 40, 1),
  ('সদকা', 'SADAQAH', 10, 2),
  ('হালাল বিনিয়োগ', 'INVESTMENT', 30, 3),
  ('লক্ষ্য', 'GOAL', 20, 4),
  ('অবণ্টিত', 'UNALLOCATED', NULL, 5)
) AS d("name", "kind", "split_percent", "sort")
WHERE NOT EXISTS (SELECT 1 FROM "savings_sector" s WHERE s."ledger_id" = l."id");
