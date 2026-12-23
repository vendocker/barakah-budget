-- CreateTable
CREATE TABLE "household_invite" (
    "id" UUID NOT NULL,
    "household_id" UUID NOT NULL,
    "role" "HouseholdRole" NOT NULL,
    "token" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "accepted_by" UUID,

    CONSTRAINT "household_invite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "household_invite_token_key" ON "household_invite"("token");

-- CreateIndex
CREATE INDEX "household_invite_household_id_idx" ON "household_invite"("household_id");

-- CreateIndex
CREATE INDEX "household_invite_accepted_by_idx" ON "household_invite"("accepted_by");

-- AddForeignKey
ALTER TABLE "household_invite" ADD CONSTRAINT "household_invite_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "household"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "household_invite" ADD CONSTRAINT "household_invite_accepted_by_fkey" FOREIGN KEY ("accepted_by") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

