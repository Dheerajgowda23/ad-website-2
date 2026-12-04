import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PrismaClient, type Role, type ApplicationStatus } from '@prisma/client';
import { loadEnv } from '../../src/config/env.js';
import { createApp } from '../../src/app.js';
import { pgSessionStore } from '../../src/lib/session.js';
import { memoryFlagStore } from '../../src/store/flags.js';
import { generateTotpSecret } from '../../src/lib/crypto.js';
import { totpAt } from '../../src/lib/totp.js';

/**
 * Staff see and act only on their own cases (handoff gap register #31/#32).
 * Out-of-scope ids answer 404 so a guess does not confirm a case exists.
 */

const ownerUrl = process.env.MIGRATION_DATABASE_URL;
const internalUrl = process.env.DATABASE_URL_INTERNAL;
if (!ownerUrl || !internalUrl) throw new Error('Database URLs are required for access scope tests');

const env = loadEnv({ ...process.env, ZONE: 'internal', PORTAL_ENV: 'test', ALLOW_DEV_OTP: 'true' } as NodeJS.ProcessEnv);
const owner = new PrismaClient({ datasources: { db: { url: ownerUrl } } });
const internalDb = new PrismaClient({ datasources: { db: { url: internalUrl } } });
const app = createApp({
  env,
  zone: 'internal',
  sessionStore: pgSessionStore('internal', internalUrl, env),
  prisma: internalDb,
  flagStore: memoryFlagStore(),
});

const sfx = randomUUID().slice(0, 8);
const ids = { lab: '', d1: '', d2: '', users: [] as string[], students: [] as string[], apps: {} as Record<string, string> };
const agents: Record<string, ReturnType<typeof request.agent>> = {};
const appNo = (k: string) => `ADA/INT/R/1999/${sfx.slice(0, 4)}${k}`;

const makeUser = async (key: string, role: Role, directorateId: string | null = null) => {
  const secret = generateTotpSecret();
  const user = await owner.user.create({
    data: { email: `${key.toLowerCase()}-${sfx}@ada.gov.in`, name: key, role, directorateId, totpSecret: secret, totpEnrolledAt: new Date() },
  });
  ids.users.push(user.id);
  const agent = request.agent(app);
  const otp = await agent.post('/api/staff/auth/email/request').send({ email: user.email }).expect(202);
  const v = await agent.post('/api/staff/auth/otp/verify').send({ challengeId: otp.body.challengeId, code: otp.body.devCode }).expect(200);
  await agent.post('/api/staff/auth/totp/verify').send({ pendingId: v.body.pendingId, code: totpAt(secret) }).expect(200);
  agents[key] = agent;
  return user;
};

const makeApp = async (
  key: string,
  status: ApplicationStatus,
  extra: { directorateId?: string; committeeBatchId?: string; sponsorId?: string; guideId?: string | null } = {},
) => {
  const student = await owner.student.create({
    data: { email: `${key}-${sfx}@college.edu.in`, intakeYear: 1999, fullName: `Student ${key}` },
  });
  ids.students.push(student.id);
  const row = await owner.application.create({
    data: {
      applicationNo: appNo(key),
      entryChannel: 'REFERRED',
      labId: ids.lab,
      studentId: student.id,
      level: 'UG',
      intakeYear: 1999,
      status,
      directorateId: extra.directorateId ?? null,
      committeeBatchId: extra.committeeBatchId ?? null,
      sponsorId: extra.sponsorId ?? null,
    },
  });
  if (extra.directorateId && extra.guideId !== undefined) {
    await owner.directorateAssignment.create({
      data: { applicationId: row.id, directorateId: extra.directorateId, guideId: extra.guideId, assignedBy: ids.users[0]! },
    });
  }
  ids.apps[key] = row.id;
};

const listed = async (who: string) =>
  ((await agents[who]!.get('/api/staff/casework/applications').expect(200)).body.applications as { id: string }[])
    .map((a) => a.id)
    .filter((id) => Object.values(ids.apps).includes(id));

beforeAll(async () => {
  const letters = String.fromCharCode(65 + Math.floor(Math.random() * 26), 65 + Math.floor(Math.random() * 26));
  ids.lab = (await owner.lab.create({ data: { code: `TS${letters}`, name: 'Scope Lab', type: 'ADA' } })).id;
  ids.d1 = (await owner.directorate.create({ data: { code: `S1${sfx.slice(0, 5)}`, name: 'Scope D1' } })).id;
  ids.d2 = (await owner.directorate.create({ data: { code: `S2${sfx.slice(0, 5)}`, name: 'Scope D2' } })).id;

  await makeUser('admin', 'ADMIN_HR');
  const guideA = await makeUser('guideA', 'GUIDE', ids.d1);
  await makeUser('guideB', 'GUIDE', ids.d1);
  await makeUser('guideC', 'GUIDE', ids.d2);
  const m1 = await makeUser('memberOnBatch', 'COMMITTEE');
  await makeUser('memberOffBatch', 'COMMITTEE');
  await makeUser('security', 'SECURITY');
  await makeUser('headD2', 'DIRECTORATE_HEAD', ids.d2);
  const s1 = await makeUser('sponsorOne', 'SPONSOR');
  await makeUser('sponsorTwo', 'SPONSOR');

  const sponsorOne = await owner.sponsor.create({
    data: { userId: s1.id, labId: ids.lab, fullName: 'Sponsor One', officialEmail: s1.email, quotaYear: 1999, verificationStatus: 'VERIFIED' },
  });
  await owner.committeeAssignment.create({
    data: { intakeYear: 1999, batchId: `STAFFED-${sfx}`, userId: m1.id, assignedBy: ids.users[0]! },
  });

  await makeApp('train', 'IN_TRAINING', { directorateId: ids.d1, guideId: guideA.id });
  await makeApp('noguide', 'IN_TRAINING', { directorateId: ids.d1, guideId: null });
  await makeApp('staffed', 'COMMITTEE_REVIEW', { committeeBatchId: `STAFFED-${sfx}` });
  await makeApp('open', 'COMMITTEE_REVIEW', { committeeBatchId: `OPEN-${sfx}` });
  await makeApp('submitted', 'SUBMITTED', { sponsorId: sponsorOne.id });
});

afterAll(async () => {
  const appIds = Object.values(ids.apps);
  await owner.attendance.deleteMany({ where: { applicationId: { in: appIds } } });
  await owner.review.deleteMany({ where: { applicationId: { in: appIds } } });
  await owner.directorateAssignment.deleteMany({ where: { applicationId: { in: appIds } } });
  await owner.notification.deleteMany({ where: { applicationId: { in: appIds } } });
  await owner.application.deleteMany({ where: { id: { in: appIds } } });
  await owner.student.deleteMany({ where: { id: { in: ids.students } } });
  await owner.committeeAssignment.deleteMany({ where: { userId: { in: ids.users } } });
  await owner.sponsor.deleteMany({ where: { userId: { in: ids.users } } });
  await owner.auditLog.deleteMany({ where: { OR: [{ actorId: { in: ids.users } }, { entityId: { in: appIds } }] } });
  await owner.user.deleteMany({ where: { id: { in: ids.users } } });
  await owner.directorate.deleteMany({ where: { id: { in: [ids.d1, ids.d2] } } });
  await owner.lab.deleteMany({ where: { id: ids.lab } });
  await owner.$disconnect();
  await internalDb.$disconnect();
});

describe('Staff see and act only on their own cases', () => {
  it('Admin & HR still sees every case', async () => {
    expect((await listed('admin')).sort()).toEqual(Object.values(ids.apps).sort());
  });

  it('a guide sees their own trainee and unassigned trainees of their directorate only', async () => {
    expect((await listed('guideA')).sort()).toEqual([ids.apps.train, ids.apps.noguide].sort());
    expect(await listed('guideB')).toEqual([ids.apps.noguide]);
    expect(await listed('guideC')).toEqual([]);
  });

  it('a guide cannot open, record attendance for, or complete someone else\'s trainee', async () => {
    await agents.guideB!.get(`/api/staff/casework/applications/${ids.apps.train}`).expect(404);
    await agents.guideB!.post(`/api/staff/casework/applications/${ids.apps.train}/attendance`).send({ month: '1999-06', presentDays: 20, totalDays: 20 }).expect(404);
    await agents.guideC!.post(`/api/staff/casework/applications/${ids.apps.train}/complete`).send({}).expect(404);
    await agents.guideA!.post(`/api/staff/casework/applications/${ids.apps.train}/attendance`).send({ month: '1999-06', presentDays: 20, totalDays: 20 }).expect(200);
  });

  it('attendance import skips trainees that are not the guide\'s', async () => {
    const res = await agents.guideB!.post('/api/staff/casework/attendance/import').send({ csv: `${appNo('train')},1999-07,20,20` }).expect(200);
    expect(res.body.imported).toBe(0);
    expect(res.body.failed).toBe(1);
  });

  it('a committee member is kept out of a batch staffed by others, but sees open batches', async () => {
    expect(await listed('memberOffBatch')).toEqual([ids.apps.open]);
    expect((await listed('memberOnBatch')).sort()).toEqual([ids.apps.staffed, ids.apps.open].sort());
    await agents.memberOffBatch!.post(`/api/staff/casework/applications/${ids.apps.staffed}/review`)
      .send({ score: 80, remarks: 'Strong candidate overall', recommendation: 'RECOMMEND' })
      .expect(404);
  });

  it('an open batch needs more than one committee review before it moves on', async () => {
    const review = { score: 75, remarks: 'Suitable topic and background', recommendation: 'RECOMMEND' };
    const first = await agents.memberOffBatch!.post(`/api/staff/casework/applications/${ids.apps.open}/review`).send(review).expect(200);
    expect(first.body.quorumReached).toBe(false);
    const second = await agents.memberOnBatch!.post(`/api/staff/casework/applications/${ids.apps.open}/review`).send(review).expect(200);
    expect(second.body.quorumReached).toBe(true);
    const row = await owner.application.findUnique({ where: { id: ids.apps.open } });
    expect(row?.status).toBe('DIRECTOR_DECISION');
  });

  it('a committee member cannot read packets that are not in review', async () => {
    await agents.memberOnBatch!.get(`/api/staff/casework/applications/${ids.apps.submitted}`).expect(404);
    await agents.memberOnBatch!.get(`/api/staff/casework/applications/${ids.apps.submitted}/summary-pdf`).expect(404);
  });

  it('security sees only students at the reporting/training stage', async () => {
    expect((await listed('security')).sort()).toEqual([ids.apps.train, ids.apps.noguide].sort());
    await agents.security!.get(`/api/staff/casework/applications/${ids.apps.submitted}`).expect(404);
  });

  it('a sponsor sees only their own referrals, and a directorate head only their directorate', async () => {
    expect(await listed('sponsorOne')).toEqual([ids.apps.submitted]);
    expect(await listed('sponsorTwo')).toEqual([]);
    await agents.sponsorTwo!.get(`/api/staff/casework/applications/${ids.apps.submitted}`).expect(404);
    expect(await listed('headD2')).toEqual([]);
  });
});
