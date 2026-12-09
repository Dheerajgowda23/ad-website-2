-- Complete ADA offline application format fields:
-- college contact number (item 7), reference letter issuer (item 13/18),
-- and enclosed copy of latest Aadhaar card (item 18).

-- AlterEnum
ALTER TYPE "DocumentKind" ADD VALUE IF NOT EXISTS 'AADHAAR_CARD';

-- AlterTable
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "college_phone" TEXT;
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "reference_issued_by" TEXT;
