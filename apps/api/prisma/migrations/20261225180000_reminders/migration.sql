-- AlterTable
ALTER TABLE "user" ADD COLUMN     "reminderEmail" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "reminderPush" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "reminderTime" TEXT NOT NULL DEFAULT '21:00',
ADD COLUMN     "remindersEnabled" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "push_subscription" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reminder_log" (
    "user_id" UUID NOT NULL,
    "local_date" DATE NOT NULL,

    CONSTRAINT "reminder_log_pkey" PRIMARY KEY ("user_id","local_date")
);

-- CreateIndex
CREATE UNIQUE INDEX "push_subscription_endpoint_key" ON "push_subscription"("endpoint");

-- CreateIndex
CREATE INDEX "push_subscription_user_id_idx" ON "push_subscription"("user_id");

-- AddForeignKey
ALTER TABLE "push_subscription" ADD CONSTRAINT "push_subscription_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reminder_log" ADD CONSTRAINT "reminder_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- From dev-taki 0005_reminders.sql: five-minute steps up to 23:50. The last tick of a day is 23:55,
-- so a later time might never come due.
ALTER TABLE "user" ADD CONSTRAINT "user_reminder_time" CHECK (
  "reminderTime" ~ '^([01][0-9]|2[0-3]):[0-5][05]$' AND "reminderTime" COLLATE "C" <= '23:50'
);
