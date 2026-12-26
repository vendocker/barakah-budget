CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'BKASH', 'NAGAD', 'BANK', 'CARD');

CREATE TABLE "expense" (
    "id" UUID NOT NULL,
    "ledger_id" UUID NOT NULL,
    "spent_on" DATE NOT NULL,
    "name" TEXT NOT NULL,
    "item_key" TEXT NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "payment_method" "PaymentMethod" NOT NULL,
    "plan_item_id" UUID,
    "tier" "Tier" NOT NULL,
    "created_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expense_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "expense_ledger_id_fkey" FOREIGN KEY ("ledger_id") REFERENCES "ledger"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "expense_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "expense_amount_positive" CHECK ("amount_minor" > 0)
);

-- dev-taki 0002_budget.sql: composite plan item ownership with only the optional id cleared on delete.
ALTER TABLE "expense" ADD CONSTRAINT "expense_plan_item_ledger_fkey"
    FOREIGN KEY ("plan_item_id", "ledger_id")
    REFERENCES "plan_item"("id", "ledger_id")
    ON DELETE SET NULL ("plan_item_id") ON UPDATE CASCADE;

CREATE INDEX "expense_ledger_id_spent_on_idx" ON "expense"("ledger_id", "spent_on");
CREATE INDEX "expense_created_by_idx" ON "expense"("created_by");

CREATE TABLE "transfer" (
    "id" UUID NOT NULL,
    "from_ledger_id" UUID NOT NULL,
    "to_ledger_id" UUID NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "transferred_on" DATE NOT NULL,
    "created_by" UUID,

    CONSTRAINT "transfer_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "transfer_from_ledger_id_fkey" FOREIGN KEY ("from_ledger_id") REFERENCES "ledger"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transfer_to_ledger_id_fkey" FOREIGN KEY ("to_ledger_id") REFERENCES "ledger"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transfer_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "transfer_amount_positive" CHECK ("amount_minor" > 0),
    CONSTRAINT "transfer_different_ledgers" CHECK ("from_ledger_id" <> "to_ledger_id")
);

CREATE INDEX "transfer_from_ledger_id_transferred_on_idx" ON "transfer"("from_ledger_id", "transferred_on");
CREATE INDEX "transfer_to_ledger_id_transferred_on_idx" ON "transfer"("to_ledger_id", "transferred_on");
CREATE INDEX "transfer_created_by_idx" ON "transfer"("created_by");
