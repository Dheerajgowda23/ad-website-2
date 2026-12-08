import type { PrismaClient } from '@prisma/client';
import { pino } from 'pino';
import type { Env } from '../config/env.js';
import { sendMail } from '../lib/mailer.js';

const logger = pino({ name: 'notifications' });

export interface QueueNotificationInput {
  applicationId?: string | null;
  to: string;
  template: string;
  channel?: 'EMAIL' | 'SMS';
}

/**
 * Persists a queued notification to the notifications table.
 */
export async function queueNotification(
  deps: { prisma: PrismaClient },
  input: QueueNotificationInput,
) {
  const record = await deps.prisma.notification.create({
    data: {
      applicationId: input.applicationId ?? null,
      to: input.to,
      template: input.template,
      channel: input.channel ?? 'EMAIL',
      status: 'QUEUED',
    },
  });

  logger.info(
    { notificationId: record.id, to: input.to, template: input.template },
    'Notification queued',
  );

  return record;
}

/**
 * Sends queued notifications through the configured SMTP relay. A row stays in
 * FAILED (with the provider error) rather than pretending it was delivered, so
 * Admin & HR can see undelivered mail in the table.
 */
export async function processQueuedNotifications(
  deps: { prisma: PrismaClient; env?: Env },
) {
  const pending = await deps.prisma.notification.findMany({
    where: { status: 'QUEUED' },
    take: 50,
  });

  const processed = [];
  const now = new Date();

  for (const item of pending) {
    if (item.channel !== 'EMAIL' || !deps.env) {
      logger.info(
        { notificationId: item.id, to: item.to, template: item.template },
        'Notification has no deliverable channel; left queued',
      );
      continue;
    }

    const result = await sendMail(deps.env, {
      to: item.to,
      subject: `ADA Internship Portal - ${item.template.split(':')[0]?.replaceAll('_', ' ').toLowerCase()}`,
      text: item.template,
    });

    const updated = await deps.prisma.notification.update({
      where: { id: item.id },
      data: result.delivered
        ? { status: 'SENT', sentAt: now, providerId: result.providerId ?? null }
        : { status: 'FAILED', providerId: result.error ?? null },
    });
    processed.push(updated);
  }

  return processed;
}

// Convenience dispatchers for application lifecycle events

export async function notifyReferralIssued(
  deps: { prisma: PrismaClient },
  sponsorEmail: string,
  code: string,
  level: string,
) {
  return queueNotification(deps, {
    to: sponsorEmail,
    template: `REFERRAL_ISSUED: Code ${code} generated for ${level} programme. Share with the eligible candidate.`,
  });
}

/** Receipt register: the college letter was received, so the student gets the code directly. */
export async function notifyPostalInvite(
  deps: { prisma: PrismaClient },
  studentEmail: string,
  code: string,
  level: string,
  receiptNo: string,
) {
  return queueNotification(deps, {
    to: studentEmail,
    template: `POSTAL_INVITE: ADA has received your college recommendation letter (receipt ${receiptNo}). Use code ${code} on the ADA internship portal to complete your ${level} application.`,
  });
}

/** Nomination: the employee referred the student through HR, so the student gets the code. */
export async function notifyNominationInvite(
  deps: { prisma: PrismaClient },
  studentEmail: string,
  code: string,
  level: string,
  receiptNo: string,
) {
  return queueNotification(deps, {
    to: studentEmail,
    template: `NOMINATION_INVITE: ADA has recorded a referral for you (receipt ${receiptNo}). Use code ${code} on the ADA internship portal to complete your ${level} application.`,
  });
}

/** Nomination: tell the employee what was issued in their name, so it is not a surprise. */
export async function notifyNominationRecorded(
  deps: { prisma: PrismaClient },
  employeeEmail: string,
  code: string,
  studentName: string,
  level: string,
  receiptNo: string,
) {
  return queueNotification(deps, {
    to: employeeEmail,
    template: `NOMINATION_RECORDED: Admin & HR recorded your referral for ${studentName} (${level}), receipt ${receiptNo}, code ${code}. No portal login is needed; contact Admin & HR for changes.`,
  });
}

export async function notifyApplicationSubmitted(
  deps: { prisma: PrismaClient },
  applicationId: string,
  studentEmail: string,
  sponsorEmail: string | null,
  applicationNo: string,
  studentName: string,
) {
  await queueNotification(deps, {
    applicationId,
    to: studentEmail,
    template: `APPLICATION_SUBMITTED: Dear ${studentName}, your application ${applicationNo} has been submitted for Admin & HR verification.`,
  });

  if (sponsorEmail) {
    await queueNotification(deps, {
      applicationId,
      to: sponsorEmail,
      template: `REFERRAL_SUBMITTED: Candidate ${studentName} has submitted application ${applicationNo} using your referral.`,
    });
  }
}

export async function notifyCorrectionRequested(
  deps: { prisma: PrismaClient },
  applicationId: string,
  studentEmail: string,
  applicationNo: string,
  reason: string,
) {
  return queueNotification(deps, {
    applicationId,
    to: studentEmail,
    template: `RETURNED_FOR_CORRECTION: Application ${applicationNo} requires corrections: ${reason}. Please update and resubmit within 7 days.`,
  });
}

export async function notifyOfferIssued(
  deps: { prisma: PrismaClient },
  applicationId: string,
  studentEmail: string,
  applicationNo: string,
  reportingDate: string,
) {
  return queueNotification(deps, {
    applicationId,
    to: studentEmail,
    template: `OFFER_ISSUED: Congratulations! Provisional Offer of Training issued for ${applicationNo}. Reporting date: ${reportingDate}. Login to accept.`,
  });
}

export async function notifyOfferAccepted(
  deps: { prisma: PrismaClient },
  applicationId: string,
  studentEmail: string,
  applicationNo: string,
) {
  return queueNotification(deps, {
    applicationId,
    to: studentEmail,
    template: `OFFER_ACCEPTED: You have formally accepted offer for ${applicationNo}. Please report to Security Desk on scheduled date with original documents.`,
  });
}

export async function notifyPassIssued(
  deps: { prisma: PrismaClient },
  applicationId: string,
  studentEmail: string,
  applicationNo: string,
  passNo: string,
) {
  return queueNotification(deps, {
    applicationId,
    to: studentEmail,
    template: `SECURITY_PASS_ISSUED: Security pass ${passNo} has been issued for application ${applicationNo}. Training is now active.`,
  });
}

export async function notifyCertificateIssued(
  deps: { prisma: PrismaClient },
  applicationId: string,
  studentEmail: string,
  applicationNo: string,
  serialNo: string,
) {
  return queueNotification(deps, {
    applicationId,
    to: studentEmail,
    template: `CERTIFICATE_ISSUED: Official Certificate ${serialNo} has been issued for your training at ADA. You can download or verify it online.`,
  });
}

/** Admin & HR chasing a sponsor for a candidate who has not advanced. */
export async function notifySponsorReminder(
  deps: { prisma: PrismaClient },
  applicationId: string,
  sponsorEmail: string,
  applicationNo: string,
  studentName: string,
  reason: string,
) {
  return queueNotification(deps, {
    applicationId,
    to: sponsorEmail,
    template: `SPONSOR_REMINDER: Application ${applicationNo} for ${studentName} needs your attention: ${reason}`,
  });
}
