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
 * Admin & HR receipt register: a college letter received by post for a student
 * with no ADA employee referrer becomes a POSTAL code and an ADA/INT/P/ number.
 */

const ownerUrl = process.env.MIGRATION_DATABASE_URL;
const publicUrl = process.env.DATABASE_URL_PUBLIC;
const internalUrl = process.env.DATABASE_URL_INTERNAL;
if (!ownerUrl || !publicUrl || !internalUrl) throw new Error('Database URLs are required for receipt register tests');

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
const studentEmail = `postal-${suffix}@college.edu.in`;
const year = new Date().getFullYear();

let createdAdaLabId: string | null = null;
let userIds: string[] = [];
let adminAgent: ReturnType<typeof request.agent>;
let sponsorAgent: ReturnType<typeof request.agent>;
let issuedCode = '';
let receiptNo = '';

const login = async (email: string, secret: string) => {
  const agent = request.agent(internalApp);
  const otp = await agent.post('/api/staff/auth/email/request').send({ email }).expect(202);
  await agent
    .post('/api/staff/auth/otp/verify')
    .send({ challengeId: otp.body.challengeId, code: otp.body.devCode })
    .expect(200);
  return agent;
};

beforeAll(async () => {
  // Receipt codes are issued under the ADA lab; create it only if this DB has no seed.
  if (!(await owner.lab.findFirst({ where: { code: 'ADA' } }))) {
    createdAdaLabId = (await owner.lab.create({ data: { code: 'ADA', name: 'Aeronautical Development Agency', type: 'ADA' } })).id;
  }

  const adminSecret = generateTotpSecret();
  const sponsorSecret = generateTotpSecret();
  const admin = await owner.user.create({
    data: { email: `rr-admin-${suffix}@ada.gov.in`, name: 'RR Admin', role: 'ADMIN_HR', totpSecret: adminSecret, totpEnrolledAt: new Date() },
  });
  const sponsor = await owner.user.create({
    data: { email: `rr-sponsor-${suffix}@ada.gov.in`, name: 'RR Sponsor', role: 'SPONSOR', totpSecret: sponsorSecret, totpEnrolledAt: new Date() },
  });
  userIds = [admin.id, sponsor.id];

  adminAgent = await login(admin.email, adminSecret);
  sponsorAgent = await login(sponsor.email, sponsorSecret);
});

afterAll(async () => {
  const codes = await owner.referralCode.findMany({ where: { issuedBy: { in: userIds } }, select: { id: true, usedByApplicationId: true } });
  const appIds = codes.map((c) => c.usedByApplicationId).filter((id): id is string => Boolean(id));
  const apps = await owner.application.findMany({ where: { id: { in: appIds } }, select: { studentId: true } });

  await owner.receiptEntry.deleteMany({ where: { referralCodeId: { in: codes.map((c) => c.id) } } });
  await owner.notification.deleteMany({ where: { OR: [{ applicationId: { in: appIds } }, { to: studentEmail }] } });
  await owner.document.deleteMany({ where: { applicationId: { in: appIds } } });
  await owner.applicationRevision.deleteMany({ where: { applicationId: { in: appIds } } });
  await owner.referralCode.updateMany({ where: { id: { in: codes.map((c) => c.id) } }, data: { usedByApplicationId: null } });
  await owner.application.deleteMany({ where: { id: { in: appIds } } });
  await owner.student.deleteMany({ where: { id: { in: apps.map((a) => a.studentId) } } });
  await owner.referralCode.deleteMany({ where: { id: { in: codes.map((c) => c.id) } } });
  await owner.sponsor.deleteMany({ where: { userId: { in: userIds } } });
  await owner.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
  await owner.user.deleteMany({ where: { id: { in: userIds } } });
  if (createdAdaLabId) await owner.lab.delete({ where: { id: createdAdaLabId } });

  await owner.$disconnect();
  await publicDb.$disconnect();
  await internalDb.$disconnect();
});

const receipt = {
  receivedOn: `${year}-01-10`,
  collegeName: 'RV College of Engineering',
  letterRefNo: 'RVCE/AE/2026/114',
  letterDate: `${year}-01-05`,
  studentName: 'Postal Student',
  studentEmail,
  level: 'UG',
};

describe('Admin & HR receipt register', () => {
  it('is closed to anyone without receipt:register', async () => {
    await sponsorAgent.post('/api/staff/referrals/receipts').send(receipt).expect(403);
    await sponsorAgent.get('/api/staff/referrals/receipts').expect(403);
  });

  it('rejects an incomplete entry', async () => {
    const res = await adminAgent.post('/api/staff/referrals/receipts').send({ ...receipt, letterRefNo: '' });
    expect(res.status).toBe(400);
  });

  it('records the letter and issues a POSTAL code without touching any quota', async () => {
    const res = await adminAgent.post('/api/staff/referrals/receipts').send(receipt).expect(200);
    issuedCode = res.body.code;
    receiptNo = res.body.receiptNo;
    expect(receiptNo).toMatch(new RegExp(`^ADA/RR/${year}/\\d{4}$`));
    expect(issuedCode).toMatch(/^ADA-\d{2}-/);

    const code = await owner.referralCode.findFirst({ where: { issuedBy: userIds[0] }, include: { sponsor: true } });
    expect(code?.entryChannel).toBe('POSTAL');
    expect(code?.sponsor.quotaUsed).toBe(0);

    const queued = await owner.notification.findFirst({ where: { to: studentEmail } });
    expect(queued?.template).toContain(receiptNo);
  });

  it('lets the student apply and numbers the application ADA/INT/P/', async () => {
    const student = request.agent(publicApp);
    const redeem = await student.post('/api/public/auth/redeem').send({ code: issuedCode }).expect(200);
    expect(redeem.body.referral.sponsorName).toContain('Admin & HR');

    const otp = await student
      .post('/api/public/auth/otp/request')
      .send({ referralToken: redeem.body.referralToken, email: studentEmail })
      .expect(202);
    await student.post('/api/public/auth/otp/verify').send({ challengeId: otp.body.challengeId, code: otp.body.devCode }).expect(200);

    await student
      .post('/api/public/application/documents')
      .send({
        kind: 'COLLEGE_LETTER',
        fileName: 'college_letter.pdf',
        mime: 'application/pdf',
        size: 1024,
        contentBase64: Buffer.from('%PDF-1.4\nPDF_POSTAL_LETTER').toString('base64'),
      })
      .expect(201);

    // Enclosed checklist documents (photo JPG, marksheet + college ID PDF)
    await student
      .post('/api/public/application/documents')
      .send({
        kind: 'PHOTO',
        fileName: 'photo.jpg',
        mime: 'image/jpeg',
        size: 1024,
        contentBase64: Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString('base64'),
      })
      .expect(201);
    await student
      .post('/api/public/application/documents')
      .send({
        kind: 'MARKSHEET',
        fileName: 'marksheet.pdf',
        mime: 'application/pdf',
        size: 1024,
        contentBase64: Buffer.from('%PDF-1.4\nmarksheet\n%%EOF').toString('base64'),
      })
      .expect(201);
    await student
      .post('/api/public/application/documents')
      .send({
        kind: 'COLLEGE_ID_CARD',
        fileName: 'college-id.pdf',
        mime: 'application/pdf',
        size: 1024,
        contentBase64: Buffer.from('%PDF-1.4\ncollege id\n%%EOF').toString('base64'),
      })
      .expect(201);
    await student
      .post('/api/public/application/documents')
      .send({
        kind: 'AADHAAR_CARD',
        fileName: 'aadhaar.pdf',
        mime: 'application/pdf',
        size: 1024,
        contentBase64: Buffer.from('%PDF-1.4\naadhaar\n%%EOF').toString('base64'),
      })
      .expect(201);

    const form = {
      fullName: 'Postal Student',
      dob: '2003-02-02',
      fatherName: 'Postal Parent',
      gender: 'Male',
      nationality: 'Indian',
      aadhaarFirst2: '48',
      aadhaarLast4: String(1000 + Math.floor(Math.random() * 9000)),
      phone: '9876543212',
      permanentAddress: '12 MG Road, Bengaluru',
      localAddress: '12 MG Road, Bengaluru',
      collegeName: 'RV College of Engineering',
      universityName: 'Visvesvaraya Technological University',
      rollNumber: `1RV21AE${suffix.slice(0, 3)}`,
      collegeAddress: 'Mysuru Road, Bengaluru 560059',
      collegePhone: '080-26622130',
      category: 'GENERAL',
      discipline: 'Aeronautical Engineering',
      branchCode: 'AE01',
      degree: 'B.Tech',
      semester: '6th',
      yearOfStudy: '3rd Year',
      cgpa: 8.4,
      durationWeeks: 16,
      startDate: '2026-06-01',
      endDate: '2026-09-20',
      topic: 'Flight control law verification',
      synopsis: 'Verification of a simplified pitch-axis control law in simulation.',
      declarationSigned: true,
    };

    // 30 weeks is outside the undergraduate band (12-20 weeks): refused on the server.
    const tooLong = await student.post('/api/public/application/submit').send({ ...form, durationWeeks: 30, endDate: '2026-12-28' });
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.error.code).toBe('DURATION_NOT_PERMITTED');

    const submit = await student.post('/api/public/application/submit').send(form);
    expect(submit.status, JSON.stringify(submit.body)).toBe(200);
    expect(submit.body.applicationNo).toMatch(new RegExp(`^ADA/INT/P/\\d{4}/\\d{4}$`));
  });

  it('shows the entry in the register with the application it produced', async () => {
    const res = await adminAgent.get('/api/staff/referrals/receipts').expect(200);
    const row = res.body.receipts.find((r: { receiptNo: string }) => r.receiptNo === receiptNo);
    expect(row.codeState).toBe('USED');
    expect(row.application.applicationNo).toMatch(/^ADA\/INT\/P\//);
  });

  it('lets Admin & HR revoke an unused receipt code, which then cannot be redeemed', async () => {
    const issued = await adminAgent
      .post('/api/staff/referrals/receipts')
      .send({ ...receipt, studentName: 'Revoked Student', studentEmail: `revoked-${suffix}@college.edu.in` })
      .expect(200);
    const list = await adminAgent.get('/api/staff/referrals/receipts').expect(200);
    const row = list.body.receipts.find((r: { receiptNo: string }) => r.receiptNo === issued.body.receiptNo);

    await adminAgent.post(`/api/staff/referrals/receipts/${row.codeId}/revoke`).send({}).expect(200);

    const after = await adminAgent.get('/api/staff/referrals/receipts').expect(200);
    expect(after.body.receipts.find((r: { codeId: string }) => r.codeId === row.codeId).codeState).toBe('REVOKED');
    const redeem = await request(publicApp).post('/api/public/auth/redeem').send({ code: issued.body.code });
    expect(redeem.status).toBeGreaterThanOrEqual(400);
  });

  it('does not let the receipt route revoke an employee referral code', async () => {
    await sponsorAgent
      .post('/api/staff/referrals')
      .send({ level: 'UG', studentName: 'Employee Referral', studentEmail: `emp-${suffix}@college.edu.in` })
      .expect(200);
    const code = await owner.referralCode.findFirst({ where: { issuedBy: userIds[1], entryChannel: 'REFERRED' } });
    const res = await adminAgent.post(`/api/staff/referrals/receipts/${code!.id}/revoke`).send({});
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('NOT_A_RECEIPT_CODE');
  });
});
