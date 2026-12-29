import type { PrismaClient } from '@prisma/client';
import { isAdaEmail, permissionsForRole, type Role } from '@ada/shared';
import type { Env } from '../config/env.js';
import { unauthorized } from '../lib/http.js';
import { writeAudit } from '../lib/audit.js';
import { issueChallenge, verifyChallenge, OTP_TTL_SECONDS } from './otp.service.js';


export interface StaffUserRow {
  id: string;
  role: Role;
  name: string;
  email: string;
  employeeCode: string | null;
  directorateId: string | null;
  isActive: boolean;
}

const findStaff = (prisma: PrismaClient, email: string): Promise<StaffUserRow | null> =>
  prisma.user
    .findFirst({
      where: { email, role: { not: 'STUDENT' }, deletedAt: null },
      select: {
        id: true,
        role: true,
        name: true,
        email: true,
        employeeCode: true,
        directorateId: true,
        isActive: true,
      },
    })
    .then((user) => (user as StaffUserRow | null) ?? null);

/**
 * Step one. The response is identical whether or not the address belongs to an
 * account: no enumeration on the staff login, which is the one page reachable
 * from the intranet at large. The address is not restricted to @ada.gov.in:
 * Admin & HR also creates SPONSOR accounts for other DRDO labs, who sign in with
 * their own official address. ADA addresses and known accounts get mail; an
 * unknown outside address gets the same response but no mail.
 */
export const requestStaffOtp = async (
  deps: { prisma: PrismaClient; env: Env },
  input: { email: string; ip: string | null },
): Promise<{ challengeId: string; expiresAt: Date; expiresInSeconds: number; devCode?: string }> => {
  const account = await findStaff(deps.prisma, input.email);
  const challenge = await issueChallenge(deps.prisma, deps.env, {
    email: input.email,
    purpose: 'STAFF_LOGIN',
    payload: { email: input.email },
    ip: input.ip,
    deliver: isAdaEmail(input.email) || Boolean(account),
  });
  return { ...challenge, expiresInSeconds: OTP_TTL_SECONDS };
};

/**
 * Step two: the mailbox OTP is the sign-in. Staff have no mobile access on
 * this intranet, so there is no authenticator second factor — possession of
 * the account's mailbox (one-time code) creates the session.
 */
export const verifyStaffOtp = async (
  deps: { prisma: PrismaClient; env: Env },
  input: { challengeId: string; code: string; ip: string | null },
): Promise<{
  stage: 'AUTHENTICATED';
  user: { id: string; name: string; email: string; role: Role; employeeCode: string | null; directorateId: string | null };
  permissions: readonly string[];
}> => {
  const { payload } = await verifyChallenge(deps.prisma, {
    challengeId: input.challengeId,
    code: input.code,
    purpose: 'STAFF_LOGIN',
  });

  const email = typeof payload.email === 'string' ? payload.email : '';
  const user = email ? await findStaff(deps.prisma, email) : null;

  if (!user || !user.isActive) {
    await writeAudit(deps.prisma, {
      // Failed staff sign-in is an intranet event; no system role exists, so
      // attribute it to the owning role with an explicit action name.
      actorRole: 'ADMIN_HR',
      action: 'AUTH_LOGIN_FAILED',
      entity: 'user',
      entityId: null,
      reason: 'otp for unknown or inactive staff address',
      ip: input.ip,
      zone: 'internal',
    });
    throw unauthorized('AUTH_FAILED', 'Sign-in could not be completed');
  }

  await deps.prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  // Every successful sign-in is a transition and gets an audit row.
  await writeAudit(deps.prisma, {
    actorId: user.id,
    actorRole: user.role,
    action: 'AUTH_LOGIN_SUCCEEDED',
    entity: 'user',
    entityId: user.id,
    after: { role: user.role },
    ip: input.ip,
    zone: 'internal',
  });

  return {
    stage: 'AUTHENTICATED',
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      employeeCode: user.employeeCode,
      directorateId: user.directorateId,
    },
    permissions: permissionsForRole(user.role),
  };
};

export const staffLogoutAudit = async (
  deps: { prisma: PrismaClient },
  user: { id: string; role: Role },
  ip: string | null,
): Promise<void> => {
  await writeAudit(deps.prisma, {
    actorId: user.id,
    actorRole: user.role,
    action: 'AUTH_LOGOUT',
    entity: 'user',
    entityId: user.id,
    ip,
    zone: 'internal',
  });
};
