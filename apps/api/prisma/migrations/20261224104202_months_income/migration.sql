-- CreateEnum
CREATE TYPE "IncomeKind" AS ENUM ('EXACT', 'AVERAGE');

-- CreateTable
CREATE TABLE "month" (
    "ledger_id" UUID NOT NULL,
    "month" DATE NOT NULL,
    "saving_goal_minor" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "month_pkey" PRIMARY KEY ("ledger_id","month")
);

-- CreateTable
CREATE TABLE "income_line" (
    "id" UUID NOT NULL,
    "ledger_id" UUID NOT NULL,
    "month" DATE NOT NULL,
    "label" TEXT NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "kind" "IncomeKind" NOT NULL,

    CONSTRAINT "income_line_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "income_line_ledger_id_month_idx" ON "income_line"("ledger_id", "month");

-- AddForeignKey
ALTER TABLE "month" ADD CONSTRAINT "month_ledger_id_fkey" FOREIGN KEY ("ledger_id") REFERENCES "ledger"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "income_line" ADD CONSTRAINT "income_line_ledger_id_fkey" FOREIGN KEY ("ledger_id") REFERENCES "ledger"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- From dev-taki 0002_budget.sql: a month is its first day, and goals and amounts are never negative.
ALTER TABLE "month" ADD CONSTRAINT "month_first_day" CHECK (EXTRACT(DAY FROM "month") = 1);
ALTER TABLE "month" ADD CONSTRAINT "month_saving_goal" CHECK ("saving_goal_minor" >= 0);
ALTER TABLE "income_line" ADD CONSTRAINT "income_line_first_day" CHECK (EXTRACT(DAY FROM "month") = 1);
ALTER TABLE "income_line" ADD CONSTRAINT "income_line_amount" CHECK ("amount_minor" >= 0);
