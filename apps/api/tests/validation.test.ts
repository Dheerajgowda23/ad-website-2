import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import {
  attendanceEntrySchema,
  directorDecisionSchema,
  receiptEntrySchema,
  studentDraftSchema,
  studentSubmitSchema,
} from '@ada/shared';
import { ApiError, errorHandler } from '../src/lib/http.js';
import {
  getPublicStatusCheck,
  issuerDisplayName,
  withdrawStudentApplication,
} from '../src/services/application.service.js';
import { listApplicationsForStaff } from '../src/services/casework.service.js';

describe('input validation guards', () => {
  it('rejects a malformed date of birth on the public status check', async () => {
    const prisma = { application: { findFirst: () => Promise.reject(new Error('should not query')) } } as never;
    for (const dob of ['not-a-date', '2026-13-45', '2026-02-31', '18-04-2003']) {
      await expect(getPublicStatusCheck({ prisma }, 'ADA/INT/R/2026/0001', dob)).rejects.toMatchObject({
        status: 400,
        code: 'INVALID_DOB',
      });
      await expect(getPublicStatusCheck({ prisma }, 'ADA/INT/R/2026/0001', dob)).rejects.toBeInstanceOf(ApiError);
    }
  });

  it('rejects impossible calendar dates in form and casework schemas', () => {
    expect(receiptEntrySchema.safeParse({
      receivedOn: '2026-13-01', collegeName: 'Audit College', letterRefNo: 'A/1',
      studentName: 'Audit Student', studentEmail: 'a@b.com', level: 'UG',
    }).success).toBe(false);
    expect(studentDraftSchema.safeParse({ dob: '2026-02-31' }).success).toBe(false);
    expect(studentDraftSchema.safeParse({ startDate: '2027-04-31', endDate: '2027-05-01' }).success).toBe(false);
    expect(directorDecisionSchema.safeParse({ decision: 'APPROVE', reportingDate: '2027-13-01' }).success).toBe(false);
    expect(directorDecisionSchema.safeParse({ decision: 'APPROVE', reportingDate: '2027-05-10' }).success).toBe(true);
    expect(studentSubmitSchema.shape.dob.safeParse('2003-02-29').success).toBe(false);
    expect(studentSubmitSchema.shape.dob.safeParse('2004-02-29').success).toBe(true);
  });

  it('refuses attendance with more present days than total days', () => {
    expect(attendanceEntrySchema.safeParse({ month: '2026-01', presentDays: 23, totalDays: 22 }).success).toBe(false);
    expect(attendanceEntrySchema.safeParse({ month: '2026-01', presentDays: 22, totalDays: 22 }).success).toBe(true);
  });

  it('refuses unknown enum filters on the staff application list', async () => {
    const prisma = { application: { findMany: () => Promise.reject(new Error('should not query')) } } as never;
    const scope = {};
    await expect(
      listApplicationsForStaff({ prisma }, { level: 'BAD' as never }, scope),
    ).rejects.toMatchObject({ status: 400, code: 'INVALID_LEVEL' });
    await expect(
      listApplicationsForStaff({ prisma }, { status: 'BOGUS' }, scope),
    ).rejects.toMatchObject({ status: 400, code: 'INVALID_STATUS' });
  });

  it('does not let a student withdraw a terminal application', async () => {
    const prisma = { application: { findUnique: async () => ({ id: 'app', status: 'REJECTED_ELIGIBILITY' }) } } as never;
    await expect(withdrawStudentApplication({ prisma }, 'app', null)).rejects.toMatchObject({
      status: 400,
      code: 'CANNOT_WITHDRAW',
    });
  });

  it('returns 400 for malformed JSON request bodies', async () => {
    const app = express();
    app.use(express.json());
    app.post('/x', (req, res) => res.json(req.body));
    app.use(errorHandler);
    const res = await request(app).post('/x').set('Content-Type', 'application/json').send('{bad json');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('resolves a seeded certificate issuer id to the staff name', async () => {
    const prisma = {
      user: { findUnique: async () => ({ name: 'Meera Raghavan' }) },
    } as never;
    expect(await issuerDisplayName(prisma, 'user-id')).toBe('Meera Raghavan');
    const none = { user: { findUnique: async () => null } } as never;
    expect(await issuerDisplayName(none, 'Director (Admin & HR)')).toBe('Director (Admin & HR)');
  });

  it('falls back to a display name when the public role cannot read users', async () => {
    const denied = {
      user: { findUnique: async () => { throw new Error('permission denied for table users'); } },
    } as never;
    expect(await issuerDisplayName(denied, 'c1234567890123456789012345')).toBe('Director (Admin & HR)');
    expect(await issuerDisplayName(denied, 'Meera Raghavan')).toBe('Meera Raghavan');
  });
});
