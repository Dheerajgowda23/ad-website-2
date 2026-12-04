-- Admin & HR receipt register (Annexure IV, item 1). A college recommendation
-- letter received for a student with no ADA employee referrer is entered here,
-- and Admin & HR issues a POSTAL referral code so the student uses the same
-- online form. Applications from these codes are numbered ADA/INT/P/<year>/<n>.

ALTER TABLE "referral_codes"
  ADD COLUMN IF NOT EXISTS "entry_channel" "EntryChannel" NOT NULL DEFAULT 'REFERRED';

CREATE TABLE "receipt_register" (
    "id" TEXT NOT NULL,
    "receipt_no" TEXT NOT NULL,
    "received_on" DATE NOT NULL,
    "college_name" TEXT NOT NULL,
    "letter_ref_no" TEXT NOT NULL,
    "letter_date" DATE,
    "student_name" TEXT NOT NULL,
    "student_email" TEXT NOT NULL,
    "level" "Level" NOT NULL,
    "remarks" TEXT,
    "referral_code_id" TEXT NOT NULL,
    "recorded_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "receipt_register_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "receipt_register_receipt_no_key" ON "receipt_register"("receipt_no");
CREATE UNIQUE INDEX "receipt_register_referral_code_id_key" ON "receipt_register"("referral_code_id");
CREATE INDEX "receipt_register_received_on_idx" ON "receipt_register"("received_on");

ALTER TABLE "receipt_register"
  ADD CONSTRAINT "receipt_register_referral_code_id_fkey"
  FOREIGN KEY ("referral_code_id") REFERENCES "referral_codes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Explicit grant, as in the init migration. The public zone never reads the register.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'portal_internal') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON "receipt_register" TO portal_internal;
  END IF;
END
$$;
