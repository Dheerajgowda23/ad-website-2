import { Router } from 'express';
import type { AppDeps } from '../../types.js';
import { ApiError, badRequest } from '../../lib/http.js';
import { makeRequireStudent } from '../../middleware/auth.js';
import {
  studentDraftSchema,
  studentSubmitSchema,
  studentEditSchema,
  documentUploadSchema,
  durationProblem,
  maskAadhaar,
} from '@ada/shared';
import {
  loadDetailedStudentApplication,
  saveStudentDraft,
  submitStudentApplication,
  editSubmittedApplication,
  withdrawStudentApplication,
  respondToStudentOffer,
  uploadStudentDocument,
  readStudentDocument,
  buildApplicationSummaryPdf,
  issuerDisplayName,
} from '../../services/application.service.js';
import { downloadName } from '../../lib/storage.js';
import {
  generateCoveringLetterPdf,
  generateRecommendationLetterTemplatePdf,
  generateUndertakingPdf,
  generateOfferLetterPdf,
  generateCertificatePdf,
} from '../../services/pdf.service.js';

export const publicApplicationRouter = (deps: AppDeps): Router => {
  const router = Router();

  // All endpoints require a live public session scoped to an application
  router.use(makeRequireStudent(deps));

  router.get('/', async (_req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const applicationId = String(res.locals.applicationId ?? '');
      const view = await loadDetailedStudentApplication({ prisma: deps.prisma }, applicationId);
      res.json({ application: view });
    } catch (err) {
      next(err);
    }
  });

  router.put('/draft', async (req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const applicationId = String(res.locals.applicationId ?? '');
      const parsed = studentDraftSchema.parse(req.body);
      const result = await saveStudentDraft(
        { prisma: deps.prisma, env: deps.env },
        applicationId,
        parsed,
        req.ip ?? null,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/submit', async (req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const applicationId = String(res.locals.applicationId ?? '');
      const parsed = studentSubmitSchema.parse(req.body);
      const result = await submitStudentApplication(
        { prisma: deps.prisma, env: deps.env },
        applicationId,
        parsed,
        req.ip ?? null,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/', async (req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const applicationId = String(res.locals.applicationId ?? '');
      const parsed = studentEditSchema.parse(req.body);
      const result = await editSubmittedApplication(
        { prisma: deps.prisma },
        applicationId,
        parsed,
        req.ip ?? null,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/withdraw', async (req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const applicationId = String(res.locals.applicationId ?? '');
      const result = await withdrawStudentApplication(
        { prisma: deps.prisma },
        applicationId,
        req.ip ?? null,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/offer/respond', async (req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const applicationId = String(res.locals.applicationId ?? '');
      // Declining is final, so only an explicit DECLINE declines.
      const response = req.body?.response;
      if (response !== 'ACCEPT' && response !== 'DECLINE') {
        throw badRequest('INVALID_RESPONSE', 'Respond with ACCEPT or DECLINE');
      }
      const result = await respondToStudentOffer(
        { prisma: deps.prisma },
        applicationId,
        response,
        req.ip ?? null,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/documents', async (req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const applicationId = String(res.locals.applicationId ?? '');
      const parsed = documentUploadSchema.parse(req.body);
      const result = await uploadStudentDocument(
        { prisma: deps.prisma, env: deps.env },
        applicationId,
        parsed,
        req.ip ?? null,
      );
      res.status(201).json({ document: result });
    } catch (err) {
      next(err);
    }
  });

  // Download a document the student uploaded (own application only: the id comes
  // from the session, never from the request).
  router.get('/documents/:documentId/download', async (req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const applicationId = String(res.locals.applicationId ?? '');
      const { document, file, buffer } = await readStudentDocument(
        { prisma: deps.prisma, env: deps.env },
        applicationId,
        String(req.params.documentId),
      );

      res.setHeader('Content-Type', file.mime || 'application/octet-stream');
      // ?inline=1 previews the student's own upload in the browser (PDF viewer
      // or photo); without it, it downloads as a file.
      const disposition = req.query.inline === '1' ? 'inline' : 'attachment';
      res.setHeader(
        'Content-Disposition',
        `${disposition}; filename="${downloadName(document.kind, file.storageKey.split('/').pop() ?? 'document')}"`,
      );
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(buffer);
    } catch (err) {
      next(err);
    }
  });

  // Pre-filled templates are generated from the saved application, so they
  // are only issued once the details they print are actually there. The
  // student portal saves the draft first, then opens the template.
  const templateAppOrThrow = async (applicationId: string) => {
    const app = await deps.prisma!.application.findUnique({
      where: { id: applicationId },
      include: { student: true, lab: true, sponsor: true },
    });
    if (!app) throw badRequest('NOT_FOUND', 'Application not found');
    const required: [string, unknown][] = [
      ['full name', app.student.fullName],
      ['date of birth', app.student.dob],
      ['father’s name', app.student.fatherName],
      ['gender', app.student.gender],
      ['category', app.student.category],
      ['mobile number', app.student.phone],
      ['permanent address', app.student.permanentAddress],
      ['college name', app.student.collegeName],
      ['university name', app.student.universityName],
      ['roll number', app.student.rollNumber],
      ['college address', app.student.collegeAddress],
      ['college contact number', app.student.collegePhone],
      ['college email id', app.student.collegeEmail],
      ['college fax number', app.student.collegeFax],
      ['Principal / HOD name', app.student.principalName],
      ['university affiliation number', app.student.affiliationNo],
      ['AICTE permanent code', app.student.aicteCode],
      ['DTE code', app.student.dteCode],
      ['faculty coordinator name', app.student.facultyName],
      ['faculty coordinator designation', app.student.facultyDesignation],
      ['faculty coordinator department', app.student.facultyDepartment],
      ['faculty coordinator email id', app.student.facultyEmail],
      ['faculty coordinator contact number', app.student.facultyPhone],
      ['discipline', app.discipline],
      ['branch code', app.branchCode],
      ['degree', app.degree],
      ['semester', app.semester],
      ['year of study', app.yearOfStudy],
      ['CGPA', app.cgpa],
      ['duration', app.durationWeeks],
      ['start date', app.startDate],
      ['end date', app.endDate],
      ['proposed project topic', app.topic],
      ['synopsis', app.synopsis],
      ['Aadhaar first 2 digits', app.student.aadhaarFirst2],
      ['Aadhaar last 4 digits', app.student.aadhaarLast4],
    ];
    const missing = required.filter(([, v]) => v === null || v === undefined || v === '').map(([label]) => label);
    if (missing.length > 0) {
      throw badRequest(
        'TEMPLATE_DETAILS_INCOMPLETE',
        `Fill every field before downloading the letter. Missing: ${missing.join(', ')}.`,
      );
    }
    const startIso = app.startDate?.toISOString().slice(0, 10) ?? null;
    const endIso = app.endDate?.toISOString().slice(0, 10) ?? null;
    const durationIssue = durationProblem(app.level, app.durationWeeks, startIso, endIso);
    if (durationIssue) {
      throw badRequest('TEMPLATE_DETAILS_INVALID', durationIssue);
    }
    const synopsisWords = (app.synopsis ?? '').trim().split(/\s+/).filter(Boolean).length;
    if (synopsisWords > 150) {
      throw badRequest('TEMPLATE_DETAILS_INVALID', 'Synopsis must not exceed 150 words.');
    }
    return app;
  };

  const templateData = (app: NonNullable<Awaited<ReturnType<typeof templateAppOrThrow>>>) => ({
    studentName: app.student.fullName,
    fatherName: app.student.fatherName,
    dob: app.student.dob?.toISOString().slice(0, 10) ?? null,
    collegeName: app.student.collegeName,
    universityName: app.student.universityName,
    rollNumber: app.student.rollNumber,
    collegeAddress: app.student.collegeAddress,
    collegePhone: app.student.collegePhone,
    collegeEmail: app.student.collegeEmail,
    collegeFax: app.student.collegeFax,
    principalName: app.student.principalName,
    affiliationNo: app.student.affiliationNo,
    aicteCode: app.student.aicteCode,
    dteCode: app.student.dteCode,
    facultyName: app.student.facultyName,
    facultyDesignation: app.student.facultyDesignation,
    facultyDepartment: app.student.facultyDepartment,
    facultyEmail: app.student.facultyEmail,
    facultyPhone: app.student.facultyPhone,
    phone: app.student.phone,
    email: app.student.email,
    permanentAddress: app.student.permanentAddress,
    aadhaarMasked: maskAadhaar(app.student.aadhaarLast4, app.student.aadhaarFirst2),
    degree: app.degree,
    discipline: app.discipline,
    semester: app.semester,
    yearOfStudy: app.yearOfStudy,
    cgpa: app.cgpa ? String(app.cgpa) : null,
    level: app.level,
    durationWeeks: app.durationWeeks,
    startDate: app.startDate?.toISOString().slice(0, 10) ?? null,
    endDate: app.endDate?.toISOString().slice(0, 10) ?? null,
    topic: app.topic,
    applicationNo: app.applicationNo,
  });

  // Download pre-filled college recommendation letter PDF
  router.get('/documents/recommendation-template', async (req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const app = await templateAppOrThrow(String(res.locals.applicationId ?? ''));
      const pdfBytes = await generateRecommendationLetterTemplatePdf(templateData(app));
      const disposition = req.query.inline === '1' ? 'inline' : 'attachment';
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `${disposition}; filename="ADA-College-Recommendation-${app.applicationNo || 'Template'}.pdf"`,
      );
      res.send(Buffer.from(pdfBytes));
    } catch (err) {
      next(err);
    }
  });

  // Download the student's undertaking (Annexure-II terms), pre-filled for
  // signature and countersignature by Principal/HOD.
  router.get('/documents/undertaking-template', async (req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const app = await templateAppOrThrow(String(res.locals.applicationId ?? ''));
      const pdfBytes = await generateUndertakingPdf(templateData(app));
      const disposition = req.query.inline === '1' ? 'inline' : 'attachment';
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `${disposition}; filename="ADA-Undertaking-${app.student.fullName?.replace(/\s+/g, '-') || 'Student'}.pdf"`,
      );
      res.send(Buffer.from(pdfBytes));
    } catch (err) {
      next(err);
    }
  });

  // Download the student's covering letter to the Director, pre-filled.
  router.get('/documents/covering-letter-template', async (req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const app = await templateAppOrThrow(String(res.locals.applicationId ?? ''));
      const pdfBytes = await generateCoveringLetterPdf(templateData(app));
      const disposition = req.query.inline === '1' ? 'inline' : 'attachment';
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `${disposition}; filename="ADA-Covering-Letter-${app.student.fullName?.replace(/\s+/g, '-') || 'Student'}.pdf"`,
      );
      res.send(Buffer.from(pdfBytes));
    } catch (err) {
      next(err);
    }
  });

  // Download application summary PDF
  router.get('/documents/summary-pdf', async (req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const applicationId = String(res.locals.applicationId ?? '');
      const { applicationNo, pdfBytes } = await buildApplicationSummaryPdf(
        { prisma: deps.prisma, env: deps.env },
        applicationId,
      );
      const disposition = req.query.inline === '1' ? 'inline' : 'attachment';
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `${disposition}; filename="ADA-Application-${applicationNo || 'Summary'}.pdf"`,
      );
      res.send(Buffer.from(pdfBytes));
    } catch (err) {
      next(err);
    }
  });

  // Download official offer letter PDF
  router.get('/documents/offer-letter', async (_req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const applicationId = String(res.locals.applicationId ?? '');
      const app = await deps.prisma.application.findUnique({
        where: { id: applicationId },
        include: { student: true, directorate: true, offer: true },
      });
      if (!app) throw badRequest('NOT_FOUND', 'Application not found');

      if (!app.offer) {
        throw badRequest('OFFER_NOT_ISSUED', 'Offer letter is not yet available for this application');
      }

      const pdfBytes = await generateOfferLetterPdf({
        applicationNo: app.applicationNo || app.id,
        studentName: app.student.fullName,
        collegeName: app.student.collegeName || 'Accredited Institution',
        degree: app.degree || 'Degree',
        discipline: app.discipline || 'Engineering',
        level: app.level,
        directorateName: app.directorate?.name || 'Aeronautical Development Agency',
        guideName: 'Designated Project Guide',
        reportingDate: app.offer.reportingDate ? app.offer.reportingDate.toISOString().slice(0, 10) : 'TBD',
        durationWeeks: app.durationWeeks,
        issuedAt: app.offer.issuedAt.toISOString(),
      });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="ADA-Offer-Letter-${app.applicationNo || 'Student'}.pdf"`,
      );
      res.send(Buffer.from(pdfBytes));
    } catch (err) {
      next(err);
    }
  });

  // Download certificate PDF
  router.get('/documents/certificate', async (req, res, next) => {
    try {
      if (!deps.prisma) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured for this process');
      const applicationId = String(res.locals.applicationId ?? '');
      const app = await deps.prisma.application.findUnique({
        where: { id: applicationId },
        include: { student: true, directorate: true, certificate: true },
      });
      if (!app) throw badRequest('NOT_FOUND', 'Application not found');

      if (!app.certificate) {
        throw badRequest('CERTIFICATE_NOT_ISSUED', 'Certificate has not been issued yet');
      }

      const hostOrigin = deps.env?.PUBLIC_APP_ORIGIN ?? `${req.protocol}://${req.get('host')}`;
      const verifyUrl = `${hostOrigin}/verify?serial=${encodeURIComponent(app.certificate.serialNo)}`;

      const pdfBytes = await generateCertificatePdf({
        serialNo: app.certificate.serialNo,
        traineeName: app.student.fullName,
        collegeName: app.student.collegeName || 'Accredited Institution',
        degree: app.degree || 'Degree',
        discipline: app.discipline || 'Engineering',
        topic: app.topic,
        directorateName: app.directorate?.name || 'Aeronautical Development Agency',
        guideName: 'Designated Project Guide',
        startDate: app.startDate ? app.startDate.toLocaleDateString() : 'Start Date',
        endDate: app.endDate ? app.endDate.toLocaleDateString() : 'End Date',
        issuedAt: app.certificate.issuedAt.toISOString(),
        issuedBy: await issuerDisplayName(deps.prisma, app.certificate.issuedBy),
        verifyUrl,
      });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="ADA-Certificate-${app.certificate.serialNo.replace(/[/\\?%*:|"<>]/g, '_')}.pdf"`,
      );
      res.send(Buffer.from(pdfBytes));
    } catch (err) {
      next(err);
    }
  });

  return router;
};
