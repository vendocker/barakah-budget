-- Plan 07 decisions 1 and 3. Preserve existing entries and the original retry key.
ALTER TABLE "expense" ADD COLUMN "original_plan_item_id" UUID;
UPDATE "expense" SET "original_plan_item_id" = "plan_item_id" WHERE "plan_item_id" IS NOT NULL;

ALTER TABLE "transfer"
  DROP CONSTRAINT "transfer_from_ledger_id_fkey",
  DROP CONSTRAINT "transfer_to_ledger_id_fkey",
  ALTER COLUMN "from_ledger_id" DROP NOT NULL,
  ALTER COLUMN "to_ledger_id" DROP NOT NULL,
  ADD CONSTRAINT "transfer_from_ledger_id_fkey" FOREIGN KEY ("from_ledger_id") REFERENCES "ledger"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "transfer_to_ledger_id_fkey" FOREIGN KEY ("to_ledger_id") REFERENCES "ledger"("id") ON DELETE SET NULL ON UPDATE CASCADE;
