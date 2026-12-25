-- CreateTable
CREATE TABLE "month_close" (
    "ledger_id" UUID NOT NULL,
    "month" DATE NOT NULL,
    "closed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closed_by" UUID,

    CONSTRAINT "month_close_pkey" PRIMARY KEY ("ledger_id","month")
);

-- CreateIndex
CREATE INDEX "month_close_closed_by_idx" ON "month_close"("closed_by");

-- AddForeignKey
ALTER TABLE "month_close" ADD CONSTRAINT "month_close_ledger_id_fkey" FOREIGN KEY ("ledger_id") REFERENCES "ledger"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "month_close" ADD CONSTRAINT "month_close_closed_by_fkey" FOREIGN KEY ("closed_by") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- From dev-taki 0004_savings.sql: a month is its first day.
ALTER TABLE "month_close" ADD CONSTRAINT "month_close_first_day" CHECK (EXTRACT(DAY FROM "month") = 1);
