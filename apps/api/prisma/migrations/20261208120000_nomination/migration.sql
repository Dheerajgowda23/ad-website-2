-- Admin & HR nomination: a DRDO employee who has no portal login asks HR to
-- issue the referral. The code is attributed to that employee's sponsor row.

-- AlterEnum
ALTER TYPE "EntryChannel" ADD VALUE 'NOMINATED';

-- CreateEnum
CREATE TYPE "ReceiptKind" AS ENUM ('POSTAL_LETTER', 'NOMINATION');

-- AlterTable
ALTER TABLE "receipt_register"
  ADD COLUMN "kind" "ReceiptKind" NOT NULL DEFAULT 'POSTAL_LETTER',
  ADD COLUMN "sponsor_id" TEXT,
  ALTER COLUMN "college_name" DROP NOT NULL,
  ALTER COLUMN "letter_ref_no" DROP NOT NULL;

-- AlterTable
ALTER TABLE "referral_codes" ADD COLUMN "quota_counted" BOOLEAN NOT NULL DEFAULT true;

-- Existing POSTAL codes never consumed quota.
UPDATE "referral_codes" SET "quota_counted" = false WHERE "entry_channel" = 'POSTAL';

-- CreateIndex
CREATE INDEX "receipt_register_sponsor_id_idx" ON "receipt_register"("sponsor_id");

-- AddForeignKey
ALTER TABLE "receipt_register" ADD CONSTRAINT "receipt_register_sponsor_id_fkey" FOREIGN KEY ("sponsor_id") REFERENCES "sponsors"("id") ON DELETE SET NULL ON UPDATE CASCADE;
