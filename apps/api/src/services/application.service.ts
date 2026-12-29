import type { PrismaClient } from '@prisma/client';
import {
  canTransition,
  durationProblem,
  formatApplicationNo,
  isEditable,
  isLocked,
  maskAadhaar,
  permissionsForRole,
  type StudentDraftInput,
  type StudentEditInput,
  type StudentSubmitInput,
} from '@ada/shared';
import type { Env } from '../config/env.js';
import { hmacHex, sha256Hex } from '../lib/crypto.js';
import { ApiError, badRequest, conflict, forbidden, notFound } from '../lib/http.js';
import { writeAudit } from '../lib/audit.js';
import { readStoredFile, storeDocumentFile } from '../lib/storage.js';
import {
  notifyApplicationSubmitted,
  notifyOfferAccepted,
} from './notification.service.js';
import { generateApplicationSummaryPdf } from './pdf.service.js';

const hashAadhaar = (aadhaarLast4: string, env: Env, aadhaarFirst2?: string | null): string =>
  hmacHex(`${aadhaarFirst2 ?? ''}:${aadhaarLast4}`, env.SESSION_SECRET);

export const saveStudentDraft = async (
  deps: { prisma: PrismaClient; env: Env },
  applicationId: string,
  input: StudentDraftInput,
  ip: string | null,
) => {
  const application = await deps.prisma.application.findUnique({
    where: { id: applicationId },
    include: { student: true },
  });

  if (!application) throw notFound('APPLICATION_NOT_FOUND', 'Application not found');
  if (application.status !== 'IN_PROGRESS' && !isEditable(application.status)) {
    throw forbidden('EDIT_LOCKED', 'This application can no longer be edited as draft');
  }

  await deps.prisma.$transaction(async (tx) => {
    await tx.student.update({
      where: { id: application.studentId },
      data: {
        ...(input.fullName ? { fullName: input.fullName } : {}),
        ...(input.dob ? { dob: new Date(input.dob) } : {}),
        ...(input.fatherName ? { fatherName: input.fatherName } : {}),
        ...(input.gender ? { gender: input.gender } : {}),
        ...(input.nationality ? { nationality: input.nationality } : {}),
        ...(input.aadhaarLast4
          ? {
              aadhaarLast4: input.aadhaarLast4,
              aadhaarRefHash: hashAadhaar(
                input.aadhaarLast4,
                deps.env,
                input.aadhaarFirst2 ?? application.student.aadhaarFirst2,
              ),
            }
          : {}),
        ...(input.aadhaarFirst2 ? { aadhaarFirst2: input.aadhaarFirst2 } : {}),
        ...(input.phone ? { phone: input.phone } : {}),
        ...(input.altPhone !== undefined ? { altPhone: input.altPhone } : {}),
        ...(input.permanentAddress ? { permanentAddress: input.permanentAddress } : {}),
        ...(input.localAddress !== undefined ? { localAddress: input.localAddress } : {}),
        ...(input.collegeName ? { collegeName: input.collegeName } : {}),
        ...(input.universityName ? { universityName: input.universityName } : {}),
        ...(input.rollNumber ? { rollNumber: input.rollNumber } : {}),
        ...(input.collegeAddress ? { collegeAddress: input.collegeAddress } : {}),
        ...(input.collegePhone !== undefined ? { collegePhone: input.collegePhone } : {}),
        ...(input.collegeEmail !== undefined ? { collegeEmail: input.collegeEmail } : {}),
        ...(input.collegeFax !== undefined ? { collegeFax: input.collegeFax } : {}),
        ...(input.principalName !== undefined ? { principalName: input.principalName } : {}),
        ...(input.affiliationNo !== undefined ? { affiliationNo: input.affiliationNo } : {}),
        ...(input.aicteCode !== undefined ? { aicteCode: input.aicteCode } : {}),
        ...(input.dteCode !== undefined ? { dteCode: input.dteCode } : {}),
        ...(input.facultyName !== undefined ? { facultyName: input.facultyName } : {}),
        ...(input.facultyDesignation !== undefined ? { facultyDesignation: input.facultyDesignation } : {}),
        ...(input.facultyDepartment !== undefined ? { facultyDepartment: input.facultyDepartment } : {}),
        ...(input.facultyEmail !== undefined ? { facultyEmail: input.facultyEmail } : {}),
        ...(input.facultyPhone !== undefined ? { facultyPhone: input.facultyPhone } : {}),
        ...(input.category ? { category: input.category } : {}),
      },
    });

    await tx.application.update({
      where: { id: application.id },
      data: {
        ...(input.discipline ? { discipline: input.discipline } : {}),
        ...(input.branchCode ? { branchCode: input.branchCode } : {}),
        ...(input.degree ? { degree: input.degree } : {}),
        ...(input.semester ? { semester: input.semester } : {}),
        ...(input.yearOfStudy ? { yearOfStudy: input.yearOfStudy } : {}),
        ...(input.cgpa !== undefined && input.cgpa !== null ? { cgpa: input.cgpa } : {}),
        ...(input.durationWeeks ? { durationWeeks: input.durationWeeks } : {}),
        ...(input.startDate ? { startDate: new Date(input.startDate) } : {}),
        ...(input.endDate ? { endDate: new Date(input.endDate) } : {}),
        ...(input.topic ? { topic: input.topic } : {}),
        ...(input.synopsis ? { synopsis: input.synopsis } : {}),
        ...(input.achievements !== undefined ? { achievements: input.achievements } : {}),
        ...(input.referenceIssuedBy !== undefined ? { referenceIssuedBy: input.referenceIssuedBy } : {}),
        ...(input.employeeChildFlag !== undefined ? { employeeChildFlag: input.employeeChildFlag } : {}),
        lastEditedAt: new Date(),
      },
    });

    await writeAudit(tx as unknown as PrismaClient, {
      actorRole: 'STUDENT',
      action: 'APPLICATION_DRAFT_SAVED',
      entity: 'application',
      entityId: application.id,
      ip,
      zone: 'public',
    });
  });

  return { ok: true, message: 'Draft saved' };
};

export const submitStudentApplication = async (
  deps: { prisma: PrismaClient; env: Env },
  applicationId: string,
  input: StudentSubmitInput,
  ip: string | null,
) => {
  const application = await deps.prisma.application.findUnique({
    where: { id: applicationId },
    include: { student: true, documents: true },
  });

  if (!application) throw notFound('APPLICATION_NOT_FOUND', 'Application not found');
  if (application.status !== 'IN_PROGRESS' && application.status !== 'RETURNED_FOR_CORRECTION') {
    throw badRequest('CANNOT_SUBMIT', `Cannot submit application in status ${application.status}`);
  }

  // Non-negotiable Rule 10 & Rule 2: Scanned college recommendation letter must be uploaded
  const hasCollegeLetter = application.documents.some((d) => d.kind === 'COLLEGE_LETTER' && d.deletedAt === null);
  if (!hasCollegeLetter) {
    throw badRequest(
      'COLLEGE_LETTER_REQUIRED',
      'The signed and sealed recommendation letter from your college must be uploaded before submitting.',
    );
  }

  // Offline-format checklist (item 18): photo, marksheet, Aadhaar card and
  // college ID card are enclosed with the application, so all are required.
  const enclosed: { kind: string; label: string }[] = [
    { kind: 'PHOTO', label: 'passport-size photo (JPG)' },
    { kind: 'MARKSHEET', label: 'marksheet of all semesters (PDF)' },
    { kind: 'AADHAAR_CARD', label: 'copy of latest Aadhaar card (PDF)' },
    { kind: 'COLLEGE_ID_CARD', label: 'college ID card copy (PDF)' },
  ];
  const missingDocs = enclosed.filter(
    (e) => !application.documents.some((d) => d.kind === e.kind && d.deletedAt === null),
  );
  if (missingDocs.length > 0) {
    throw badRequest(
      'DOCUMENTS_REQUIRED',
      `Upload before submitting: ${missingDocs.map((m) => m.label).join(', ')}.`,
    );
  }

  // Guideline para 2: UG 12-20 weeks, PG 6-12 months. The form warns; this enforces.
  const durationIssue = durationProblem(application.level, input.durationWeeks, input.startDate, input.endDate);
  if (durationIssue) throw badRequest('DURATION_NOT_PERMITTED', durationIssue);

  const now = new Date();
  const aadhaarRefHash = hashAadhaar(input.aadhaarLast4, deps.env, input.aadhaarFirst2);

  // One Aadhaar per intake year. Checked up front so a duplicate is a clear
  // conflict, not a unique-constraint 500 (the DB constraint is the backstop).
  const duplicate = await deps.prisma.student.findFirst({
    where: {
      aadhaarRefHash,
      intakeYear: application.intakeYear,
      id: { not: application.studentId },
    },
    select: { id: true },
  });
  if (duplicate) {
    throw conflict(
      'AADHAAR_ALREADY_USED',
      'An application for this intake year already exists for these Aadhaar details.',
    );
  }

  const outcome = await deps.prisma.$transaction(async (tx) => {
    let applicationNo = application.applicationNo;

    // Allocate application number if this is first submission
    if (!applicationNo) {
      let found = false;
      while (!found) {
        const seqResult = await tx.$queryRaw<{ nextval: string }[]>`
          SELECT nextval('application_no_seq')::text AS nextval
        `;
        const seqNum = Number(seqResult[0]?.nextval ?? '1');
        const candidate = formatApplicationNo(application.entryChannel, application.intakeYear, seqNum);
        const exists = await tx.application.findUnique({
          where: { applicationNo: candidate },
          select: { id: true },
        });
        if (!exists) {
          applicationNo = candidate;
          found = true;
        }
      }
    }

    const nextRevision = application.revision + 1;

    // Update student details
    await tx.student.update({
      where: { id: application.studentId },
      data: {
        fullName: input.fullName,
        dob: new Date(input.dob),
        fatherName: input.fatherName,
        gender: input.gender,
        nationality: input.nationality,
        aadhaarFirst2: input.aadhaarFirst2,
        aadhaarLast4: input.aadhaarLast4,
        aadhaarRefHash,
        phone: input.phone,
        altPhone: input.altPhone ?? null,
        permanentAddress: input.permanentAddress,
        localAddress: input.localAddress || null,
        collegeName: input.collegeName,
        universityName: input.universityName,
        rollNumber: input.rollNumber,
        collegeAddress: input.collegeAddress,
        collegePhone: input.collegePhone,
        collegeEmail: input.collegeEmail ?? null,
        collegeFax: input.collegeFax ?? null,
        principalName: input.principalName ?? null,
        affiliationNo: input.affiliationNo ?? null,
        aicteCode: input.aicteCode ?? null,
        dteCode: input.dteCode ?? null,
        facultyName: input.facultyName ?? null,
        facultyDesignation: input.facultyDesignation ?? null,
        facultyDepartment: input.facultyDepartment ?? null,
        facultyEmail: input.facultyEmail ?? null,
        facultyPhone: input.facultyPhone ?? null,
        category: input.category,
      },
    });

    // Update application details
    const updated = await tx.application.update({
      where: { id: application.id },
      data: {
        applicationNo,
        discipline: input.discipline,
        branchCode: input.branchCode,
        degree: input.degree,
        semester: input.semester,
        yearOfStudy: input.yearOfStudy,
        cgpa: input.cgpa,
        durationWeeks: input.durationWeeks,
        startDate: new Date(input.startDate),
        endDate: new Date(input.endDate),
        topic: input.topic,
        synopsis: input.synopsis,
        achievements: input.achievements ?? null,
        referenceIssuedBy: input.referenceIssuedBy ?? null,
        employeeChildFlag: input.employeeChildFlag,
        status: 'SUBMITTED',
        revision: nextRevision,
        submittedAt: application.submittedAt ?? now,
        lastEditedAt: now,
      },
      include: { student: true, lab: true, sponsor: true, documents: true },
    });

    const snapshot = {
      applicationNo,
      status: 'SUBMITTED',
      revision: nextRevision,
      student: {
        fullName: input.fullName,
        dob: input.dob,
        fatherName: input.fatherName,
        gender: input.gender,
        nationality: input.nationality,
        aadhaarFirst2: input.aadhaarFirst2,
        aadhaarLast4: input.aadhaarLast4,
        phone: input.phone,
        altPhone: input.altPhone,
        permanentAddress: input.permanentAddress,
        localAddress: input.localAddress || null,
        collegeName: input.collegeName,
        universityName: input.universityName,
        rollNumber: input.rollNumber,
        collegeAddress: input.collegeAddress,
        collegePhone: input.collegePhone,
        collegeEmail: input.collegeEmail ?? null,
        collegeFax: input.collegeFax ?? null,
        principalName: input.principalName ?? null,
        affiliationNo: input.affiliationNo ?? null,
        aicteCode: input.aicteCode ?? null,
        dteCode: input.dteCode ?? null,
        facultyName: input.facultyName ?? null,
        facultyDesignation: input.facultyDesignation ?? null,
        facultyDepartment: input.facultyDepartment ?? null,
        facultyEmail: input.facultyEmail ?? null,
        facultyPhone: input.facultyPhone ?? null,
        category: input.category,
      },
      academic: {
        discipline: input.discipline,
        branchCode: input.branchCode,
        degree: input.degree,
        semester: input.semester,
        yearOfStudy: input.yearOfStudy,
        cgpa: input.cgpa,
        achievements: input.achievements ?? null,
        referenceIssuedBy: input.referenceIssuedBy ?? null,
      },
      project: {
        durationWeeks: input.durationWeeks,
        startDate: input.startDate,
        endDate: input.endDate,
        topic: input.topic,
        synopsis: input.synopsis,
        employeeChildFlag: input.employeeChildFlag,
      },
    };

    const snapshotStr = JSON.stringify(snapshot);
    const snapshotHash = sha256Hex(snapshotStr);

    await tx.applicationRevision.create({
      data: {
        applicationId: application.id,
        revisionNo: nextRevision,
        snapshotJson: snapshot,
        changedFields: ['INITIAL_SUBMISSION'],
        sha256: snapshotHash,
        ip,
      },
    });

    await writeAudit(tx as unknown as PrismaClient, {
      actorRole: 'STUDENT',
      action: 'APPLICATION_SUBMITTED',
      entity: 'application',
      entityId: application.id,
      after: { applicationNo, revision: nextRevision, status: 'SUBMITTED' },
      ip,
      zone: 'public',
    });

    return updated;
  });

  if (application.sponsorId) {
    const sponsor = await deps.prisma.sponsor.findUnique({
      where: { id: application.sponsorId },
    });
    await notifyApplicationSubmitted(
      { prisma: deps.prisma },
      application.id,
      application.student.email,
      sponsor?.officialEmail ?? null,
      outcome.applicationNo!,
      input.fullName,
    );
  }

  return {
    ok: true,
    applicationNo: outcome.applicationNo,
    status: outcome.status,
    revision: outcome.revision,
  };
};

export const editSubmittedApplication = async (
  deps: { prisma: PrismaClient },
  applicationId: string,
  input: StudentEditInput,
  ip: string | null,
) => {
  const application = await deps.prisma.application.findUnique({
    where: { id: applicationId },
    include: { student: true },
  });

  if (!application) throw notFound('APPLICATION_NOT_FOUND', 'Application not found');

  // Rule 8: Editing locks when screening starts (HR_SCREENING)
  if (isLocked(application.status)) {
    throw forbidden(
      'EDIT_LOCKED',
      'Editing is closed. Admin & HR has started screening this packet.',
    );
  }

  if (!isEditable(application.status)) {
    throw badRequest('CANNOT_EDIT', `Edits are not permitted in status ${application.status}`);
  }

  // Optimistic concurrency: client must provide current revision
  if (input.revision !== application.revision) {
    throw conflict(
      'REVISION_MISMATCH',
      'This application was modified on another device or window. Please refresh and try again.',
    );
  }

  // The edited period must still fit the guideline duration for the level.
  if (input.durationWeeks !== undefined || input.startDate !== undefined || input.endDate !== undefined) {
    const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
    const problem = durationProblem(
      application.level,
      input.durationWeeks ?? application.durationWeeks,
      input.startDate ?? iso(application.startDate),
      input.endDate ?? iso(application.endDate),
    );
    if (problem) throw badRequest('DURATION_NOT_PERMITTED', problem);
  }

  const changedFields: string[] = [];
  const studentUpdates: Record<string, unknown> = {};
  const appUpdates: Record<string, unknown> = {};

  if (input.phone !== undefined && input.phone !== application.student.phone) {
    studentUpdates.phone = input.phone;
    changedFields.push('phone');
  }
  if (input.altPhone !== undefined && input.altPhone !== application.student.altPhone) {
    studentUpdates.altPhone = input.altPhone;
    changedFields.push('altPhone');
  }
  if (input.permanentAddress !== undefined && input.permanentAddress !== application.student.permanentAddress) {
    studentUpdates.permanentAddress = input.permanentAddress;
    changedFields.push('permanentAddress');
  }
  if (input.localAddress !== undefined && input.localAddress !== application.student.localAddress) {
    studentUpdates.localAddress = input.localAddress;
    changedFields.push('localAddress');
  }
  for (const key of [
    'collegeName',
    'universityName',
    'rollNumber',
    'collegeAddress',
    'collegePhone',
    'collegeEmail',
    'collegeFax',
    'principalName',
    'affiliationNo',
    'aicteCode',
    'dteCode',
    'facultyName',
    'facultyDesignation',
    'facultyDepartment',
    'facultyEmail',
    'facultyPhone',
    'category',
  ] as const) {
    const value = input[key];
    if (value !== undefined && value !== application.student[key]) {
      studentUpdates[key] = value;
      changedFields.push(key);
    }
  }

  if (input.discipline !== undefined && input.discipline !== application.discipline) {
    appUpdates.discipline = input.discipline;
    changedFields.push('discipline');
  }
  if (input.branchCode !== undefined && input.branchCode !== application.branchCode) {
    appUpdates.branchCode = input.branchCode;
    changedFields.push('branchCode');
  }
  if (input.degree !== undefined && input.degree !== application.degree) {
    appUpdates.degree = input.degree;
    changedFields.push('degree');
  }
  if (input.semester !== undefined && input.semester !== application.semester) {
    appUpdates.semester = input.semester;
    changedFields.push('semester');
  }
  if (input.yearOfStudy !== undefined && input.yearOfStudy !== application.yearOfStudy) {
    appUpdates.yearOfStudy = input.yearOfStudy;
    changedFields.push('yearOfStudy');
  }
  if (input.cgpa !== undefined && Number(input.cgpa) !== Number(application.cgpa)) {
    appUpdates.cgpa = input.cgpa;
    changedFields.push('cgpa');
  }
  if (input.durationWeeks !== undefined && input.durationWeeks !== application.durationWeeks) {
    appUpdates.durationWeeks = input.durationWeeks;
    changedFields.push('durationWeeks');
  }
  if (input.startDate !== undefined && input.startDate !== application.startDate?.toISOString().slice(0, 10)) {
    appUpdates.startDate = new Date(input.startDate);
    changedFields.push('startDate');
  }
  if (input.endDate !== undefined && input.endDate !== application.endDate?.toISOString().slice(0, 10)) {
    appUpdates.endDate = new Date(input.endDate);
    changedFields.push('endDate');
  }
  if (input.topic !== undefined && input.topic !== application.topic) {
    appUpdates.topic = input.topic;
    changedFields.push('topic');
  }
  if (input.synopsis !== undefined && input.synopsis !== application.synopsis) {
    appUpdates.synopsis = input.synopsis;
    changedFields.push('synopsis');
  }
  if (input.achievements !== undefined && input.achievements !== application.achievements) {
    appUpdates.achievements = input.achievements;
    changedFields.push('achievements');
  }
  if (input.referenceIssuedBy !== undefined && input.referenceIssuedBy !== application.referenceIssuedBy) {
    appUpdates.referenceIssuedBy = input.referenceIssuedBy;
    changedFields.push('referenceIssuedBy');
  }
  if (input.employeeChildFlag !== undefined && input.employeeChildFlag !== application.employeeChildFlag) {
    appUpdates.employeeChildFlag = input.employeeChildFlag;
    changedFields.push('employeeChildFlag');
  }

  if (changedFields.length === 0) {
    return { ok: true, message: 'No changes detected', revision: application.revision };
  }

  const nextRevision = application.revision + 1;
  const now = new Date();

  await deps.prisma.$transaction(async (tx) => {
    if (Object.keys(studentUpdates).length > 0) {
      await tx.student.update({
        where: { id: application.studentId },
        data: studentUpdates,
      });
    }

    const updated = await tx.application.update({
      where: { id: application.id },
      data: {
        ...appUpdates,
        revision: nextRevision,
        lastEditedAt: now,
      },
      include: { student: true },
    });

    const snapshot = {
      applicationNo: updated.applicationNo,
      status: updated.status,
      revision: nextRevision,
      student: {
        fullName: updated.student.fullName,
        phone: updated.student.phone,
        altPhone: updated.student.altPhone,
        permanentAddress: updated.student.permanentAddress,
        localAddress: updated.student.localAddress,
      },
      academic: {
        discipline: updated.discipline,
        branchCode: updated.branchCode,
        degree: updated.degree,
        semester: updated.semester,
        yearOfStudy: updated.yearOfStudy,
        cgpa: updated.cgpa,
      },
      project: {
        durationWeeks: updated.durationWeeks,
        startDate: updated.startDate,
        endDate: updated.endDate,
        topic: updated.topic,
        synopsis: updated.synopsis,
        employeeChildFlag: updated.employeeChildFlag,
      },
    };

    const snapshotHash = sha256Hex(JSON.stringify(snapshot));

    await tx.applicationRevision.create({
      data: {
        applicationId: application.id,
        revisionNo: nextRevision,
        snapshotJson: snapshot,
        changedFields,
        sha256: snapshotHash,
        ip,
      },
    });

    await writeAudit(tx as unknown as PrismaClient, {
      actorRole: 'STUDENT',
      action: 'APPLICATION_EDITED',
      entity: 'application',
      entityId: application.id,
      before: { revision: application.revision },
      after: { revision: nextRevision, changedFields },
      ip,
      zone: 'public',
    });
  });

  return { ok: true, revision: nextRevision, changedFields };
};

export const withdrawStudentApplication = async (
  deps: { prisma: PrismaClient },
  applicationId: string,
  ip: string | null,
) => {
  const application = await deps.prisma.application.findUnique({
    where: { id: applicationId },
  });

  if (!application) throw notFound('APPLICATION_NOT_FOUND', 'Application not found');
  if (!canTransition(application.status, 'WITHDRAWN')) {
    throw badRequest('CANNOT_WITHDRAW', `Cannot withdraw application in status ${application.status}`);
  }

  await deps.prisma.$transaction(async (tx) => {
    await tx.application.update({
      where: { id: application.id },
      data: {
        status: 'WITHDRAWN',
        withdrawnAt: new Date(),
      },
    });

    await writeAudit(tx as unknown as PrismaClient, {
      actorRole: 'STUDENT',
      action: 'APPLICATION_WITHDRAWN',
      entity: 'application',
      entityId: application.id,
      before: { status: application.status },
      after: { status: 'WITHDRAWN' },
      ip,
      zone: 'public',
    });
  });

  return { ok: true, status: 'WITHDRAWN' };
};

export const respondToStudentOffer = async (
  deps: { prisma: PrismaClient },
  applicationId: string,
  response: 'ACCEPT' | 'DECLINE',
  ip: string | null,
) => {
  const application = await deps.prisma.application.findUnique({
    where: { id: applicationId },
    include: { offer: true },
  });

  if (!application) throw notFound('APPLICATION_NOT_FOUND', 'Application not found');
  if (application.status !== 'OFFER_ISSUED' || !application.offer) {
    throw badRequest('NO_ACTIVE_OFFER', 'No active offer available to accept/decline');
  }

  const now = new Date();

  await deps.prisma.$transaction(async (tx) => {
    if (response === 'ACCEPT') {
      await tx.offer.update({
        where: { id: application.offer!.id },
        data: { acceptedAt: now },
      });

      await tx.application.update({
        where: { id: application.id },
        data: { status: 'ACCEPTED' },
      });

      await writeAudit(tx as unknown as PrismaClient, {
        actorRole: 'STUDENT',
        action: 'OFFER_ACCEPTED',
        entity: 'application',
        entityId: application.id,
        before: { status: 'OFFER_ISSUED' },
        after: { status: 'ACCEPTED' },
        ip,
        zone: 'public',
      });
    } else {
      await tx.offer.update({
        where: { id: application.offer!.id },
        data: { declinedAt: now },
      });

      await tx.application.update({
        where: { id: application.id },
        data: { status: 'WITHDRAWN' },
      });

      await writeAudit(tx as unknown as PrismaClient, {
        actorRole: 'STUDENT',
        action: 'OFFER_DECLINED',
        entity: 'application',
        entityId: application.id,
        before: { status: 'OFFER_ISSUED' },
        after: { status: 'WITHDRAWN' },
        ip,
        zone: 'public',
      });
    }
  });

  if (response === 'ACCEPT') {
    const student = await deps.prisma.student.findUnique({
      where: { id: application.studentId },
    });
    if (student?.email) {
      await notifyOfferAccepted(
        { prisma: deps.prisma },
        application.id,
        student.email,
        application.applicationNo || application.id,
      );
    }
  }

  return { ok: true, status: response === 'ACCEPT' ? 'ACCEPTED' : 'WITHDRAWN' };
};

export const uploadStudentDocument = async (
  deps: { prisma: PrismaClient; env: Env },
  applicationId: string,
  input: {
    kind: any;
    fileName: string;
    mime: string;
    size: number;
    contentBase64: string;
  },
  ip: string | null,
) => {
  const application = await deps.prisma.application.findUnique({
    where: { id: applicationId },
  });

  if (!application) throw notFound('APPLICATION_NOT_FOUND', 'Application not found');
  const reportingUpload = ['ACCEPTED', 'DOCUMENT_VERIFIED'].includes(application.status);
  const reportingKinds = ['POLICE_CLEARANCE', 'ID_PROOF', 'UNDERTAKING'];
  if (reportingUpload) {
    if (!reportingKinds.includes(input.kind)) {
      throw forbidden('UPLOAD_LOCKED', 'Only reporting documents can be uploaded at this stage');
    }
  } else if (isLocked(application.status)) {
    throw forbidden('UPLOAD_LOCKED', 'Documents cannot be uploaded once screening starts');
  }

  const buffer = Buffer.from(input.contentBase64, 'base64');
  if (buffer.length === 0) throw badRequest('EMPTY_FILE', 'The uploaded file is empty');

  // Receiving formats, per the offline process: the photo is a JPG, every
  // other enclosed document is a PDF. Trust the bytes, not the file name.
  const sniffedPdf = buffer.length > 4 && buffer.subarray(0, 4).toString('ascii') === '%PDF';
  const sniffedJpeg = buffer.length > 2 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const expectsJpeg = input.kind === 'PHOTO';
  if (expectsJpeg && !sniffedJpeg) {
    throw badRequest('DOCUMENT_FORMAT_NOT_ALLOWED', 'The passport-size photo must be a JPG photo.');
  }
  if (!expectsJpeg && input.kind !== 'OTHER' && !sniffedPdf) {
    throw badRequest('DOCUMENT_FORMAT_NOT_ALLOWED', 'This document must be uploaded as a PDF.');
  }
  if (buffer.length > 10 * 1024 * 1024) {
    throw badRequest('FILE_TOO_LARGE', 'Documents may not be larger than 10 MB');
  }

  // The bytes land on the volume first: a database row pointing at a file that
  // was never written is worse than a file with no row.
  const stored = await storeDocumentFile(deps.env, {
    applicationId,
    kind: input.kind,
    fileName: input.fileName,
    buffer,
  });
  const { storageKey, sha256 } = stored;

  const result = await deps.prisma.$transaction(async (tx) => {
    // Versioned documents: check existing version
    const existing = await tx.document.findFirst({
      where: { applicationId: application.id, kind: input.kind, deletedAt: null },
      orderBy: { version: 'desc' },
    });

    const nextVersion = existing ? existing.version + 1 : 1;

    const file = await tx.fileObject.create({
      data: {
        storageKey,
        mime: expectsJpeg ? 'image/jpeg' : sniffedPdf ? 'application/pdf' : input.mime,
        // Trust the bytes, not the declared size: they are the same thing the
        // hash and the storage key were computed from.
        size: stored.size,
        sha256,
        uploadedBy: 'STUDENT',
        // No scanner in v1 (M7). PENDING is the honest status: the file exists and
        // is downloadable by staff, but nothing has inspected it.
        scanStatus: 'PENDING',
      },
    });

    const doc = await tx.document.create({
      data: {
        applicationId: application.id,
        kind: input.kind,
        version: nextVersion,
        supersedesId: existing?.id ?? null,
        fileId: file.id,
        sha256,
      },
    });

    await writeAudit(tx as unknown as PrismaClient, {
      actorRole: 'STUDENT',
      action: 'DOCUMENT_UPLOADED',
      entity: 'document',
      entityId: doc.id,
      after: { kind: input.kind, version: nextVersion, sha256 },
      ip,
      zone: 'public',
    });

    return doc;
  });

  return {
    id: result.id,
    kind: result.kind,
    version: result.version,
    sha256: result.sha256,
    uploadedAt: result.uploadedAt,
    size: stored.size,
  };
};

/** The bytes for one document of one application, for the student's own session. */
export const readStudentDocument = async (
  deps: { prisma: PrismaClient; env: Env },
  applicationId: string,
  documentId: string,
) => {
  const document = await deps.prisma.document.findFirst({
    where: { id: documentId, applicationId, deletedAt: null },
  });
  if (!document) throw notFound('DOCUMENT_NOT_FOUND', 'No such document on this application');

  const file = await deps.prisma.fileObject.findFirst({ where: { id: document.fileId, deletedAt: null } });
  if (!file) throw notFound('FILE_MISSING', 'The stored copy of this document is missing');

  const buffer = await readStoredFile(deps.env, file.storageKey);
  return { document, file, buffer };
};

export const getPublicStatusCheck = async (
  deps: { prisma: PrismaClient },
  applicationNo: string,
  dob: string,
) => {
  const parsedDob = new Date(`${dob}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || Number.isNaN(parsedDob.getTime()) || parsedDob.toISOString().slice(0, 10) !== dob) {
    throw badRequest('INVALID_DOB', 'Date of Birth must be a valid date in YYYY-MM-DD format');
  }
  const dateOfBirth = parsedDob;
  const application = await deps.prisma.application.findFirst({
    where: {
      applicationNo,
      student: {
        dob: dateOfBirth,
      },
      deletedAt: null,
    },
    include: {
      student: { select: { fullName: true } },
      lab: { select: { name: true, code: true } },
    },
  });

  if (!application) {
    throw notFound(
      'APPLICATION_NOT_FOUND',
      'No application matches that application number and date of birth.',
    );
  }

  return {
    applicationNo: application.applicationNo,
    candidateName: application.student.fullName,
    lab: `${application.lab.name} (${application.lab.code})`,
    level: application.level,
    status: application.status,
    submittedAt: application.submittedAt,
  };
};

/** Seeded rows may store the issuer's user id; live rows store the name. */
export const issuerDisplayName = async (
  prisma: PrismaClient,
  issuedBy: string | null | undefined,
): Promise<string> => {
  if (!issuedBy) return 'Director (Admin & HR)';
  // Live rows already hold the staff name. Only an id (cuid) needs a lookup,
  // and the public-zone role cannot read the users table.
  const looksLikeUserId = /^c[a-z0-9]{20,}$/.test(issuedBy);
  if (!looksLikeUserId) {
    try {
      const user = await prisma.user.findUnique({ where: { id: issuedBy }, select: { name: true } });
      if (user?.name) return user.name;
    } catch {
      // Public zone: name is already display-ready.
    }
    return issuedBy;
  }
  try {
    const user = await prisma.user.findUnique({ where: { id: issuedBy }, select: { name: true } });
    if (user?.name) return user.name;
  } catch {
    // Public zone cannot resolve legacy seeded ids.
  }
  return 'Director (Admin & HR)';
};

export const verifyCertificatePublic = async (
  deps: { prisma: PrismaClient },
  serialNo: string,
) => {
  const certificate = await deps.prisma.certificate.findUnique({
    where: { serialNo },
    include: {
      application: {
        include: {
          student: true,
          lab: true,
        },
      },
    },
  });

  if (!certificate || certificate.revokedAt) {
    throw notFound('CERTIFICATE_NOT_FOUND', 'Certificate serial number not recognized or has been revoked');
  }

  const app = certificate.application;

  return {
    valid: true,
    serialNo: certificate.serialNo,
    issuedAt: certificate.issuedAt,
    traineeName: app.student.fullName,
    degree: app.degree,
    discipline: app.discipline,
    topic: app.topic,
    lab: app.lab.name,
    startDate: app.startDate,
    endDate: app.endDate,
  };
};

export const loadDetailedStudentApplication = async (
  deps: { prisma: PrismaClient },
  applicationId: string,
) => {
  const row = await deps.prisma.application.findFirst({
    where: { id: applicationId, deletedAt: null },
    include: {
      student: true,
      lab: true,
      sponsor: true,
      documents: {
        where: { deletedAt: null },
        orderBy: { uploadedAt: 'desc' },
      },
      offer: true,
      certificate: true,
      revisions: {
        orderBy: { revisionNo: 'desc' },
        select: {
          revisionNo: true,
          changedFields: true,
          sha256: true,
          submittedAt: true,
        },
      },
    },
  });

  if (!row) throw notFound('APPLICATION_NOT_FOUND', 'Application not found');

  // What Admin & HR or the Director wrote to the student, shown only while it
  // still applies (a stale correction note must not linger after resubmission).
  const staffNote =
    row.status === 'RETURNED_FOR_CORRECTION' || row.status === 'REJECTED_ELIGIBILITY' || row.status === 'REJECTED'
      ? row.rejectionReasonCode
      : row.status === 'CANCELLED'
        ? row.cancellationReason
        : null;

  return {
    id: row.id,
    applicationNo: row.applicationNo,
    status: row.status,
    staffNote,
    entryChannel: row.entryChannel,
    level: row.level,
    intakeYear: row.intakeYear,
    lab: { code: row.lab.code, name: row.lab.name },
    sponsorName: row.sponsor?.fullName ?? null,
    student: {
      fullName: row.student.fullName,
      dob: row.student.dob?.toISOString().split('T')[0] ?? null,
      fatherName: row.student.fatherName,
      gender: row.student.gender,
      nationality: row.student.nationality,
      email: row.student.email,
      phone: row.student.phone,
      altPhone: row.student.altPhone,
      permanentAddress: row.student.permanentAddress,
      localAddress: row.student.localAddress,
      collegeName: row.student.collegeName,
      universityName: row.student.universityName,
      rollNumber: row.student.rollNumber,
      collegeAddress: row.student.collegeAddress,
      collegePhone: row.student.collegePhone,
      collegeEmail: row.student.collegeEmail,
      collegeFax: row.student.collegeFax,
      principalName: row.student.principalName,
      affiliationNo: row.student.affiliationNo,
      aicteCode: row.student.aicteCode,
      dteCode: row.student.dteCode,
      facultyName: row.student.facultyName,
      facultyDesignation: row.student.facultyDesignation,
      facultyDepartment: row.student.facultyDepartment,
      facultyEmail: row.student.facultyEmail,
      facultyPhone: row.student.facultyPhone,
      category: row.student.category,
      aadhaarFirst2: row.student.aadhaarFirst2,
      aadhaarLast4: row.student.aadhaarLast4,
      aadhaarMasked: maskAadhaar(row.student.aadhaarLast4, row.student.aadhaarFirst2),
    },
    academic: {
      discipline: row.discipline,
      branchCode: row.branchCode,
      degree: row.degree,
      semester: row.semester,
      yearOfStudy: row.yearOfStudy,
      cgpa: row.cgpa ? Number(row.cgpa) : null,
      achievements: row.achievements,
      referenceIssuedBy: row.referenceIssuedBy,
    },
    project: {
      durationWeeks: row.durationWeeks,
      startDate: row.startDate?.toISOString().split('T')[0] ?? null,
      endDate: row.endDate?.toISOString().split('T')[0] ?? null,
      topic: row.topic,
      synopsis: row.synopsis,
      employeeChildFlag: row.employeeChildFlag,
    },
    documents: row.documents.map((d) => ({
      id: d.id,
      kind: d.kind,
      version: d.version,
      sha256: d.sha256,
      verifiedBy: d.verifiedBy,
      verifiedAt: d.verifiedAt,
      uploadedAt: d.uploadedAt,
    })),
    offer: row.offer
      ? {
          id: row.offer.id,
          issuedAt: row.offer.issuedAt,
          reportingDate: row.offer.reportingDate?.toISOString().split('T')[0] ?? null,
          acceptedAt: row.offer.acceptedAt,
          declinedAt: row.offer.declinedAt,
        }
      : null,
    certificate: row.certificate
      ? {
          serialNo: row.certificate.serialNo,
          issuedAt: row.certificate.issuedAt,
        }
      : null,
    revisions: row.revisions,
    revision: row.revision,
    submittedAt: row.submittedAt,
    editable: isEditable(row.status) || row.status === 'IN_PROGRESS',
    locked: isLocked(row.status),
    lockNotice: isLocked(row.status)
      ? row.status === 'HR_SCREENING'
        ? 'Admin & HR has started screening, so the application can no longer be changed.'
        : 'The application can no longer be changed.'
      : null,
    permissions: permissionsForRole('STUDENT'),
  };
};

/** Build the Page 7 Application PDF for both student review and staff printouts. */
export const buildApplicationSummaryPdf = async (
  deps: { prisma: PrismaClient; env: Env },
  applicationId: string,
): Promise<{ applicationNo: string | null; pdfBytes: Uint8Array }> => {
  const app = await deps.prisma.application.findUnique({
    where: { id: applicationId },
    include: {
      student: true,
      lab: true,
      sponsor: true,
      documents: { where: { deletedAt: null }, orderBy: { uploadedAt: 'desc' } },
    },
  });
  if (!app) throw notFound('NOT_FOUND', 'Application not found');

  let photoBytes: Uint8Array | null = null;
  const photoDoc = app.documents.find((d) => d.kind === 'PHOTO');
  if (photoDoc) {
    const file = await deps.prisma.fileObject.findFirst({ where: { id: photoDoc.fileId, deletedAt: null } });
    if (file) {
      try {
        photoBytes = await readStoredFile(deps.env, file.storageKey);
      } catch {
        photoBytes = null;
      }
    }
  }

  const has = (kind: string) => app.documents.some((d) => d.kind === kind);
  const pdfBytes = await generateApplicationSummaryPdf({
    applicationNo: app.applicationNo || 'Draft',
    intakeYear: app.intakeYear,
    studentName: app.student.fullName,
    fatherName: app.student.fatherName,
    email: app.student.email,
    phone: app.student.phone,
    altPhone: app.student.altPhone,
    gender: app.student.gender,
    dob: app.student.dob ? app.student.dob.toISOString().slice(0, 10) : '',
    nationality: app.student.nationality,
    category: app.student.category,
    aadhaarMasked: maskAadhaar(app.student.aadhaarLast4, app.student.aadhaarFirst2),
    permanentAddress: app.student.permanentAddress,
    localAddress: app.student.localAddress,
    collegeName: app.student.collegeName || 'Accredited Institution',
    collegeAddress: app.student.collegeAddress,
    collegePhone: app.student.collegePhone,
    universityName: app.student.universityName,
    rollNumber: app.student.rollNumber,
    degree: app.degree || '',
    discipline: app.discipline || '',
    branchCode: app.branchCode || '',
    semester: app.semester || '',
    yearOfStudy: app.yearOfStudy || '',
    cgpa: app.cgpa ? String(app.cgpa) : '',
    achievements: app.achievements,
    referenceIssuedBy: app.referenceIssuedBy,
    level: app.level,
    sponsorName: app.sponsor?.fullName ?? 'Employee',
    labName: app.lab.name,
    durationWeeks: app.durationWeeks,
    startDate: app.startDate ? app.startDate.toISOString().slice(0, 10) : null,
    endDate: app.endDate ? app.endDate.toISOString().slice(0, 10) : null,
    topic: app.topic,
    synopsis: app.synopsis,
    employeeChildFlag: app.employeeChildFlag,
    status: app.status,
    submittedAt: app.submittedAt ? app.submittedAt.toISOString() : null,
    photoBytes,
    documentsChecklist: {
      collegeLetter: has('COLLEGE_LETTER'),
      marksheet: has('MARKSHEET'),
      aadhaarCard: has('AADHAAR_CARD'),
      collegeIdCard: has('COLLEGE_ID_CARD'),
      photo: has('PHOTO'),
      undertaking: has('UNDERTAKING'),
    },
  });

  return { applicationNo: app.applicationNo, pdfBytes };
};
