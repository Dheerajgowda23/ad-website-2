/**
 * Bootstrap a real install (no demo seed): create the ADA lab row and the first
 * Admin & HR account. That person signs in at the staff portal; on first sign-in
 * the portal enrols their authenticator app. Everyone else is then created from
 * the Staff & Access tab.
 *
 *   npm run create-admin -w @ada/api -- <email@ada.gov.in> "<Full Name>" [EMPLOYEE_CODE]
 */
import { PrismaClient } from '@prisma/client';
import { emailSchema } from '@ada/shared';
import { writeAudit } from '../lib/audit.js';

const url = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
if (!url) throw new Error('MIGRATION_DATABASE_URL is not set (is .env loaded?)');
const prisma = new PrismaClient({ datasources: { db: { url } } });

const [rawEmail = '', name = '', employeeCode] = process.argv.slice(2);

const main = async (): Promise<void> => {
  const email = emailSchema.safeParse(rawEmail.trim().toLowerCase());
  if (!email.success || !email.data.endsWith('@ada.gov.in') || name.trim().length < 2) {
    console.error('Usage: npm run create-admin -w @ada/api -- <email@ada.gov.in> "<Full Name>" [EMPLOYEE_CODE]');
    process.exitCode = 1;
    return;
  }

  // Referral and receipt-register codes are issued under the ADA lab.
  await prisma.lab.upsert({
    where: { code: 'ADA' },
    update: {},
    create: { code: 'ADA', name: 'Aeronautical Development Agency', type: 'ADA' },
  });

  const existing = await prisma.user.findUnique({ where: { email: email.data } });
  if (existing) {
    console.error(`An account for ${email.data} already exists (role ${existing.role}). Nothing changed.`);
    process.exitCode = 1;
    return;
  }

  const user = await prisma.user.create({
    data: { email: email.data, name: name.trim(), role: 'ADMIN_HR', employeeCode: employeeCode?.trim() || null },
  });
  await writeAudit(prisma, {
    actorRole: 'ADMIN_HR',
    action: 'BOOTSTRAP_ADMIN_CREATED',
    entity: 'user',
    entityId: user.id,
    after: { email: user.email, role: user.role },
    ip: null,
    zone: 'internal',
  });

  console.log(`Created Admin & HR account ${user.email}. Sign in at the staff portal; the authenticator is set up on first sign-in.`);
};

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
