import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PrismaClient, type ApplicationStatus } from '@prisma/client';
import { SEAT_LIMITS, SEAT_OCCUPYING_STATUSES, durationProblem } from '@ada/shared';
import { loadEnv } from '../../src/config/env.js';
import { createApp } from '../../src/app.js';
import { pgSessionStore } from '../../src/lib/session.js';
import { memoryFlagStore } from '../../src/store/flags.js';
import { generateTotpSecret } from '../../src/lib/crypto.js';
import { totpAt } from '../../src/lib/totp.js';

/** Guideline para 2 rules the server now enforces: duration bands and the seat limit. */

describe('duration bands (UG 12-20 weeks, PG 6-12 months)', () => {
  it('accepts the guideline range and refuses outside it', () => {
    expect(durationProblem('UG', 12)).toBeNull();
    expect(durationProblem('UG', 20)).toBeNull();
    expect(durationProblem('UG', 11)).toMatch(/12 to 20 weeks/);
    expect(durationProblem('UG', 24)).toMatch(/12 to 20 weeks/);
    expect(durationProblem('PG', 26)).toBeNull();
    expect(durationProblem('PG', 52)).toBeNull();
    expect(durationProblem('PG', 16)).toMatch(/6 to 12 months/);
    expect(durationProblem('UG', 16, '2027-02-01', '2027-01-01')).toMatch(/end date/);
  });

  it('frees a seat once training is finished', () => {
    expect(SEAT_OCCUPYING_STATUSES).not.toContain('COMPLETED');
    expect(SEAT_OCCUPYING_STATUSES).not.toContain('CERTIFICATE_ISSUED');
  });
});

const ownerUrl = process.env.MIGRATION_DATABASE_URL;
const internalUrl = process.env.DATABASE_URL_INTERNAL;
if (!ownerUrl || !internalUrl) throw new Error('Database URLs are required for guideline rule tests');

const env = loadEnv({ ...process.env, ZONE: 'internal', PORTAL_ENV: 'test', ALLOW_DEV_OTP: 'true' } as NodeJS.ProcessEnv);
const owner = new PrismaClient({ datasources: { db: { url: ownerUrl } } });
const internalDb = new PrismaClient({ datasources: { db: { url: internalUrl } } });
const app = createApp({ env, zone: 'internal', sessionStore: pgSessionStore('internal', internalUrl, env), prisma: internalDb, flagStore: memoryFlagStore() });

const sfx = randomUUID().slice(0, 8);
const made = { lab: '', users: [] as string[], students: [] as string[], apps: [] as string[] };
let director: ReturnType<typeof request.agent>;
let candidateId = '';

const makeApp = async (status: ApplicationStatus, i: number) => {
  const student = await owner.student.create({ data: { email: `seat-${i}-${sfx}@college.edu.in`, intakeYear: 1998, fullName: `Seat ${i}` } });
  made.students.push(student.id);
  const row = await owner.application.create({
    data: { entryChannel: 'REFERRED', labId: made.lab, studentId: student.id, level: 'PG', intakeYear: 1998, status },
  });
  made.apps.push(row.id);
  return row.id;
};

describe('seat limit at the Director decision (PG 25 at any time)', () => {
  beforeAll(async () => {
    const letters = String.fromCharCode(65 + Math.floor(Math.random() * 26), 65 + Math.floor(Math.random() * 26));
    made.lab = (await owner.lab.create({ data: { code: `GR${letters}`, name: 'Rules Lab', type: 'ADA' } })).id;

    // Fill every remaining PG place with trainees in training.
    const taken = await owner.application.count({
      where: { deletedAt: null, level: 'PG', status: { in: [...SEAT_OCCUPYING_STATUSES, 'OFFER_ISSUED'] as ApplicationStatus[] } },
    });
    for (let i = 0; i < Math.max(0, SEAT_LIMITS.PG - taken); i += 1) await makeApp('IN_TRAINING', i);
    candidateId = await makeApp('DIRECTOR_DECISION', 999);

    const secret = generateTotpSecret();
    const user = await owner.user.create({ data: { email: `rules-director-${sfx}@ada.gov.in`, name: 'Rules Director', role: 'DIRECTOR', totpSecret: secret, totpEnrolledAt: new Date() } });
    made.users.push(user.id);
    director = request.agent(app);
    const otp = await director.post('/api/staff/auth/email/request').send({ email: user.email }).expect(202);
    const v = await director.post('/api/staff/auth/otp/verify').send({ challengeId: otp.body.challengeId, code: otp.body.devCode }).expect(200);
    await director.post('/api/staff/auth/totp/verify').send({ pendingId: v.body.pendingId, code: totpAt(secret) }).expect(200);
  });

  afterAll(async () => {
    await owner.offer.deleteMany({ where: { applicationId: { in: made.apps } } });
    await owner.notification.deleteMany({ where: { applicationId: { in: made.apps } } });
    await owner.auditLog.deleteMany({ where: { OR: [{ actorId: { in: made.users } }, { entityId: { in: made.apps } }] } });
    await owner.application.deleteMany({ where: { id: { in: made.apps } } });
    await owner.student.deleteMany({ where: { id: { in: made.students } } });
    await owner.user.deleteMany({ where: { id: { in: made.users } } });
    await owner.lab.deleteMany({ where: { id: made.lab } });
    await owner.$disconnect();
    await internalDb.$disconnect();
  });

  it('refuses an approval when all places are taken', async () => {
    const res = await director.post(`/api/staff/casework/applications/${candidateId}/decide`).send({ decision: 'APPROVE', reportingDate: '2027-01-04' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SEATS_FULL');
  });

  it('still allows a rejection when full', async () => {
    const other = await makeApp('DIRECTOR_DECISION', 998);
    await director.post(`/api/staff/casework/applications/${other}/decide`).send({ decision: 'REJECT', reason: 'No mentor available' }).expect(200);
  });

  it('allows the Director to approve beyond the limit with a recorded override', async () => {
    await director
      .post(`/api/staff/casework/applications/${candidateId}/decide`)
      .send({ decision: 'APPROVE', reportingDate: '2027-01-04', capacityOverride: true })
      .expect(200);
    const audit = await owner.auditLog.findFirst({ where: { entityId: candidateId, action: 'DIRECTOR_APPROVED' } });
    expect(audit?.reason).toContain('override');
  });
});
