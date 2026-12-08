-- Student application form, as per the ADA offline format:
-- Aadhaar first-2 + last-4 only, achievements (item 12), and the enclosed
-- checklist documents (marksheet, college ID card).

-- AlterEnum
ALTER TYPE "DocumentKind" ADD VALUE 'MARKSHEET';
ALTER TYPE "DocumentKind" ADD VALUE 'COLLEGE_ID_CARD';

-- AlterTable
ALTER TABLE "students" ADD COLUMN "aadhaar_first2" TEXT;
ALTER TABLE "applications" ADD COLUMN "achievements" TEXT;
