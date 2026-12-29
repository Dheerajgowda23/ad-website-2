import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { STATUS_LABELS, type ApplicationStatus, type Level } from '@ada/shared';
import { api } from '../api.js';
import { useCaseAction, useSession } from '../session.js';
import {
  Badge,
  DateField,
  Dialog,
  ErrorNote,
  Facts,
  Field,
  MonthField,
  RouteBar,
  StatusBadge,
  addDaysIso,
  currentMonth,
  formatDate,
  formatDateTime,
  humanize,
  todayIso,
} from '../ui.js';

interface Packet {
  application: {
    id: string;
    applicationNo: string | null;
    status: ApplicationStatus;
    level: Level;
    intakeYear: number;
    discipline: string | null;
    branchCode: string | null;
    degree: string | null;
    semester: string | null;
    yearOfStudy: string | null;
    cgpa: number | null;
    durationWeeks: number | null;
    startDate: string | null;
    endDate: string | null;
    topic: string | null;
    synopsis: string | null;
    achievements: string | null;
    referenceIssuedBy: string | null;
    employeeChildFlag: boolean;
    revision: number;
    submittedAt: string | null;
    collegeLetterVerifiedBy: string | null;
    collegeLetterVerifiedAt: string | null;
    rejectionReasonCode: string | null;
  };
  student: {
    fullName: string | null;
    dob: string | null;
    fatherName: string | null;
    gender: string | null;
    nationality: string;
    email: string;
    phone: string | null;
    altPhone: string | null;
    permanentAddress: string | null;
    localAddress: string | null;
    aadhaarMasked: string;
    collegeName: string | null;
    universityName: string | null;
    rollNumber: string | null;
    collegeAddress: string | null;
    collegePhone: string | null;
    category: string | null;
  };
  entryChannel: 'REFERRED' | 'OPEN' | 'POSTAL' | 'NOMINATED';
  committeeBatchId: string | null;
  cancellationReason: string | null;
  lab: { code: string; name: string };
  sponsor: { name: string; email: string } | null;
  directorate: { name: string; code: string } | null;
  guide: { id: string; name: string } | null;
  documents: { id: string; kind: string; version: number; verifiedBy: string | null; verifiedAt: string | null; uploadedAt: string }[];
  revisions: { id: string; revisionNo: number; changedFields: string[]; submittedAt: string }[];
  reviews: { id: string; committeeMemberName: string; committeeMemberEmail: string; score: number | null; remarks: string | null; recommendation: string; submittedAt: string }[];
  offer: { reportingDate: string | null; issuedAt: string; acceptedAt: string | null; declinedAt: string | null } | null;
  joining: { passNo: string | null; passIssuedAt: string | null; verifiedAt: string | null } | null;
  attendance: { id: string; month: string; presentDays: number; totalDays: number }[];
  certificate: { serialNo: string; issuedAt: string } | null;
  auditTrail: { id: string; action: string; actorRole: string; reason: string | null; at: string }[];
}

const DOC_NAMES: Record<string, string> = {
  COLLEGE_LETTER: 'College recommendation letter',
  RECOMMENDATION_LETTER: 'Recommendation letter',
  MARKSHEET: 'Marksheet of all semesters',
  AADHAAR_CARD: 'Copy of latest Aadhaar card',
  COLLEGE_ID_CARD: 'College ID card copy',
  UNDERTAKING: 'Signed undertaking',
  PHOTO: 'Passport-size photograph',
  SIGNED_DECLARATION: 'Signed declaration',
  POLICE_CLEARANCE: 'Police clearance certificate',
  ID_PROOF: 'Photo ID',
  PROGRESS_REPORT: 'Project report',
  OTHER: 'Other document',
};

const RECOMMENDATION: Record<string, string> = {
  RECOMMEND: 'Recommended',
  NOT_RECOMMEND: 'Not recommended',
  REFER: 'Referred back',
};

const ENTRY: Record<Packet['entryChannel'], string> = {
  REFERRED: 'Referred by an ADA employee',
  NOMINATED: 'Nominated by an employee through Admin & HR',
  POSTAL: 'College letter received by post (receipt register)',
  OPEN: 'Open application',
};

const Section = ({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) => (
  <section className="card card-pad">
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="section-title">{title}</h2>
      {aside}
    </div>
    {children}
  </section>
);

type DialogKind = 'return' | 'reject' | 'assign' | 'review' | 'decide' | 'pass' | 'attendance' | 'confirm';
interface ConfirmSpec {
  title: string;
  body: ReactNode;
  button: string;
  path: string;
  success: string;
}

export const ApplicationDetailPage = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { can } = useSession();
  const [dialog, setDialog] = useState<DialogKind | null>(null);
  const [confirm, setConfirm] = useState<ConfirmSpec | null>(null);
  const action = useCaseAction(id);

  const packet = useQuery<Packet>({ queryKey: ['application', id], queryFn: () => api(`/api/staff/casework/applications/${id}`) });

  if (packet.isLoading) return <p className="text-sm text-muted">Loading application…</p>;
  if (packet.error || !packet.data) {
    return (
      <div className="space-y-4">
        <ErrorNote error={packet.error ?? 'Application not found'} />
        <Link to="/applications" className="btn-secondary">
          Back to applications
        </Link>
      </div>
    );
  }

  const p = packet.data;
  const a = p.application;
  const status = a.status;
  const hasLetter = p.documents.some((d) => d.kind === 'COLLEGE_LETTER');
  const close = () => {
    setDialog(null);
    setConfirm(null);
  };
  const run = (path: string, body: unknown, success: string) => action.mutate({ path, body, success }, { onSuccess: close });
  const ask = (spec: ConfirmSpec) => {
    setConfirm(spec);
    setDialog('confirm');
  };

  // Certificate rule: every recorded month at 100%, and at least one month recorded.
  const attendanceShort = p.attendance.filter((r) => r.presentDays < r.totalDays).map((r) => r.month);
  const attendanceIssue =
    p.attendance.length === 0
      ? 'No attendance recorded yet. The guide must record it before a certificate can be issued.'
      : attendanceShort.length > 0
        ? `Attendance is below 100% (${attendanceShort.join(', ')}). The guidelines require 100% for a certificate.`
        : undefined;

  /* Next steps: only what this role may do at this stage. */
  const steps: { label: string; detail: string; onClick: () => void; tone?: 'primary' | 'danger' | 'secondary'; disabled?: string }[] = [];
  const atScreening = status === 'SUBMITTED' || status === 'HR_SCREENING';

  if (can('college_letter:verify') && atScreening && !a.collegeLetterVerifiedAt) {
    steps.push({
      label: 'Verify college letter',
      detail: 'Confirm the signed and sealed letter is genuine. Required before the committee.',
      onClick: () =>
        ask({
          title: 'Verify college letter',
          body: 'Confirm you have checked the scanned recommendation letter: college letterhead, Principal/HOD signature and seal, bona fide status, duration, citizenship, conduct and topic.',
          button: 'Mark as verified',
          path: 'verify-letter',
          success: 'College letter verified.',
        }),
      disabled: hasLetter ? undefined : 'The student has not uploaded a college letter.',
    });
  }
  if (can('screening:write') && status === 'SUBMITTED') {
    steps.push({
      label: 'Start HR screening',
      detail: 'Locks the form so the student can no longer edit it.',
      onClick: () =>
        ask({
          title: 'Start HR screening',
          body: 'The student will no longer be able to change the application. You can still return it for correction.',
          button: 'Start screening',
          path: 'screen',
          success: 'Screening started. The student can no longer edit the form.',
        }),
    });
  }
  if (can('application:assign') && status === 'HR_SCREENING') {
    steps.push({
      label: 'Forward to committee',
      detail: 'Assign a directorate, guide and committee batch.',
      onClick: () => setDialog('assign'),
      disabled: a.collegeLetterVerifiedAt ? undefined : 'Verify the college letter first.',
    });
  }
  if (can('application:return') && atScreening) {
    steps.push({ label: 'Return for correction', detail: 'Send back to the student with what to fix.', onClick: () => setDialog('return'), tone: 'secondary' });
  }
  if (can('application:reject') && atScreening) {
    steps.push({ label: 'Reject as not eligible', detail: 'Ends the application with a recorded reason.', onClick: () => setDialog('reject'), tone: 'danger' });
  }
  if (can('committee:score') && status === 'COMMITTEE_REVIEW') {
    steps.push({ label: 'Record my review', detail: 'Score, remarks and recommendation.', onClick: () => setDialog('review') });
  }
  if (can('decision:approve') && status === 'DIRECTOR_DECISION') {
    steps.push({ label: 'Record decision', detail: 'Approve with a reporting date, or reject.', onClick: () => setDialog('decide') });
  }
  if (can('document:verify') && status === 'ACCEPTED') {
    steps.push({
      label: 'Verify reporting documents',
      detail: 'Police clearance, photo ID, countersigned undertaking, originals.',
      onClick: () =>
        ask({
          title: 'Verify reporting documents',
          body: (
            <ul className="list-disc space-y-1 pl-5 text-sm">
              <li>Police Clearance Certificate showing period of stay and address</li>
              <li>Valid photo ID</li>
              <li>Undertaking signed by the student and countersigned by the Principal/HOD with seal</li>
              <li>Original documents behind the application</li>
            </ul>
          ),
          button: 'All documents checked',
          path: 'verify-joining',
          success: 'Reporting documents verified.',
        }),
    });
  }
  if (can('pass:issue') && status === 'DOCUMENT_VERIFIED') {
    steps.push({ label: 'Issue security pass', detail: 'Record the pass number; training starts.', onClick: () => setDialog('pass') });
  }
  if (can('attendance:write') && (status === 'IN_TRAINING' || status === 'COMPLETED')) {
    steps.push({ label: 'Record attendance', detail: status === 'COMPLETED' ? 'Correct a month before the certificate is issued.' : 'Days present for a month.', onClick: () => setDialog('attendance'), tone: 'secondary' });
  }
  if (can('clearance:write') && status === 'IN_TRAINING') {
    steps.push({
      label: 'Give guide clearance',
      detail: 'Training finished, material returned, report submitted.',
      onClick: () =>
        ask({
          title: 'Give guide clearance',
          body: (
            <>
              <p>Confirm the trainee has completed the work, returned all data and material, and submitted a copy of the project report to the Technology/Project Director.</p>
              {attendanceIssue && <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">{attendanceIssue} You can correct attendance after clearance.</p>}
            </>
          ),
          button: 'Give clearance',
          path: 'complete',
          success: 'Guide clearance recorded. Training marked complete.',
        }),
    });
  }
  if (can('certificate:issue') && status === 'COMPLETED') {
    steps.push({
      label: 'Issue certificate',
      detail: 'Generates the numbered certificate with its verification QR code.',
      onClick: () =>
        ask({
          title: 'Issue certificate',
          body: 'A certificate can be issued only once; there is no duplicate. Check the name, college, topic and dates in this record first.',
          button: 'Issue certificate',
          path: 'certificate',
          success: 'Certificate issued.',
        }),
      disabled: attendanceIssue
        ? `${attendanceIssue} ${can('attendance:write') ? 'Correct the short month with “Record attendance”, then issue the certificate.' : 'Ask the guide to correct the short month in the attendance register, then issue the certificate.'}`
        : undefined,
    });
  }

  const totals = p.attendance.reduce((acc, r) => ({ present: acc.present + r.presentDays, total: acc.total + r.totalDays }), { present: 0, total: 0 });

  return (
    <div className="space-y-5">
      <div>
        <button
          type="button"
          className="text-sm text-ada hover:underline"
          onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/'))}
        >
          ← Back
        </button>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">{p.student.fullName ?? p.student.email}</h1>
            <p className="mt-0.5 text-sm text-muted">
              <span className="mono">{a.applicationNo ?? 'Not yet submitted'}</span> · {a.level === 'UG' ? 'Undergraduate' : 'Postgraduate'} · Intake {a.intakeYear}
            </p>
          </div>
          <StatusBadge status={status} />
        </div>
      </div>

      <div className="card px-5 pt-5 pb-4">
        <RouteBar status={status} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-5">
          <Section title="Student">
            <Facts
              items={[
                ['Full name', p.student.fullName],
                ["Father's name", p.student.fatherName],
                ['Date of birth', formatDate(p.student.dob)],
                ['Gender', p.student.gender],
                ['Nationality', p.student.nationality],
                ['Category', p.student.category === 'GENERAL' ? 'General' : p.student.category],
                ['Aadhaar', <span className="mono">{p.student.aadhaarMasked}</span>],
                ['Email', p.student.email],
                ['Mobile', p.student.phone],
                ['Alternate mobile', p.student.altPhone],
                ['Permanent address', p.student.permanentAddress],
                ['Local address', p.student.localAddress],
              ]}
            />
          </Section>

          <Section title="College and course">
            <Facts
              items={[
                ['College', p.student.collegeName],
                ['College contact no.', p.student.collegePhone],
                ['University', p.student.universityName],
                ['College address', p.student.collegeAddress],
                ['Roll / enrolment number', p.student.rollNumber],
                ['Degree', a.degree],
                ['Discipline', a.discipline],
                ['Branch code', a.branchCode],
                ['Semester / year', [a.semester, a.yearOfStudy].filter(Boolean).join(' · ')],
                ['CGPA', a.cgpa],
                ['Reference letter issued by', a.referenceIssuedBy],
                ['Achievements', a.achievements],
                ['Child of ADA employee', a.employeeChildFlag ? 'Yes' : 'No'],
              ]}
            />
          </Section>

          <Section title="Proposed project">
            <Facts
              items={[
                ['Topic', a.topic],
                ['Duration', a.durationWeeks ? `${a.durationWeeks} weeks` : null],
                ['From', formatDate(a.startDate)],
                ['To', formatDate(a.endDate)],
              ]}
            />
            <div className="mt-4">
              <p className="text-xs text-muted">Synopsis</p>
              <p className="mt-1 max-w-prose text-sm leading-relaxed whitespace-pre-line">{a.synopsis ?? '—'}</p>
            </div>
          </Section>

          <Section title="Documents">
            {p.documents.length === 0 ? (
              <p className="text-sm text-muted">No documents uploaded.</p>
            ) : (
              <ul className="divide-y divide-rule-soft">
                {p.documents.map((doc) => (
                  <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                    <div>
                      <p className="text-sm font-medium">
                        {DOC_NAMES[doc.kind] ?? humanize(doc.kind)}
                        {doc.version > 1 && <span className="ml-2 text-xs text-muted">version {doc.version}</span>}
                      </p>
                      <p className="text-xs text-muted">
                        Uploaded {formatDateTime(doc.uploadedAt)}
                        {doc.verifiedAt && ` · verified by ${doc.verifiedBy} on ${formatDate(doc.verifiedAt)}`}
                      </p>
                    </div>
                    {(can('screening:read') || can('committee:read') || (can('document:verify') && ['POLICE_CLEARANCE', 'ID_PROOF', 'UNDERTAKING'].includes(doc.kind))) && (
                      <div className="flex items-center gap-2">
                        <a className="btn-ghost btn-sm" href={`/api/staff/casework/applications/${a.id}/documents/${doc.id}/download?inline=1`} target="_blank" rel="noreferrer">
                          Preview
                        </a>
                        <a className="btn-secondary btn-sm" href={`/api/staff/casework/applications/${a.id}/documents/${doc.id}/download`}>
                          Download
                        </a>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {p.reviews.length > 0 && (
            <Section title="Committee reviews">
              <ul className="space-y-3">
                {p.reviews.map((r) => (
                  <li key={r.id} className="rounded-md border border-rule-soft p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium">{r.committeeMemberName}</span>
                      <span className="flex items-center gap-2 text-sm">
                        <span className="num font-semibold">{r.score ?? '—'} / 100</span>
                        <Badge tone={r.recommendation === 'RECOMMEND' ? 'success' : r.recommendation === 'NOT_RECOMMEND' ? 'stopped' : 'waiting'}>
                          {RECOMMENDATION[r.recommendation] ?? r.recommendation}
                        </Badge>
                      </span>
                    </div>
                    {r.remarks && <p className="mt-1.5 text-sm text-ink-soft">{r.remarks}</p>}
                    <p className="mt-1 text-xs text-muted">{formatDateTime(r.submittedAt)}</p>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {(p.attendance.length > 0 || status === 'IN_TRAINING') && (
            <Section
              title="Attendance"
              aside={
                totals.total > 0 && (
                  <span className={`text-sm font-semibold ${totals.present < totals.total ? 'text-amber-700' : 'text-emerald-700'}`}>
                    {Math.round((totals.present / totals.total) * 100)}% overall
                  </span>
                )
              }
            >
              {p.attendance.length === 0 ? (
                <p className="text-sm text-muted">No attendance recorded yet.</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th className="text-right">Present</th>
                      <th className="text-right">Working days</th>
                    </tr>
                  </thead>
                  <tbody>
                    {p.attendance.map((r) => (
                      <tr key={r.id}>
                        <td>{formatDate(`${r.month}-01`).slice(3)}</td>
                        <td className="num text-right">{r.presentDays}</td>
                        <td className="num text-right">{r.totalDays}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <p className="hint mt-3">The guidelines require 100% attendance for the certificate.</p>
            </Section>
          )}

          <Section title="Activity">
            {p.auditTrail.length === 0 ? (
              <p className="text-sm text-muted">No activity recorded.</p>
            ) : (
              <ol className="space-y-2">
                {p.auditTrail.map((entry) => (
                  <li key={entry.id} className="flex flex-wrap gap-x-3 text-sm">
                    <span className="num w-40 shrink-0 text-xs text-muted">{formatDateTime(entry.at)}</span>
                    <span>
                      {humanize(entry.action)} <span className="text-muted">by {humanize(entry.actorRole)}</span>
                      {entry.reason && <span className="block text-ink-soft">“{entry.reason}”</span>}
                    </span>
                  </li>
                ))}
              </ol>
            )}
            {p.revisions.length > 0 && (
              <p className="hint mt-3">
                {p.revisions.length} saved revision{p.revisions.length === 1 ? '' : 's'} of the form (latest {formatDateTime(p.revisions[0]!.submittedAt)}).
              </p>
            )}
          </Section>
        </div>

        <aside className="space-y-5">
          <section className="card card-pad">
            <h2 className="section-title mb-3">Next step</h2>
            {steps.length === 0 ? (
              <p className="text-sm text-muted">
                Nothing for you to do at “{STATUS_LABELS[status]}”.
                {status === 'OFFER_ISSUED' && ' Waiting for the student to accept the offer.'}
                {status === 'RETURNED_FOR_CORRECTION' && ' Waiting for the student to correct and resubmit.'}
                {status === 'IN_PROGRESS' && ' The student has not submitted yet.'}
              </p>
            ) : (
              <ul className="space-y-3">
                {steps.map((step, index) => (
                  <li key={step.label}>
                    <button
                      type="button"
                      className={`${step.tone === 'danger' ? 'btn-danger' : step.tone === 'secondary' || index > 0 ? 'btn-secondary' : 'btn'} btn-block`}
                      onClick={step.onClick}
                      disabled={Boolean(step.disabled) || action.isPending}
                    >
                      {step.label}
                    </button>
                    <p className="hint">{step.disabled ?? step.detail}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card card-pad">
            <h2 className="section-title mb-3">Case details</h2>
            <Facts
              items={[
                ['How they applied', ENTRY[p.entryChannel]],
                ['Referred by', p.sponsor ? `${p.sponsor.name} (${p.lab.code})` : null],
                ['Submitted', formatDateTime(a.submittedAt)],
                ['Directorate', p.directorate?.name],
                ['Guide', p.guide?.name],
                ['Committee batch', p.committeeBatchId],
                ['Reporting date', p.offer ? formatDate(p.offer.reportingDate) : null],
                ['Security pass', p.joining?.passNo],
                ['Certificate', p.certificate?.serialNo],
                // Only while it applies: an old correction note must not linger after resubmission.
                [
                  status === 'RETURNED_FOR_CORRECTION' ? 'Correction requested' : 'Reason recorded',
                  ['RETURNED_FOR_CORRECTION', 'REJECTED_ELIGIBILITY', 'REJECTED'].includes(status)
                    ? a.rejectionReasonCode
                    : status === 'CANCELLED'
                      ? p.cancellationReason
                      : null,
                ],
              ].filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== '—') as [string, ReactNode][]}
            />
          </section>

          <section className="card card-pad">
            <h2 className="section-title mb-3">Printouts</h2>
            <div className="flex flex-col gap-2">
              <a className="btn-secondary" href={`/api/staff/casework/applications/${a.id}/summary-pdf`} target="_blank" rel="noreferrer">
                Application summary (PDF)
              </a>
              {p.offer && (
                <a className="btn-secondary" href={`/api/staff/casework/applications/${a.id}/offer-pdf`} target="_blank" rel="noreferrer">
                  Offer letter (PDF)
                </a>
              )}
              {p.certificate && (
                <a className="btn-secondary" href={`/api/staff/casework/applications/${a.id}/certificate-pdf`} target="_blank" rel="noreferrer">
                  Certificate (PDF)
                </a>
              )}
            </div>
          </section>
        </aside>
      </div>

      {dialog === 'confirm' && confirm && (
        <Dialog
          title={confirm.title}
          onClose={close}
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={close}>
                Cancel
              </button>
              <button type="button" className="btn" disabled={action.isPending} onClick={() => run(confirm.path, {}, confirm.success)}>
                {action.isPending ? 'Saving…' : confirm.button}
              </button>
            </>
          }
        >
          <div className="text-sm text-ink-soft">{confirm.body}</div>
        </Dialog>
      )}
      {dialog === 'return' && <ReasonDialog kind="return" onClose={close} pending={action.isPending} onSubmit={(body) => run('return', body, 'Returned to the student for correction.')} />}
      {dialog === 'reject' && <ReasonDialog kind="reject" onClose={close} pending={action.isPending} onSubmit={(body) => run('reject-eligibility', body, 'Application rejected as not eligible.')} />}
      {dialog === 'assign' && <AssignDialog level={a.level} intakeYear={a.intakeYear} onClose={close} pending={action.isPending} onSubmit={(body) => run('assign', body, 'Forwarded to the committee.')} />}
      {dialog === 'review' && <ReviewDialog onClose={close} pending={action.isPending} onSubmit={(body) => run('review', body, 'Your review is recorded.')} />}
      {dialog === 'decide' && <DecideDialog level={a.level} onClose={close} pending={action.isPending} onSubmit={(body, success) => run('decide', body, success)} />}
      {dialog === 'pass' && <PassDialog onClose={close} pending={action.isPending} onSubmit={(body) => run('issue-pass', body, 'Security pass issued. Training has started.')} />}
      {dialog === 'attendance' && <AttendanceDialog onClose={close} pending={action.isPending} onSubmit={(body) => run('attendance', body, 'Attendance recorded.')} />}
    </div>
  );
};

/* ---- Action dialogs ------------------------------------------------- */

interface DialogProps<T> {
  onClose: () => void;
  onSubmit: (body: T) => void;
  pending: boolean;
}

const Footer = ({ onClose, pending, disabled, label, danger }: { onClose: () => void; pending: boolean; disabled?: boolean; label: string; danger?: boolean }) => (
  <>
    <button type="button" className="btn-secondary" onClick={onClose}>
      Cancel
    </button>
    <button type="submit" form="action-form" className={danger ? 'btn-danger' : 'btn'} disabled={disabled || pending}>
      {pending ? 'Saving…' : label}
    </button>
  </>
);

const ReasonDialog = ({ kind, onClose, onSubmit, pending }: DialogProps<{ reason: string; deadlineDays?: number }> & { kind: 'return' | 'reject' }) => {
  const [reason, setReason] = useState('');
  const [days, setDays] = useState(7);
  const isReturn = kind === 'return';
  return (
    <Dialog
      title={isReturn ? 'Return for correction' : 'Reject as not eligible'}
      onClose={onClose}
      footer={<Footer onClose={onClose} pending={pending} disabled={reason.trim().length < 5} label={isReturn ? 'Return to student' : 'Reject application'} danger={!isReturn} />}
    >
      <form id="action-form" className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSubmit(isReturn ? { reason: reason.trim(), deadlineDays: days } : { reason: reason.trim() }); }}>
        <Field
          label={isReturn ? 'What the student must correct' : 'Reason'}
          htmlFor="reason"
          hint={isReturn ? 'The student sees this exactly as written.' : 'Recorded in the audit trail. At least 5 characters.'}
        >
          <textarea id="reason" className="field" rows={4} value={reason} onChange={(e) => setReason(e.target.value)} required minLength={5} maxLength={1000} />
        </Field>
        {isReturn && (
          <Field label="Days to resubmit" htmlFor="days" className="w-40">
            <input id="days" type="number" className="field" min={1} max={30} value={days} onChange={(e) => setDays(Math.min(30, Math.max(1, Number(e.target.value) || 1)))} />
          </Field>
        )}
      </form>
    </Dialog>
  );
};

const AssignDialog = ({ level, intakeYear, onClose, onSubmit, pending }: DialogProps<{ directorateId: string; guideId: string | null; committeeBatchId: string }> & { level: Level; intakeYear: number }) => {
  const directorates = useQuery<{ directorates: { id: string; name: string; code: string; ugCapacity: number; pgCapacity: number }[] }>({
    queryKey: ['metaDirectorates'],
    queryFn: () => api('/api/staff/casework/meta/directorates'),
  });
  const guides = useQuery<{ guides: { id: string; name: string; email: string; employeeCode: string | null; directorateId: string | null }[] }>({
    queryKey: ['metaGuides'],
    queryFn: () => api('/api/staff/casework/meta/guides'),
  });
  const directorateName = (id: string | null) => (id ? directorates.data?.directorates.find((d) => d.id === id)?.name ?? 'Unknown directorate' : 'No directorate set');
  const [directorateId, setDirectorateId] = useState('');
  const [guideId, setGuideId] = useState('');
  const [batch, setBatch] = useState(`COMMITTEE-${intakeYear}`);
  const guideList = (guides.data?.guides ?? []).filter((g) => !directorateId || !g.directorateId || g.directorateId === directorateId);
  const noDirectorates = directorates.data && directorates.data.directorates.length === 0;

  return (
    <Dialog title="Forward to committee" onClose={onClose} footer={<Footer onClose={onClose} pending={pending} disabled={!directorateId || !batch.trim()} label="Forward to committee" />}>
      {noDirectorates && (
        <p role="alert" className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          No directorates are set up yet. They come from Appendix ‘A’ of the guidelines and must be added before applications can go to the committee.
        </p>
      )}
      <form id="action-form" className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSubmit({ directorateId, guideId: guideId || null, committeeBatchId: batch.trim() }); }}>
        <Field label="Directorate" htmlFor="directorate">
          <select id="directorate" className="field" value={directorateId} onChange={(e) => { setDirectorateId(e.target.value); setGuideId(''); }} required>
            <option value="">Choose a directorate</option>
            {(directorates.data?.directorates ?? []).map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.code}) · {level === 'UG' ? d.ugCapacity : d.pgCapacity} {level} seats
              </option>
            ))}
          </select>
        </Field>
        <Field label="Guide / mentor" htmlFor="guide" hint="Optional now; can be the scientist the Technology/Project Director details later. Check the name, email and directorate before you choose.">
          <select id="guide" className="field" value={guideId} onChange={(e) => setGuideId(e.target.value)}>
            <option value="">Not assigned yet</option>
            {guideList.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} · {g.email} · {directorateName(g.directorateId)}
                {g.employeeCode ? ` · ${g.employeeCode}` : ''}
              </option>
            ))}
          </select>
          {guideId && (
            <p className="mt-1 text-xs text-muted">
              Selected: {(guides.data?.guides ?? []).find((g) => g.id === guideId)?.name ?? ''}. If this account is a test record, ask Admin &amp; HR to deactivate it.
            </p>
          )}
        </Field>
        <Field label="Committee batch" htmlFor="batch" hint="Applications in the same batch are reviewed together.">
          <input id="batch" className="field" value={batch} onChange={(e) => setBatch(e.target.value)} required maxLength={60} />
        </Field>
      </form>
    </Dialog>
  );
};

const ReviewDialog = ({ onClose, onSubmit, pending }: DialogProps<{ score: number; remarks: string; recommendation: string }>) => {
  const [score, setScore] = useState('');
  const [recommendation, setRecommendation] = useState('RECOMMEND');
  const [remarks, setRemarks] = useState('');
  const n = Number(score);
  const valid = score !== '' && n >= 0 && n <= 100 && remarks.trim().length >= 3;
  return (
    <Dialog title="Record my review" onClose={onClose} footer={<Footer onClose={onClose} pending={pending} disabled={!valid} label="Save review" />}>
      <form id="action-form" className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSubmit({ score: n, remarks: remarks.trim(), recommendation }); }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Score out of 100" htmlFor="score">
            <input id="score" type="number" className="field num" min={0} max={100} value={score} onChange={(e) => setScore(e.target.value)} required />
          </Field>
          <Field label="Recommendation" htmlFor="recommendation">
            <select id="recommendation" className="field" value={recommendation} onChange={(e) => setRecommendation(e.target.value)}>
              <option value="RECOMMEND">Recommend</option>
              <option value="NOT_RECOMMEND">Do not recommend</option>
              <option value="REFER">Refer back</option>
            </select>
          </Field>
        </div>
        <Field label="Remarks" htmlFor="remarks" hint="Suitability of the candidate and the topic.">
          <textarea id="remarks" className="field" rows={4} value={remarks} onChange={(e) => setRemarks(e.target.value)} required maxLength={1000} />
        </Field>
        <p className="text-sm text-muted">Once enough members have reviewed, any “Do not recommend” ends the application; otherwise it goes to the Director.</p>
      </form>
    </Dialog>
  );
};

const DecideDialog = ({ level, onClose, onSubmit, pending }: { level: Level; onClose: () => void; pending: boolean; onSubmit: (body: Record<string, unknown>, success: string) => void }) => {
  const { can } = useSession();
  const ledger = useQuery<{ summary: Record<'ug' | 'pg', { capacity: number; occupied: number; reserved: number; available: number }> }>({
    queryKey: ['seatLedger'],
    queryFn: () => api('/api/staff/casework/seats/ledger'),
    enabled: can('seat:read'),
  });
  const [decision, setDecision] = useState<'APPROVE' | 'REJECT'>('APPROVE');
  const [reportingDate, setReportingDate] = useState(addDaysIso(14));
  const [reason, setReason] = useState('');
  const [override, setOverride] = useState(false);
  const seats = ledger.data?.summary[level === 'UG' ? 'ug' : 'pg'];
  const full = seats ? seats.available <= 0 : false;

  return (
    <Dialog
      title="Record decision"
      onClose={onClose}
      footer={<Footer onClose={onClose} pending={pending} disabled={decision === 'APPROVE' && (!reportingDate || (full && !override))} label={decision === 'APPROVE' ? 'Approve and issue offer' : 'Reject application'} danger={decision === 'REJECT'} />}
    >
      <form
        id="action-form"
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(
            decision === 'APPROVE'
              ? { decision, reportingDate, ...(override ? { capacityOverride: true } : {}) }
              : { decision, ...(reason.trim() ? { reason: reason.trim() } : {}) },
            decision === 'APPROVE' ? 'Approved. The offer has been issued to the student.' : 'Application rejected.',
          );
        }}
      >
        <fieldset className="flex gap-6">
          <legend className="label">Decision</legend>
          {(['APPROVE', 'REJECT'] as const).map((d) => (
            <label key={d} className="flex items-center gap-2 text-sm">
              <input type="radio" name="decision" checked={decision === d} onChange={() => setDecision(d)} />
              {d === 'APPROVE' ? 'Approve' : 'Reject'}
            </label>
          ))}
        </fieldset>
        {decision === 'APPROVE' ? (
          <>
            {seats && (
              <p className={`rounded-md px-3 py-2 text-sm ${full ? 'border border-amber-200 bg-amber-50 text-amber-900' : 'bg-slate-50 text-ink-soft'}`}>
                {level} seats: {seats.occupied} occupied, {seats.reserved} reserved, <strong>{seats.available} available</strong> of {seats.capacity}.
              </p>
            )}
            <Field label="Reporting date" htmlFor="reporting" hint="The student must report on this date; a missed date cancels the registration.">
              <DateField id="reporting" min={todayIso()} value={reportingDate} onChange={setReportingDate} />
            </Field>
            {full && !can('capacity:override') && (
              <p className="text-sm text-amber-900">All {level} places are taken. An offer can be made when a place frees up.</p>
            )}
            {full && can('capacity:override') && (
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={override} onChange={(e) => setOverride(e.target.checked)} />
                Approve beyond the seat limit (recorded in the audit trail)
              </label>
            )}
          </>
        ) : (
          <Field label="Reason (optional)" htmlFor="decide-reason" hint="The Director may decide with or without assigning reasons.">
            <textarea id="decide-reason" className="field" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} />
          </Field>
        )}
      </form>
    </Dialog>
  );
};

const PassDialog = ({ onClose, onSubmit, pending }: DialogProps<{ passNo: string }>) => {
  const [passNo, setPassNo] = useState('');
  return (
    <Dialog title="Issue security pass" onClose={onClose} footer={<Footer onClose={onClose} pending={pending} disabled={passNo.trim().length < 3} label="Issue pass" />}>
      <form id="action-form" onSubmit={(e) => { e.preventDefault(); onSubmit({ passNo: passNo.trim().toUpperCase() }); }}>
        <Field label="Pass number" htmlFor="pass" hint="As printed on the pass issued by the Security Office.">
          <input id="pass" className="field mono uppercase" value={passNo} onChange={(e) => setPassNo(e.target.value)} required minLength={3} maxLength={50} autoComplete="off" />
        </Field>
      </form>
    </Dialog>
  );
};

const AttendanceDialog = ({ onClose, onSubmit, pending }: DialogProps<{ month: string; presentDays: number; totalDays: number }>) => {
  const [month, setMonth] = useState(currentMonth());
  const [present, setPresent] = useState('');
  const [total, setTotal] = useState('');
  const p = Number(present);
  const t = Number(total);
  const invalid = !month || present === '' || total === '' || t < 1 || t > 31 || p < 0 || p > t;
  return (
    <Dialog title="Record attendance" onClose={onClose} footer={<Footer onClose={onClose} pending={pending} disabled={invalid} label="Save attendance" />}>
      <form id="action-form" className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSubmit({ month, presentDays: p, totalDays: t }); }}>
        <Field label="Month" htmlFor="month">
          <MonthField id="month" value={month} onChange={setMonth} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Days present" htmlFor="present">
            <input id="present" type="number" className="field num" min={0} max={31} value={present} onChange={(e) => setPresent(e.target.value)} required />
          </Field>
          <Field label="Working days in month" htmlFor="total">
            <input id="total" type="number" className="field num" min={1} max={31} value={total} onChange={(e) => setTotal(e.target.value)} required />
          </Field>
        </div>
        {present !== '' && total !== '' && p > t && <p className="text-sm text-red-700">Days present cannot be more than working days.</p>}
        <p className="text-sm text-muted">Saving a month that already has an entry replaces it.</p>
      </form>
    </Dialog>
  );
};
