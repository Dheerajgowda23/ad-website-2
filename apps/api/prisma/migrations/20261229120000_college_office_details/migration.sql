-- College office and faculty-coordinator details. These are the rows the
-- recommendation letter leaves blank (Principal name, affiliation No, AICTE
-- permanent code, DTE code, college email and fax, faculty coordinator).
-- The student supplies them from the college office, so the pre-filled letter
-- is complete before the college signs it.

ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "college_email" TEXT;
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "college_fax" TEXT;
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "principal_name" TEXT;
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "affiliation_no" TEXT;
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "aicte_code" TEXT;
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "dte_code" TEXT;
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "faculty_name" TEXT;
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "faculty_designation" TEXT;
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "faculty_department" TEXT;
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "faculty_email" TEXT;
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "faculty_phone" TEXT;
