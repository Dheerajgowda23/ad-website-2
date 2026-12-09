import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { staffEmailRequestSchema, otpVerifySchema } from '@ada/shared';
import type { AppDeps } from '../../types.js';
import { ApiError } from '../../lib/http.js';
import {
  requestStaffOtp,
  verifyStaffOtp,
  staffLogoutAudit,
} from '../../services/staff-auth.service.js';
import { regenerateSession, destroySession } from '../../middleware/auth.js';

// Staff usually share one office address (NAT/proxy), so a per-IP limit of a
// few codes would lock out the whole building. Limit each mailbox tightly and
// each network address generously.
const perNetworkLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  // Shared by both sign-in steps (two requests per sign-in): ~200 sign-ins.
  limit: 600,
  skip: () => process.env.NODE_ENV === 'test' || process.env.PORTAL_ENV === 'test',
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many sign-in attempts from this network. Try again in a few minutes.' } },
});

const emailLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 5,
  keyGenerator: (req) => `email:${String(req.body?.email ?? '').trim().toLowerCase()}`,
  skip: () => process.env.NODE_ENV === 'test' || process.env.PORTAL_ENV === 'test',
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many codes requested. Try again later.' } },
});

const verifyLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  // Wrong email codes are already capped per challenge (5 tries); this only stops floods.
  limit: 200,
  skip: () => process.env.NODE_ENV === 'test' || process.env.PORTAL_ENV === 'test',
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts. Try again later.' } },
});

/**
 * Intranet sign-in. Two steps, one page:
 *   ADA email -> one-time code to that mailbox.
 * Staff have no mobile access on this intranet, so there is no authenticator
 * second factor and no enrolment on first sign-in. There is no password and
 * no role field anywhere in this flow.
 */
export const staffAuthRouter = (deps: AppDeps): Router => {
  const router = Router();

  const requirePrisma = () => {
    if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
    return deps.prisma;
  };

  router.post('/email/request', perNetworkLimiter, emailLimiter, async (req, res) => {
    const body = staffEmailRequestSchema.parse(req.body);
    const challenge = await requestStaffOtp(
      { prisma: requirePrisma(), env: deps.env },
      { email: body.email, ip: req.ip ?? null },
    );
    res.status(202).json(challenge);
  });

  router.post('/otp/verify', perNetworkLimiter, verifyLimiter, async (req, res) => {
    const body = otpVerifySchema.parse(req.body);
    const { user, permissions } = await verifyStaffOtp(
      { prisma: requirePrisma(), env: deps.env },
      { challengeId: body.challengeId, code: body.code, ip: req.ip ?? null },
    );

    // A new session id on privilege change: no fixation, no inherited state.
    await regenerateSession(req);
    req.session.auth = { kind: 'staff', zone: 'internal', userId: user.id, role: user.role };

    res.json({ stage: 'AUTHENTICATED', user, permissions });
  });

  router.post('/logout', async (req, res) => {
    const auth = req.session?.auth;
    if (auth?.kind === 'staff' && auth.userId && deps.prisma) {
      await staffLogoutAudit({ prisma: deps.prisma }, { id: auth.userId, role: auth.role ?? 'STUDENT' }, req.ip ?? null);
    }
    await destroySession(req);
    res.status(204).end();
  });

  return router;
};
