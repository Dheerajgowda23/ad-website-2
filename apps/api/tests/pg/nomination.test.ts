import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { loadEnv, type Env } from '../../src/config/env.js';
import { createApp } from '../../src/app.js';
import { pgSessionStore } from '../../src/lib/session.js';
import { memoryFlagStore } from '../../src/store/flags.js';
import { generateTotpSecret } from '../../src/lib/crypto.js';
import { totpAt } from '../../src/lib/totp.js';

/**
 * Admin & HR nomination: a DRDO employee who has no portal login asks HR to
 * issue the referral. The code belongs to the employee (lab prefix, annual
 * quota), never to the HR clerk who typed it.
 */

const ownerUrl = process.env.MIGRATION_DATABASE_URL;
const publicUrl = process.env.DATABASE_URL_PUBLIC;
const internalUrl = process.env.DATABASE_URL_INTERNAL;
if (!ownerUrl || !publicUrl || !internalUrl) throw new Error('Database URLs are required for nomination tests');

const envFor = (zone: 'public' | 'internal'): Env =>
  loadEnv({ ...process.env, ZONE: zone, PORTAL_ENV: 'test', ALLOW_DEV_OTP: 'true' } as NodeJS.ProcessEnv);
const publicEnv = envFor('public');
const internalEnv = envFor('internal');

const owner = new PrismaClient({ datasources: { db: { url: ownerUrl } } });
const publicDb = new PrismaClient({ datasources: { db: { url: publicUrl } } });
const internalDb = new PrismaClient({ datasources: { db: { url: internalUrl } } });

const publicApp = createApp({
  env: publicEnv,
  zone: 'public',
  sessionStore: pgSessionStore('public', publicUrl, publicEnv),
  prisma: publicDb,
  flagStore: memoryFlagStore(),
});
const internalApp = createApp({
  env: internalEnv,
  zone: 'internal',
  sessionStore: pgSessionStore('internal', internalUrl, internalEnv),
  prisma: internalDb,
  flagStore: memoryFlagStore(),
});

const suffix = randomUUID().slice(0, 8);
const year = new Date().getFullYear();
const studentEmail = `nominee-${suffix}@college.edu.in`;
const employeeEmail = `scientist-${suffix}@lrde.drdo.in`;
const studentEmails = [studentEmail];

let createdLabId: string | null = null;
let labId = '';
let userIds: string[] = [];
let adminAgent: ReturnType<typeof request.agent>;
let sponsorAgent: ReturnType<typeof request.agent>;
let firstCode = '';
let firstCodeId = '';
let waivedCodePlain = '';
let waivedStudentEmail = '';
let firstReceiptNo = '';

const login = async (email: string, secret: string) => {
  const agent = request.agent(internalApp);
  const otp = await agent.post('/api/staff/auth/email/request').send({ email }).expect(202);
  const verified = await agent
    .post('/api/staff/auth/otp/verify')
    .send({ challengeId: otp.body.challengeId, code: otp.body.devCode })
    .expect(200);
  await agent.post('/api/staff/auth/totp/verify').send({ pendingId: verified.body.pendingId, code: totpAt(secret) }).expect(200);
  return agent;
};

const nomination = (overrides: Record<string, unknown> = {}) => ({
  receivedOn: `${year}-02-10`,
  employeeName: 'Dr. Nominee Employee',
  employeeEmail,
  employeeRef: `LRDE-${suffix}`,
  labId,
  studentName: 'Nominated Student',
  studentEmail,
  level: 'UG',
  remarks: 'Called at the counter; letter follows.',
  waiveQuota: false,
  ...overrides,
});

beforeAll(async () => {
  // A DRDO lab other than ADA. Create it only if this database has no seed.
  const lrde = await owner.lab.findFirst({ where: { code: 'LRDE' } });
  if (lrde) labId = lrde.id;
  else {
    createdLabId = (await owner.lab.create({ data: { code: 'LRDE', name: 'Electronics & Radar Development Establishment', type: 'DRDO_OTHER' } })).id;
    labId = createdLabId;
  }

  const adminSecret = generateTotpSecret();
  const sponsorSecret = generateTotpSecret();
  const admin = await owner.user.create({
    data: { email: `nom-admin-${suffix}@ada.gov.in`, name: 'Nomination Admin', role: 'ADMIN_HR', totpSecret: adminSecret, totpEnrolledAt: new Date() },
  });
  const sponsor = await owner.user.create({
    data: { email: `nom-sponsor-${suffix}@ada.gov.in`, name: 'Nomination Sponsor', role: 'SPONSOR', totpSecret: sponsorSecret, totpEnrolledAt: new Date() },
  });
  userIds = [admin.id, sponsor.id];

  adminAgent = await login(admin.email, adminSecret);
  sponsorAgent = await login(sponsor.email, sponsorSecret);
});

afterAll(async () => {
  const codes = await owner.referralCode.findMany({ where: { issuedBy: { in: userIds } }, select: { id: true, usedByApplicationId: true } });
  const codeIds = codes.map((c) => c.id);
  const appIds = codes.map((c) => c.usedByApplicationId).filter((id): id is string => Boolean(id));
  const apps = await owner.application.findMany({ where: { id: { in: appIds } }, select: { studentId: true } });
  await owner.receiptEntry.deleteMany({ where: { referralCodeId: { in: codeIds } } });
  await owner.notification.deleteMany({ where: { OR: [{ applicationId: { in: appIds } }, { to: { in: [...studentEmails, employeeEmail] } }] } });
  await owner.document.deleteMany({ where: { applicationId: { in: appIds } } });
  await owner.applicationRevision.deleteMany({ where: { applicationId: { in: appIds } } });
  await owner.referralCode.updateMany({ where: { id: { in: codeIds } }, data: { usedByApplicationId: null } });
  await owner.application.deleteMany({ where: { id: { in: appIds } } });
  await owner.student.deleteMany({ where: { id: { in: apps.map((a) => a.studentId) } } });
  await owner.referralCode.deleteMany({ where: { id: { in: codeIds } } });
  await owner.sponsor.deleteMany({ where: { officialEmail: employeeEmail } });
  await owner.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
  await owner.user.deleteMany({ where: { id: { in: userIds } } });
  if (createdLabId) await owner.lab.delete({ where: { id: createdLabId } });

  await owner.$disconnect();
  await publicDb.$disconnect();
  await internalDb.$disconnect();
});

describe('Admin & HR nomination', () => {
  it('is closed to anyone without receipt:register', async () => {
    await sponsorAgent.post('/api/staff/referrals/nominations').send(nomination()).expect(403);
  });

  it('rejects a waiver with no reason and a student equal to the employee', async () => {
    const noReason = await adminAgent.post('/api/staff/referrals/nominations').send(nomination({ waiveQuota: true }));
    expect(noReason.status).toBe(400);

    const sameEmail = await adminAgent.get('/api/staff/referrals/receipts'); // warm the session
    expect(sameEmail.status).toBe(200);
    const clash = await adminAgent.post('/api/staff/referrals/nominations').send(nomination({ studentEmail: employeeEmail }));
    expect(clash.status).toBe(400);
  });

  it('records the nomination against the employee, with both emails queued', async () => {
    const res = await adminAgent.post('/api/staff/referrals/nominations').send(nomination()).expect(200);
    firstCode = res.body.code;
    firstReceiptNo = res.body.receiptNo;
    expect(res.body.receiptNo).toMatch(new RegExp(`^ADA/RR/${year}/\\d{4}$`));
    expect(firstCode).toMatch(new RegExp(`^LRDE-\\d{2}-`));
    expect(res.body.sponsorName).toBe('Dr. Nominee Employee');
    expect(res.body.quotaRemaining).toBe(2);

    const code = await owner.referralCode.findFirst({ where: { sponsor: { officialEmail: employeeEmail } }, include: { sponsor: true, receipt: true } });
    expect(code?.entryChannel).toBe('NOMINATED');
    expect(code?.issuedBy).toBe(userIds[0]);
    expect(code?.quotaCounted).toBe(true);
    expect(code?.sponsor.verificationStatus).toBe('VERIFIED');
    expect(code?.sponsor.quotaUsed).toBe(1);
    expect(code?.receipt?.kind).toBe('NOMINATION');
    expect(code?.receipt?.sponsorId).toBe(code?.sponsorId);
    firstCodeId = code!.id;

    const toStudent = await owner.notification.findFirst({ where: { to: studentEmail } });
    const toEmployee = await owner.notification.findFirst({ where: { to: employeeEmail } });
    expect(toStudent?.template).toContain('NOMINATION_INVITE');
    expect(toEmployee?.template).toContain('NOMINATION_RECORDED');
  });

  it('shows the employee in the register', async () => {
    const res = await adminAgent.get('/api/staff/referrals/receipts').expect(200);
    const row = res.body.receipts.find((r: { receiptNo: string }) => r.receiptNo === firstReceiptNo);
    expect(row.kind).toBe('NOMINATION');
    expect(row.sponsor.officialEmail).toBe(employeeEmail);
    expect(row.sponsor.lab.code).toBe('LRDE');
  });

  it('lets the student redeem under the employee, not Admin & HR', async () => {
    const res = await request(publicApp).post('/api/public/auth/redeem').send({ code: firstCode }).expect(200);
    expect(res.body.referral.sponsorName).toBe('Dr. Nominee Employee');
    expect(res.body.referral.labCode).toBe('LRDE');
  });

  it('refuses a second live code for the same student', async () => {
    const res = await adminAgent.post('/api/staff/referrals/nominations').send(nomination({ studentName: 'Nominated Student' }));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ACTIVE_CODE_EXISTS');
  });

  it('enforces the annual quota and lets a reasoned waiver exceed it', async () => {
    for (const n of [1, 2]) {
      const email = `nominee-${n}-${suffix}@college.edu.in`;
      studentEmails.push(email);
      await adminAgent
        .post('/api/staff/referrals/nominations')
        .send(nomination({ studentName: `Student ${n}`, studentEmail: email }))
        .expect(200);
    }

    const fourthEmail = `nominee-4-${suffix}@college.edu.in`;
    studentEmails.push(fourthEmail);
    const refused = await adminAgent
      .post('/api/staff/referrals/nominations')
      .send(nomination({ studentName: 'Student 4', studentEmail: fourthEmail }));
    expect(refused.status).toBe(403);
    expect(refused.body.error.code).toBe('QUOTA_EXCEEDED');

    const waived = await adminAgent
      .post('/api/staff/referrals/nominations')
      .send(
        nomination({
          studentName: 'Student 4',
          studentEmail: fourthEmail,
          waiveQuota: true,
          waiverReason: 'Director approved a strategic project nomination.',
        }),
      )
      .expect(200);
    waivedCodePlain = waived.body.code;
    waivedStudentEmail = fourthEmail;
    expect(waived.body.quotaRemaining).toBe(0);

    const sponsor = await owner.sponsor.findFirst({ where: { officialEmail: employeeEmail } });
    expect(sponsor?.quotaUsed).toBe(3);
    const waivedCode = await owner.referralCode.findFirst({ where: { receipt: { studentEmail: fourthEmail } } });
    expect(waivedCode?.quotaCounted).toBe(false);
    const audit = await owner.auditLog.findFirst({ where: { action: 'NOMINATION_RECORDED', actorId: userIds[0] }, orderBy: { at: 'desc' } });
    expect(audit?.after).toMatchObject({ quotaWaived: true });
  });

  it('refunds the place when a counted nomination is revoked', async () => {
    await adminAgent.post(`/api/staff/referrals/receipts/${firstCodeId}/revoke`).send({ reason: 'Employee withdrew the nomination' }).expect(200);
    const sponsor = await owner.sponsor.findFirst({ where: { officialEmail: employeeEmail } });
    expect(sponsor?.quotaUsed).toBe(2);

    const reg = await adminAgent.get('/api/staff/referrals/receipts').expect(200);
    const row = reg.body.receipts.find((r: { codeId: string }) => r.codeId === firstCodeId);
    expect(row.codeState).toBe('REVOKED');
  });

  it('opens the application in the lab the referral code specifies', async () => {
    const student = request.agent(publicApp);
    const redeem = await student.post('/api/public/auth/redeem').send({ code: waivedCodePlain }).expect(200);
    expect(redeem.body.referral.labCode).toBe('LRDE');

    const otp = await student
      .post('/api/public/auth/otp/request')
      .send({ referralToken: redeem.body.referralToken, email: waivedStudentEmail })
      .expect(202);
    await student.post('/api/public/auth/otp/verify').send({ challengeId: otp.body.challengeId, code: otp.body.devCode }).expect(200);

    const mine = await student.get('/api/public/application').expect(200);
    expect(mine.body.application.lab.code).toBe('LRDE');
    expect(mine.body.application.sponsorName).toBe('Dr. Nominee Employee');
    expect(mine.body.application.level).toBe('UG');
  });
});
