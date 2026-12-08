import { Router } from 'express';
import type { AppDeps } from '../../types.js';
import { ApiError } from '../../lib/http.js';
import { requirePermission } from '../../middleware/auth.js';
import { requireFeatureFlag } from '../../middleware/feature-flag.js';
import { createReferralSchema, nominationSchema, receiptEntrySchema, revokeReferralSchema } from '@ada/shared';
import {
  createNominationCode,
  createReferralCode,
  listSponsorReferrals,
  listReceiptRegister,
  revokeReferralCode,
  getReferralAnomalyReport,
} from '../../services/referral.service.js';
import {
  notifyNominationInvite,
  notifyNominationRecorded,
  notifyPostalInvite,
  notifyReferralIssued,
} from '../../services/notification.service.js';

export const referralsRouter = (deps: AppDeps): Router => {
  const router = Router();

  // Create new referral code (quota enforced)
  router.post(
    '/',
    requirePermission(deps, 'referral:create'),
    requireFeatureFlag(deps, 'referral_issue'),
    async (req, res, next) => {
      try {
        if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
        const userId = String(res.locals.userId ?? '');
        const parsed = createReferralSchema.parse(req.body);
        const result = await createReferralCode(
          { prisma: deps.prisma, env: deps.env },
          {
            userId,
            level: parsed.level,
            studentName: parsed.studentName,
            studentEmail: parsed.studentEmail,
            ip: req.ip ?? null,
          },
        );

        // Queue notification to sponsor
        const user = await deps.prisma.user.findUnique({ where: { id: userId } });
        if (user?.email) {
          await notifyReferralIssued({ prisma: deps.prisma }, user.email, result.code, parsed.level);
        }

        res.json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  // Admin & HR receipt register: record a college letter received by post and
  // issue a POSTAL code for that student (no ADA employee referrer needed).
  router.get('/receipts', requirePermission(deps, 'receipt:register'), async (_req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      res.json(await listReceiptRegister({ prisma: deps.prisma }));
    } catch (err) {
      next(err);
    }
  });

  router.post('/receipts', requirePermission(deps, 'receipt:register'), async (req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const parsed = receiptEntrySchema.parse(req.body);
      const result = await createReferralCode(
        { prisma: deps.prisma, env: deps.env },
        {
          userId: String(res.locals.userId ?? ''),
          level: parsed.level,
          studentName: parsed.studentName,
          studentEmail: parsed.studentEmail,
          ip: req.ip ?? null,
          receipt: {
            receivedOn: parsed.receivedOn,
            collegeName: parsed.collegeName,
            letterRefNo: parsed.letterRefNo,
            letterDate: parsed.letterDate,
            remarks: parsed.remarks,
          },
        },
      );
      await notifyPostalInvite({ prisma: deps.prisma }, parsed.studentEmail, result.code, parsed.level, result.receiptNo ?? '');
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // Admin & HR nomination: an employee with no portal login refers a student
  // through HR. The code belongs to the employee's sponsor row, not to HR.
  router.post('/nominations', requirePermission(deps, 'receipt:register'), async (req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const parsed = nominationSchema.parse(req.body);
      const result = await createNominationCode(
        { prisma: deps.prisma, env: deps.env },
        {
          userId: String(res.locals.userId ?? ''),
          level: parsed.level,
          studentName: parsed.studentName,
          studentEmail: parsed.studentEmail,
          ip: req.ip ?? null,
          nomination: {
            receivedOn: parsed.receivedOn,
            employeeName: parsed.employeeName,
            employeeEmail: parsed.employeeEmail,
            employeeRef: parsed.employeeRef,
            labId: parsed.labId,
            remarks: parsed.remarks,
            waiveQuota: parsed.waiveQuota,
            waiverReason: parsed.waiverReason,
          },
        },
      );
      await notifyNominationInvite({ prisma: deps.prisma }, parsed.studentEmail, result.code, parsed.level, result.receiptNo);
      await notifyNominationRecorded(
        { prisma: deps.prisma },
        parsed.employeeEmail,
        result.code,
        parsed.studentName,
        parsed.level,
        result.receiptNo,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/receipts/:codeId/revoke', requirePermission(deps, 'receipt:register'), async (req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const parsed = revokeReferralSchema.parse(req.body ?? {});
      res.json(
        await revokeReferralCode(
          { prisma: deps.prisma },
          {
            userId: String(res.locals.userId ?? ''),
            codeId: String(req.params.codeId ?? ''),
            reason: parsed.reason ?? 'Revoked from receipt register',
            ip: req.ip ?? null,
            postalOnly: true,
          },
        ),
      );
    } catch (err) {
      next(err);
    }
  });

  // List sponsor's own referrals
  router.get('/my', requirePermission(deps, 'referral:read:own'), async (_req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const userId = String(res.locals.userId ?? '');
      const result = await listSponsorReferrals({ prisma: deps.prisma }, userId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // Revoke an unused referral code
  router.post('/:codeId/revoke', requirePermission(deps, 'referral:revoke:own'), async (req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const userId = String(res.locals.userId ?? '');
      const codeId = String(req.params.codeId ?? '');
      const parsed = revokeReferralSchema.parse(req.body ?? {});
      const result = await revokeReferralCode(
        { prisma: deps.prisma },
        {
          userId,
          codeId,
          reason: parsed.reason,
          ip: req.ip ?? null,
        },
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // Admin & HR referral anomaly report
  router.get('/anomalies', requirePermission(deps, 'audit:read'), async (_req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const result = await getReferralAnomalyReport({ prisma: deps.prisma });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
};
