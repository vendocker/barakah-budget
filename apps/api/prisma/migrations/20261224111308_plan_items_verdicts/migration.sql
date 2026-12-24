-- CreateEnum
CREATE TYPE "Tier" AS ENUM ('NECESSITY', 'NEED', 'WANT');

-- CreateTable
CREATE TABLE "verdict" (
    "ledger_id" UUID NOT NULL,
    "item_key" TEXT NOT NULL,
    "tier" "Tier" NOT NULL,
    "answers" JSONB NOT NULL DEFAULT '{}',
    "override_reason" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verdict_pkey" PRIMARY KEY ("ledger_id","item_key")
);

-- CreateTable
CREATE TABLE "plan_item" (
    "id" UUID NOT NULL,
    "ledger_id" UUID NOT NULL,
    "month" DATE NOT NULL,
    "name" TEXT NOT NULL,
    "item_key" TEXT NOT NULL,
    "quantity" DECIMAL(65,30) NOT NULL,
    "unit_price_minor" BIGINT NOT NULL,
    "tier" "Tier" NOT NULL,
    "excess" BOOLEAN NOT NULL DEFAULT false,
    "created_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "plan_item_ledger_id_month_idx" ON "plan_item"("ledger_id", "month");

-- CreateIndex
CREATE INDEX "plan_item_created_by_idx" ON "plan_item"("created_by");

-- CreateIndex
CREATE UNIQUE INDEX "plan_item_id_ledger_id_key" ON "plan_item"("id", "ledger_id");

-- AddForeignKey
ALTER TABLE "verdict" ADD CONSTRAINT "verdict_ledger_id_fkey" FOREIGN KEY ("ledger_id") REFERENCES "ledger"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_item" ADD CONSTRAINT "plan_item_ledger_id_fkey" FOREIGN KEY ("ledger_id") REFERENCES "ledger"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_item" ADD CONSTRAINT "plan_item_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- From dev-taki 0002_budget.sql: a month is its first day, a quantity is more than zero and a price
-- is never negative.
ALTER TABLE "plan_item" ADD CONSTRAINT "plan_item_first_day" CHECK (EXTRACT(DAY FROM "month") = 1);
ALTER TABLE "plan_item" ADD CONSTRAINT "plan_item_quantity" CHECK ("quantity" > 0);
ALTER TABLE "plan_item" ADD CONSTRAINT "plan_item_unit_price" CHECK ("unit_price_minor" >= 0);
