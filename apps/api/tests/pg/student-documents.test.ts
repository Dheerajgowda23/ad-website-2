import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { loadEnv, type Env } from '../../src/config/env.js';
import { createApp } from '../../src/app.js';
import { pgSessionStore } from '../../src/lib/session.js';
import { memoryFlagStore } from '../../src/store/flags.js';

/**
 * Student form rules from the ADA offline format: passport photo is a JPG,
 * every other enclosed document is a PDF (checked from the bytes), the
 * marksheet + college ID are required enclosures, the pre-filled letters are
 * only issued once the details they print are complete, and Aadhaar is
 * collected as first 2 + last 4 digits only.
 */

const ownerUrl = process.env.MIGRATION_DATABASE_URL;
const publicUrl = process.env.DATABASE_URL_PUBLIC;
const internalUrl = process.env.DATABASE_URL_INTERNAL;
if (!ownerUrl || !publicUrl || !internalUrl) throw new Error('Database URLs are required for student document tests');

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
const studentEmail = `docs-${suffix}@college.edu.in`;
const year = new Date().getFullYear();

let createdAdaLabId: string | null = null;
let userIds: string[] = [];
let student: ReturnType<typeof request.agent>;

const pdfBytes = Buffer.from('%PDF-1.4\ndocument\n%%EOF');
const jpgBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

const upload = (kind: string, fileName: string, mime: string, bytes: Buffer) =>
  student.post('/api/public/application/documents').send({
    kind,
    fileName,
    mime,
    size: bytes.length,
    contentBase64: bytes.toString('base64'),
  });

const fullForm = {
  fullName: 'Document Student',
  dob: '2003-03-03',
  fatherName: 'Document Parent',
  gender: 'Female',
  nationality: 'Indian',
  aadhaarFirst2: '48',
  aadhaarLast4: String(1000 + Math.floor(Math.random() * 9000)),
  phone: '9876543210',
  permanentAddress: '1 Test Road, Bengaluru',
  localAddress: '1 Test Road, Bengaluru',
  collegeName: 'RV College of Engineering',
  universityName: 'Visvesvaraya Technological University',
  rollNumber: `1RV21AE${suffix.slice(0, 3)}`,
  collegeAddress: 'Mysuru Road, Bengaluru 560059',
  collegePhone: '080-67178000',
  collegeEmail: 'principal@rvce.edu.in',
  collegeFax: '080-67178001',
  principalName: 'Dr. K. N. Subramanya',
  affiliationNo: 'VTU/AFF/1RV/2019',
  aicteCode: '1-67890123',
  dteCode: 'E005',
  facultyName: 'Dr. H. N. Vidyasagar',
  facultyDesignation: 'Associate Professor',
  facultyDepartment: 'Aerospace Engineering',
  facultyEmail: 'vidyasagar@rvce.edu.in',
  facultyPhone: '080-67178000',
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

beforeAll(async () => {
  if (!(await owner.lab.findFirst({ where: { code: 'ADA' } }))) {
    createdAdaLabId = (await owner.lab.create({ data: { code: 'ADA', name: 'Aeronautical Development Agency', type: 'ADA' } })).id;
  }
  const sponsor = await owner.user.create({
    data: { email: `docs-sponsor-${suffix}@ada.gov.in`, name: 'Docs Sponsor', role: 'SPONSOR' },
  });
  userIds = [sponsor.id];

  const sponsorAgent = request.agent(internalApp);
  const otp = await sponsorAgent.post('/api/staff/auth/email/request').send({ email: sponsor.email }).expect(202);
  await sponsorAgent
    .post('/api/staff/auth/otp/verify')
    .send({ challengeId: otp.body.challengeId, code: otp.body.devCode })
    .expect(200);

  const issued = await sponsorAgent
    .post('/api/staff/referrals')
    .send({ level: 'UG', studentName: 'Document Student', studentEmail })
    .expect(200);

  student = request.agent(publicApp);
  const redeem = await student.post('/api/public/auth/redeem').send({ code: issued.body.code }).expect(200);
  const studentOtp = await student
    .post('/api/public/auth/otp/request')
    .send({ referralToken: redeem.body.referralToken, email: studentEmail })
    .expect(202);
  await student.post('/api/public/auth/otp/verify').send({ challengeId: studentOtp.body.challengeId, code: studentOtp.body.devCode }).expect(200);
});

afterAll(async () => {
  const codes = await owner.referralCode.findMany({ where: { issuedBy: { in: userIds } }, select: { id: true, usedByApplicationId: true } });
  const appIds = codes.map((c) => c.usedByApplicationId).filter((id): id is string => Boolean(id));
  const apps = await owner.application.findMany({ where: { id: { in: appIds } }, select: { studentId: true } });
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

describe('Student form: formats, enclosures, templates, Aadhaar', () => {
  it('issues no letter while the details it prints are missing', async () => {
    const res = await student.get('/api/public/application/documents/recommendation-template');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('TEMPLATE_DETAILS_INCOMPLETE');
  });

  it('names the college-office fields the letter cannot print without', async () => {
    await student
      .put('/api/public/application/draft')
      .send({ ...fullForm, principalName: null, aicteCode: null, facultyName: null })
      .expect(200);
    const res = await student.get('/api/public/application/documents/recommendation-template');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('Principal / HOD name');
    expect(res.body.error.message).toContain('AICTE permanent code');
    expect(res.body.error.message).toContain('faculty coordinator name');
  });

  it('rejects a PDF as the photo and a JPG as the college letter', async () => {
    const photo = await upload('PHOTO', 'photo.pdf', 'application/pdf', pdfBytes);
    expect(photo.status).toBe(400);
    expect(photo.body.error.code).toBe('DOCUMENT_FORMAT_NOT_ALLOWED');

    const letter = await upload('COLLEGE_LETTER', 'letter.jpg', 'image/jpeg', jpgBytes);
    expect(letter.status).toBe(400);
    expect(letter.body.error.code).toBe('DOCUMENT_FORMAT_NOT_ALLOWED');
  });

  it('refuses submission with only the letter uploaded', async () => {
    await upload('COLLEGE_LETTER', 'letter.pdf', 'application/pdf', pdfBytes).expect(201);
    const res = await student.post('/api/public/application/submit').send(fullForm);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('DOCUMENTS_REQUIRED');
    expect(res.body.error.message).toContain('passport-size photo');
  });

  it('stores only Aadhaar first-2 + last-4 and shows them masked', async () => {
    await student.put('/api/public/application/draft').send(fullForm).expect(200);
    const mine = await student.get('/api/public/application').expect(200);
    expect(mine.body.application.student.aadhaarFirst2).toBe('48');
    expect(mine.body.application.student.aadhaarMasked).toMatch(new RegExp(`^48XXXXXX${fullForm.aadhaarLast4}$`));
  });

  it('issues all three letters once the details are complete', async () => {
    for (const path of ['recommendation-template', 'covering-letter-template', 'undertaking-template']) {
      const res = await student.get(`/api/public/application/documents/${path}`);
      expect(res.status, path).toBe(200);
      expect(res.headers['content-type']).toContain('application/pdf');
      expect(Buffer.from(res.body).subarray(0, 5).toString('ascii')).toBe('%PDF-');
    }
  });

  it('previews the student\u2019s own uploaded PDF inline', async () => {
    const up = await upload('MARKSHEET', 'marksheet.pdf', 'application/pdf', pdfBytes).expect(201);
    const view = await student.get(`/api/public/application/documents/${up.body.document.id}/download?inline=1`);
    expect(view.status).toBe(200);
    expect(view.headers['content-disposition']).toContain('inline');
    expect(Buffer.from(view.body).equals(pdfBytes)).toBe(true);

    await upload('PHOTO', 'photo.jpg', 'image/jpeg', jpgBytes).expect(201);
    await upload('COLLEGE_ID_CARD', 'college-id.pdf', 'application/pdf', pdfBytes).expect(201);
    await upload('AADHAAR_CARD', 'aadhaar.pdf', 'application/pdf', pdfBytes).expect(201);
  });

  it('submits once every enclosure is in', async () => {
    const res = await student.post('/api/public/application/submit').send(fullForm);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.applicationNo).toMatch(new RegExp(`^ADA/INT/R/${year}/\\d{4}$`));
  });
});
