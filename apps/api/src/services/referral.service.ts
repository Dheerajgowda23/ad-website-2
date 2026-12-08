import { Prisma, type PrismaClient } from '@prisma/client';
import {
  formatReferralCode,
  normalizeReferralCode,
  type Level,
} from '@ada/shared';
import type { Env } from '../config/env.js';
import { generateReferralBody, hmacHex } from '../lib/crypto.js';
import { ApiError, badRequest, conflict, forbidden, notFound } from '../lib/http.js';
import { writeAudit } from '../lib/audit.js';

export const SPONSOR_QUOTA_PER_YEAR = 3;
export const REFERRAL_VALIDITY_DAYS = 45;

export interface IssuedReferralResult {
  code: string;
  codePrefix: string;
  level: Level;
  intakeYear: number;
  expiresAt: Date;
  sponsorName: string;
  labCode: string;
  quotaRemaining: number;
}

/**
 * Receive-register numbers are per year and human-readable, so they cannot come
 * from a global sequence. Two clerks (or two test files) can read the same MAX
 * at once; the unique index turns that into a conflict, so retry the attempt.
 */
const receiptNoConflict = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002' &&
  String(error.meta?.target ?? '').includes('receipt_no');

const withReceiptNumber = async <T>(
  prisma: PrismaClient,
  currentYear: number,
  work: (tx: Prisma.TransactionClient, receiptNo: string) => Promise<T>,
): Promise<T> => {
  for (let attempt = 1; ; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<{ max: string | null }[]>`
          SELECT MAX("receipt_no") AS max
          FROM "receipt_register"
          WHERE "receipt_no" LIKE ${`ADA/RR/${currentYear}/%`}
        `;
        const next = rows[0]?.max ? Number(rows[0].max.slice(-4)) + 1 : 1;
        return work(tx, `ADA/RR/${currentYear}/${String(next).padStart(4, '0')}`);
      });
    } catch (error) {
      if (attempt < 5 && receiptNoConflict(error)) continue;
      throw error;
    }
  }
};

export interface ReceiptDetails {
  receivedOn: string;
  collegeName: string;
  letterRefNo: string;
  letterDate?: string | null;
  remarks?: string | null;
}

export const createReferralCode = async (
  deps: { prisma: PrismaClient; env: Env },
  input: {
    userId: string;
    level: Level;
    studentName: string;
    studentEmail: string;
    ip: string | null;
    /** Present only for an Admin & HR receipt-register entry (POSTAL channel). */
    receipt?: ReceiptDetails;
  },
): Promise<IssuedReferralResult & { receiptNo?: string }> => {
  const postal = input.receipt !== undefined;
  const user = await deps.prisma.user.findUnique({
    where: { id: input.userId },
    include: {
      sponsorProfile: {
        include: { lab: true },
      },
    },
  });

  if (!user) throw notFound('USER_NOT_FOUND', 'User does not exist');

  const currentYear = new Date().getFullYear();

  // Find or create sponsor profile
  let sponsor = user.sponsorProfile;
  if (!sponsor) {
    // If user is a staff member from ADA
    const adaLab = await deps.prisma.lab.findFirst({ where: { code: 'ADA' } });
    if (!adaLab) throw new ApiError(500, 'LAB_CONFIG_ERROR', 'Default ADA lab not found');

    sponsor = await deps.prisma.sponsor.create({
      data: {
        userId: user.id,
        labId: adaLab.id,
        fullName: user.name,
        officialEmail: user.email,
        employeeRef: user.employeeCode,
        verificationStatus: 'VERIFIED',
        quotaYear: currentYear,
        quotaUsed: 0,
      },
      include: { lab: true },
    });
  }

  // The quota is per calendar year: a new year starts the count again.
  if (sponsor.quotaYear !== currentYear) {
    sponsor = await deps.prisma.sponsor.update({
      where: { id: sponsor.id },
      data: { quotaYear: currentYear, quotaUsed: 0 },
      include: { lab: true },
    });
  }

  // Receipt-register codes are Admin & HR processing a college letter, not a
  // personal referral, so they do not count against the employee quota.
  if (!postal && sponsor.quotaUsed >= SPONSOR_QUOTA_PER_YEAR) {
    throw forbidden(
      'QUOTA_EXCEEDED',
      `Annual referral quota of ${SPONSOR_QUOTA_PER_YEAR} codes for ${currentYear} has been reached.`,
    );
  }

  // Generate 8-character body (7 random + 1 checksum)
  const body8 = generateReferralBody();
  const year2 = String(currentYear).slice(-2);
  const prefix = `${sponsor.lab.code}-${year2}`;
  const formattedCode = formatReferralCode(prefix, body8);
  const normalized = normalizeReferralCode(formattedCode);
  const codeHmac = hmacHex(normalized, deps.env.REFERRAL_HMAC_PEPPER);

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFERRAL_VALIDITY_DAYS);

  // A posted letter also writes a register row; that row's number is the only
  // part that can collide, so the whole unit is retried on a number conflict.
  const run = async (tx: Prisma.TransactionClient, receiptNo?: string) => {
    const created = await tx.referralCode.create({
      data: {
        codeHmac,
        codePrefix: prefix,
        sponsorId: sponsor.id,
        labId: sponsor.labId,
        level: input.level,
        intakeYear: currentYear,
        expiresAt,
        issuedBy: user.id,
        issuedZone: 'internal',
        entryChannel: postal ? 'POSTAL' : 'REFERRED',
        quotaCounted: !postal,
      },
    });

    const updatedSponsor = postal
      ? sponsor
      : await tx.sponsor.update({
          where: { id: sponsor.id },
          data: { quotaUsed: { increment: 1 } },
        });

    if (input.receipt) {
      if (!receiptNo) throw new Error('receipt number missing');
      await tx.receiptEntry.create({
        data: {
          receiptNo,
          receivedOn: new Date(input.receipt.receivedOn),
          collegeName: input.receipt.collegeName,
          letterRefNo: input.receipt.letterRefNo,
          letterDate: input.receipt.letterDate ? new Date(input.receipt.letterDate) : null,
          studentName: input.studentName,
          studentEmail: input.studentEmail,
          level: input.level,
          remarks: input.receipt.remarks ?? null,
          referralCodeId: created.id,
          recordedBy: user.id,
        },
      });
    }

    await writeAudit(tx as unknown as PrismaClient, {
      actorId: user.id,
      actorRole: user.role,
      action: postal ? 'RECEIPT_REGISTERED' : 'REFERRAL_CREATED',
      entity: 'referral_code',
      entityId: created.id,
      after: {
        level: input.level,
        intakeYear: currentYear,
        studentName: input.studentName,
        studentEmail: input.studentEmail,
        expiresAt,
        ...(postal ? { receiptNo, collegeName: input.receipt?.collegeName, letterRefNo: input.receipt?.letterRefNo } : {}),
      },
      ip: input.ip,
      zone: 'internal',
    });

    return { created, updatedSponsor, receiptNo };
  };

  const result = input.receipt
    ? await withReceiptNumber(deps.prisma, currentYear, (tx, no) => run(tx, no))
    : await deps.prisma.$transaction((tx) => run(tx));

  return {
    ...(result.receiptNo ? { receiptNo: result.receiptNo } : {}),
    code: formattedCode, // Displayed exactly once to sponsor!
    codePrefix: prefix,
    level: input.level,
    intakeYear: currentYear,
    expiresAt,
    sponsorName: sponsor.fullName,
    labCode: sponsor.lab.code,
    quotaRemaining: SPONSOR_QUOTA_PER_YEAR - result.updatedSponsor.quotaUsed,
  };
};

/**
 * Admin & HR nomination: a DRDO employee who has no portal account asks HR to
 * issue the referral. The code belongs to the employee's sponsor row (lab
 * prefix, quota, register entry) and is emailed to the student; HR is only the
 * clerk who recorded it. The employee is marked VERIFIED because HR checked
 * their employee number at the counter.
 */
export interface NominationDetails {
  receivedOn: string;
  employeeName: string;
  employeeEmail: string;
  employeeRef?: string | null;
  labId: string;
  remarks?: string | null;
  /** Exceptional referrals may skip the employee's annual quota, with a reason. */
  waiveQuota: boolean;
  waiverReason?: string | null;
}

export const createNominationCode = async (
  deps: { prisma: PrismaClient; env: Env },
  input: {
    userId: string;
    level: Level;
    studentName: string;
    studentEmail: string;
    ip: string | null;
    nomination: NominationDetails;
  },
): Promise<IssuedReferralResult & { receiptNo: string }> => {
  const user = await deps.prisma.user.findUnique({ where: { id: input.userId } });
  if (!user) throw notFound('USER_NOT_FOUND', 'User does not exist');

  const lab = await deps.prisma.lab.findUnique({ where: { id: input.nomination.labId } });
  if (!lab) throw notFound('LAB_NOT_FOUND', 'That lab does not exist');

  const currentYear = new Date().getFullYear();
  const employeeEmail = input.nomination.employeeEmail.trim().toLowerCase();
  const studentEmail = input.studentEmail.trim().toLowerCase();

  // One live code per student: a second nomination would compete with the first
  // at redemption, and the student would not know which link to use.
  const duplicate = await deps.prisma.referralCode.findFirst({
    where: {
      revokedAt: null,
      expiresAt: { gt: new Date() },
      usedByApplicationId: null,
      OR: [{ boundStudentEmail: studentEmail }, { receipt: { studentEmail } }],
    },
  });
  if (duplicate) {
    throw conflict(
      'ACTIVE_CODE_EXISTS',
      `An active code already exists for ${studentEmail}. Revoke it first if this nomination replaces it.`,
    );
  }

  // Find the employee's sponsor row; a new quota year starts the count again.
  const sponsorData = {
    labId: lab.id,
    fullName: input.nomination.employeeName.trim(),
    officialEmail: employeeEmail,
    employeeRef: input.nomination.employeeRef?.trim() || null,
    verificationStatus: 'VERIFIED' as const,
    verifiedBy: user.id,
    verifiedAt: new Date(),
  };
  let sponsor = await deps.prisma.sponsor.findFirst({
    where: { officialEmail: employeeEmail, quotaYear: currentYear },
  });
  if (sponsor) {
    sponsor = await deps.prisma.sponsor.update({ where: { id: sponsor.id }, data: sponsorData });
  } else {
    const older = await deps.prisma.sponsor.findFirst({ where: { officialEmail: employeeEmail } });
    sponsor = older
      ? await deps.prisma.sponsor.update({
          where: { id: older.id },
          data: { ...sponsorData, quotaYear: currentYear, quotaUsed: 0 },
        })
      : await deps.prisma.sponsor.create({
          data: { ...sponsorData, quotaYear: currentYear, quotaUsed: 0 },
        });
  }

  if (!input.nomination.waiveQuota && sponsor.quotaUsed >= SPONSOR_QUOTA_PER_YEAR) {
    throw forbidden(
      'QUOTA_EXCEEDED',
      `The annual referral quota of ${SPONSOR_QUOTA_PER_YEAR} codes for ${currentYear} has been reached. Waive the quota with a reason to issue one more.`,
    );
  }

  const body8 = generateReferralBody();
  const year2 = String(currentYear).slice(-2);
  const prefix = `${lab.code}-${year2}`;
  const formattedCode = formatReferralCode(prefix, body8);
  const codeHmac = hmacHex(normalizeReferralCode(formattedCode), deps.env.REFERRAL_HMAC_PEPPER);

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFERRAL_VALIDITY_DAYS);

  const receiptNo = await withReceiptNumber(deps.prisma, currentYear, async (tx, no) => {
    const created = await tx.referralCode.create({
      data: {
        codeHmac,
        codePrefix: prefix,
        sponsorId: sponsor.id,
        labId: lab.id,
        level: input.level,
        intakeYear: currentYear,
        expiresAt,
        issuedBy: user.id,
        issuedZone: 'internal',
        entryChannel: 'NOMINATED',
        quotaCounted: !input.nomination.waiveQuota,
      },
    });

    const updatedSponsor = input.nomination.waiveQuota
      ? sponsor
      : await tx.sponsor.update({
          where: { id: sponsor.id },
          data: { quotaUsed: { increment: 1 } },
        });

    await tx.receiptEntry.create({
      data: {
        receiptNo: no,
        kind: 'NOMINATION',
        receivedOn: new Date(input.nomination.receivedOn),
        collegeName: null,
        letterRefNo: null,
        studentName: input.studentName,
        studentEmail,
        level: input.level,
        remarks: input.nomination.remarks?.trim() || null,
        sponsorId: sponsor.id,
        referralCodeId: created.id,
        recordedBy: user.id,
      },
    });

    await writeAudit(tx as unknown as PrismaClient, {
      actorId: user.id,
      actorRole: user.role,
      action: 'NOMINATION_RECORDED',
      entity: 'referral_code',
      entityId: created.id,
      after: {
        receiptNo: no,
        employeeName: sponsor.fullName,
        employeeEmail,
        employeeRef: sponsor.employeeRef,
        labCode: lab.code,
        studentName: input.studentName,
        studentEmail,
        level: input.level,
        quotaRemaining: SPONSOR_QUOTA_PER_YEAR - updatedSponsor.quotaUsed,
        ...(input.nomination.waiveQuota ? { quotaWaived: true, waiverReason: input.nomination.waiverReason } : {}),
      },
      ip: input.ip,
      zone: 'internal',
    });

    return no;
  });

  const quotaUsed = input.nomination.waiveQuota ? sponsor.quotaUsed : sponsor.quotaUsed + 1;
  return {
    code: formattedCode,
    codePrefix: prefix,
    level: input.level,
    intakeYear: currentYear,
    expiresAt,
    sponsorName: sponsor.fullName,
    labCode: lab.code,
    quotaRemaining: Math.max(0, SPONSOR_QUOTA_PER_YEAR - quotaUsed),
    receiptNo,
  };
};

export const listSponsorReferrals = async (
  deps: { prisma: PrismaClient },
  userId: string,
) => {
  const sponsor = await deps.prisma.sponsor.findFirst({
    where: { userId },
  });

  if (!sponsor) {
    return { referrals: [], quotaUsed: 0, quotaLimit: SPONSOR_QUOTA_PER_YEAR };
  }

  const referrals = await deps.prisma.referralCode.findMany({
    where: { sponsorId: sponsor.id },
    orderBy: { createdAt: 'desc' },
    include: {
      lab: { select: { code: true, name: true } },
      application: {
        select: {
          id: true,
          applicationNo: true,
          status: true,
          student: {
            select: { fullName: true, email: true },
          },
        },
      },
    },
  });

  const now = new Date();

  const formatted = referrals.map((r) => {
    let state = 'ACTIVE';
    if (r.revokedAt) state = 'REVOKED';
    else if (r.usedByApplicationId) state = 'USED';
    else if (r.expiresAt < now) state = 'EXPIRED';
    else if (r.boundStudentEmail) state = 'BOUND';

    return {
      id: r.id,
      codePrefix: r.codePrefix,
      level: r.level,
      intakeYear: r.intakeYear,
      expiresAt: r.expiresAt,
      boundStudentEmail: r.boundStudentEmail,
      boundAt: r.boundAt,
      state,
      isRevocable: !r.usedByApplicationId && !r.revokedAt,
      application: r.application
        ? {
            id: r.application.id,
            applicationNo: r.application.applicationNo,
            status: r.application.status,
            studentName: r.application.student.fullName,
            studentEmail: r.application.student.email,
          }
        : null,
      createdAt: r.createdAt,
    };
  });

  return {
    referrals: formatted,
    quotaUsed: sponsor.quotaUsed,
    quotaLimit: SPONSOR_QUOTA_PER_YEAR,
  };
};

export const revokeReferralCode = async (
  deps: { prisma: PrismaClient },
  input: {
    userId: string;
    codeId: string;
    reason?: string;
    ip: string | null;
    /** Receipt-register route: only POSTAL and NOMINATED codes may be revoked through it. */
    postalOnly?: boolean;
  },
) => {
  const user = await deps.prisma.user.findUnique({ where: { id: input.userId } });
  if (!user) throw notFound('USER_NOT_FOUND', 'User does not exist');

  const referral = await deps.prisma.referralCode.findUnique({
    where: { id: input.codeId },
    include: { sponsor: true },
  });

  if (!referral) throw notFound('REFERRAL_NOT_FOUND', 'Referral code not found');

  const receiptChannel = referral.entryChannel === 'POSTAL' || referral.entryChannel === 'NOMINATED';
  if (input.postalOnly && !receiptChannel) {
    throw forbidden('NOT_A_RECEIPT_CODE', 'Only receipt-register codes can be revoked here');
  }

  if (!input.postalOnly && referral.sponsor.userId !== user.id && user.role !== 'ADMIN_HR') {
    throw forbidden('FORBIDDEN', 'You can only revoke your own referral codes');
  }

  if (referral.usedByApplicationId) {
    throw badRequest('CANNOT_REVOKE_USED', 'This code has already been redeemed into an active application');
  }

  if (referral.revokedAt) {
    throw badRequest('ALREADY_REVOKED', 'This code has already been revoked');
  }

  await deps.prisma.$transaction(async (tx) => {
    await tx.referralCode.update({
      where: { id: referral.id },
      data: {
        revokedAt: new Date(),
        revokedReason: input.reason ?? 'Revoked by sponsor',
      },
    });

    // Only codes that consumed a place give it back (a waived nomination or a
    // postal code never took one).
    if (referral.quotaCounted && referral.sponsor.quotaUsed > 0) {
      await tx.sponsor.update({
        where: { id: referral.sponsorId },
        data: { quotaUsed: { decrement: 1 } },
      });
    }

    await writeAudit(tx as unknown as PrismaClient, {
      actorId: user.id,
      actorRole: user.role,
      action: 'REFERRAL_REVOKED',
      entity: 'referral_code',
      entityId: referral.id,
      reason: input.reason ?? 'Revoked by sponsor',
      ip: input.ip,
      zone: 'internal',
    });
  });

  return { ok: true, message: 'Referral code revoked' };
};

/** The receipt register, newest first, with where each student has got to. */
export const listReceiptRegister = async (deps: { prisma: PrismaClient }) => {
  const rows = await deps.prisma.receiptEntry.findMany({
    orderBy: { createdAt: 'desc' },
    take: 500,
    include: {
      referralCode: {
        select: {
          id: true,
          codePrefix: true,
          expiresAt: true,
          revokedAt: true,
          boundStudentEmail: true,
          application: { select: { id: true, applicationNo: true, status: true } },
        },
      },
      sponsor: {
        select: {
          id: true,
          fullName: true,
          officialEmail: true,
          employeeRef: true,
          lab: { select: { code: true, name: true } },
        },
      },
    },
  });
  const now = Date.now();
  return {
    receipts: rows.map(({ referralCode: c, ...r }) => ({
      ...r,
      codeId: c.id,
      codePrefix: c.codePrefix,
      codeState: c.revokedAt
        ? 'REVOKED'
        : c.application
          ? 'USED'
          : c.expiresAt.getTime() < now
            ? 'EXPIRED'
            : c.boundStudentEmail
              ? 'BOUND'
              : 'ACTIVE',
      expiresAt: c.expiresAt,
      application: c.application,
    })),
  };
};

export const getReferralAnomalyReport = async (deps: { prisma: PrismaClient }) => {
  const sponsors = await deps.prisma.sponsor.findMany({
    include: {
      lab: true,
      referralCodes: {
        select: {
          id: true,
          usedByApplicationId: true,
          boundStudentEmail: true,
          revokedAt: true,
          expiresAt: true,
        },
      },
    },
  });

  const report = sponsors.map((s) => ({
    sponsorId: s.id,
    sponsorName: s.fullName,
    lab: s.lab.code,
    quotaUsed: s.quotaUsed,
    totalIssued: s.referralCodes.length,
    totalRedeemed: s.referralCodes.filter((c) => c.usedByApplicationId !== null).length,
    totalRevoked: s.referralCodes.filter((c) => c.revokedAt !== null).length,
  }));

  return { anomalies: report };
};
