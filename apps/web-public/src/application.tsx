import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { DURATION_WEEKS, STATUS_LABELS, durationProblem, type ApplicationStatus, type Level } from '@ada/shared';
import { api, ApiError } from './api.js';
import { DateField, Dialog, ErrorNote, Facts, Field, PublicShell, RouteBar, StatusBadge, formatDate } from './ui.js';

interface StudentApplication {
  id: string;
  applicationNo: string | null;
  status: ApplicationStatus;
  staffNote: string | null;
  entryChannel: 'REFERRED' | 'POSTAL' | 'OPEN' | 'NOMINATED';
  level: Level;
  intakeYear: number;
  lab: { code: string; name: string };
  sponsorName: string | null;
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
    collegeName: string | null;
    universityName: string | null;
    rollNumber: string | null;
    collegeAddress: string | null;
    collegePhone: string | null;
    collegeEmail: string | null;
    collegeFax: string | null;
    principalName: string | null;
    affiliationNo: string | null;
    aicteCode: string | null;
    dteCode: string | null;
    facultyName: string | null;
    facultyDesignation: string | null;
    facultyDepartment: string | null;
    facultyEmail: string | null;
    facultyPhone: string | null;
    category: string | null;
    aadhaarFirst2: string | null;
    aadhaarLast4: string | null;
    aadhaarMasked: string;
  };
  academic: { discipline: string | null; branchCode: string | null; degree: string | null; semester: string | null; yearOfStudy: string | null; cgpa: number | null; achievements: string | null; referenceIssuedBy: string | null };
  project: { durationWeeks: number | null; startDate: string | null; endDate: string | null; topic: string | null; synopsis: string | null; employeeChildFlag: boolean };
  documents: { id: string; kind: string; version: number; verifiedAt: string | null; uploadedAt: string }[];
  offer: { reportingDate: string | null; acceptedAt: string | null; declinedAt: string | null } | null;
  certificate: { serialNo: string; issuedAt: string } | null;
  revisions: { revisionNo: number; changedFields: string[]; submittedAt: string }[];
  revision: number;
  submittedAt?: string | null;
  editable: boolean;
  lockNotice: string | null;
}

/* Dates are plain calendar days (YYYY-MM-DD), handled in UTC so IST never shifts them. */
const isoToday = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const addDays = (iso: string, days: number) => {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const STEPS = [
  { key: 'personal', label: 'Personal details' },
  { key: 'academic', label: 'College and course' },
  { key: 'project', label: 'Proposed project' },
  { key: 'docs', label: 'Documents' },
  { key: 'review', label: 'Review and submit' },
] as const;
type StepKey = (typeof STEPS)[number]['key'];

const DOCS_BEFORE_SUBMIT = [
  { kind: 'COLLEGE_LETTER', label: 'College recommendation letter', detail: 'On college letterhead, signed and sealed by the Principal/HOD.', required: true, format: 'PDF' },
  { kind: 'PHOTO', label: 'Passport-size photograph', detail: 'Recent, plain background.', required: true, format: 'JPG' },
  { kind: 'MARKSHEET', label: 'Marksheet of all semesters completed', detail: 'UG/PG marksheet reflecting your CGPA / % for all previous semesters.', required: true, format: 'PDF' },
  { kind: 'AADHAAR_CARD', label: 'Copy of latest Aadhaar card', detail: 'Clear copy of your Aadhaar card (stored encrypted at rest).', required: true, format: 'PDF' },
  { kind: 'COLLEGE_ID_CARD', label: 'College ID card copy', detail: 'A clear scan of your college ID card.', required: true, format: 'PDF' },
  { kind: 'UNDERTAKING', label: 'Signed undertaking', detail: 'Countersigned by the Principal/HOD with seal. Also required at reporting.', required: false, format: 'PDF' },
];
const DOCS_FOR_REPORTING = [
  { kind: 'POLICE_CLEARANCE', label: 'Police Clearance Certificate', detail: 'From the police of your place of residence, stating period of stay and address.', required: true, format: 'PDF' },
  { kind: 'ID_PROOF', label: 'Photo ID', detail: 'A valid government photo ID.', required: true, format: 'PDF' },
  { kind: 'UNDERTAKING', label: 'Signed undertaking', detail: 'Countersigned by the Principal/HOD with seal.', required: true, format: 'PDF' },
];

type Form = {
  fullName: string; dob: string; fatherName: string; gender: string; nationality: string; aadhaarFirst2: string; aadhaarLast4: string; phone: string; altPhone: string;
  permanentAddress: string; localAddress: string; collegeName: string; universityName: string; rollNumber: string; collegeAddress: string; collegePhone: string; category: string;
  collegeEmail: string; collegeFax: string; principalName: string; affiliationNo: string; aicteCode: string; dteCode: string;
  facultyName: string; facultyDesignation: string; facultyDepartment: string; facultyEmail: string; facultyPhone: string;
  discipline: string; branchCode: string; degree: string; semester: string; yearOfStudy: string; cgpa: number | ''; achievements: string; referenceIssuedBy: string;
  durationWeeks: number | ''; startDate: string; endDate: string; topic: string; synopsis: string; employeeChildFlag: boolean; declarationSigned: boolean;
};

const formFrom = (app: StudentApplication): Form => {
  const weeks = app.project.durationWeeks ?? (app.level === 'UG' ? 16 : 26);
  const start = app.project.startDate ?? addDays(isoToday(), 30);
  return {
    fullName: app.student.fullName ?? '',
    dob: app.student.dob ?? '',
    fatherName: app.student.fatherName ?? '',
    gender: app.student.gender ?? '',
    nationality: app.student.nationality ?? 'Indian',
    aadhaarFirst2: app.student.aadhaarFirst2 ?? '',
    aadhaarLast4: app.student.aadhaarLast4 ?? '',
    phone: app.student.phone ?? '',
    altPhone: app.student.altPhone ?? '',
    permanentAddress: app.student.permanentAddress ?? '',
    localAddress: app.student.localAddress ?? '',
    collegeName: app.student.collegeName ?? '',
    universityName: app.student.universityName ?? '',
    rollNumber: app.student.rollNumber ?? '',
    collegeAddress: app.student.collegeAddress ?? '',
    collegePhone: app.student.collegePhone ?? '',
    collegeEmail: app.student.collegeEmail ?? '',
    collegeFax: app.student.collegeFax ?? '',
    principalName: app.student.principalName ?? '',
    affiliationNo: app.student.affiliationNo ?? '',
    aicteCode: app.student.aicteCode ?? '',
    dteCode: app.student.dteCode ?? '',
    facultyName: app.student.facultyName ?? '',
    facultyDesignation: app.student.facultyDesignation ?? '',
    facultyDepartment: app.student.facultyDepartment ?? '',
    facultyEmail: app.student.facultyEmail ?? '',
    facultyPhone: app.student.facultyPhone ?? '',
    category: app.student.category ?? '',
    discipline: app.academic.discipline ?? '',
    branchCode: app.academic.branchCode ?? '',
    degree: app.academic.degree ?? (app.level === 'UG' ? 'B.E.' : 'M.Tech'),
    semester: app.academic.semester ?? '',
    yearOfStudy: app.academic.yearOfStudy ?? '',
    cgpa: app.academic.cgpa ?? '',
    achievements: app.academic.achievements ?? '',
    referenceIssuedBy: app.academic.referenceIssuedBy ?? '',
    durationWeeks: weeks,
    startDate: start,
    endDate: app.project.endDate ?? addDays(start, weeks * 7),
    topic: app.project.topic ?? '',
    synopsis: app.project.synopsis ?? '',
    employeeChildFlag: app.project.employeeChildFlag ?? false,
    declarationSigned: false,
  };
};

/** Empty strings become nulls so a half-filled step still saves as a draft. */
const draftBody = (f: Form) => ({
  ...f,
  gender: f.gender || null,
  aadhaarFirst2: f.aadhaarFirst2 || null,
  achievements: f.achievements.trim() || null,
  referenceIssuedBy: f.referenceIssuedBy.trim() || null,
  category: f.category || null,
  dob: f.dob || null,
  aadhaarLast4: f.aadhaarLast4 || null,
  phone: f.phone || null,
  altPhone: f.altPhone || null,
  localAddress: f.localAddress.trim() || null,
  collegePhone: f.collegePhone.trim() || null,
  collegeEmail: f.collegeEmail.trim() || null,
  collegeFax: f.collegeFax.trim() || null,
  principalName: f.principalName.trim() || null,
  affiliationNo: f.affiliationNo.trim() || null,
  aicteCode: f.aicteCode.trim() || null,
  dteCode: f.dteCode.trim() || null,
  facultyName: f.facultyName.trim() || null,
  facultyDesignation: f.facultyDesignation.trim() || null,
  facultyDepartment: f.facultyDepartment.trim() || null,
  facultyEmail: f.facultyEmail.trim() || null,
  facultyPhone: f.facultyPhone.trim() || null,
  startDate: f.startDate || null,
  endDate: f.endDate || null,
  cgpa: f.cgpa === '' ? undefined : f.cgpa,
  durationWeeks: f.durationWeeks === '' ? undefined : f.durationWeeks,
});

const words = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0);

/* ---- Status panel: what the student should know and do now ---------- */

const Panel = ({ tone, title, children, actions }: { tone: 'info' | 'good' | 'warn' | 'bad'; title: string; children?: ReactNode; actions?: ReactNode }) => {
  const style = {
    info: 'border-ada/25 bg-ada-tint/60',
    good: 'border-emerald-300 bg-emerald-50',
    warn: 'border-amber-300 bg-amber-50',
    bad: 'border-red-200 bg-red-50',
  }[tone];
  return (
    <section className={`rounded-lg border px-5 py-4 ${style}`} aria-live="polite">
      <h2 className="text-base font-semibold">{title}</h2>
      {children && <div className="mt-1.5 space-y-2 text-sm leading-relaxed text-ink-soft">{children}</div>}
      {actions && <div className="mt-4 flex flex-wrap gap-2">{actions}</div>}
    </section>
  );
};

export const ApplicationPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<StepKey>('personal');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'decline' | 'withdraw' | null>(null);
  const [copied, setCopied] = useState(false);
  const [preview, setPreview] = useState<{ title: string; url: string; kind: 'pdf' | 'image' } | null>(null);
  const [reviewDocKey, setReviewDocKey] = useState<string>('');

  const query = useQuery<{ application: StudentApplication }>({ queryKey: ['application'], queryFn: () => api('/api/public/application') });
  const app = query.data?.application;

  useEffect(() => {
    if (query.error instanceof ApiError && query.error.status === 401) navigate('/login', { replace: true });
  }, [query.error, navigate]);

  // Reload the form only when the record itself changes (status or revision),
  // not on every re-fetch: a save or an upload must not wipe what is typed on
  // other steps or untick the declaration.
  const loadedKey = useRef('');
  useEffect(() => {
    if (!app) return;
    const key = `${app.id}:${app.status}:${app.revision}`;
    if (key !== loadedKey.current) {
      loadedKey.current = key;
      setForm(formFrom(app));
      setEditing(false);
    }
  }, [app]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['application'] });
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');

  const saveDraft = useMutation({ mutationFn: (f: Form) => api('/api/public/application/draft', { method: 'PUT', body: JSON.stringify(draftBody(f)) }), onSuccess: () => { setSaved('Saved'); refresh(); }, onError: fail });
  const submit = useMutation({ mutationFn: (f: Form) => api('/api/public/application/submit', { method: 'POST', body: JSON.stringify({ ...f, altPhone: f.altPhone || null, localAddress: f.localAddress.trim() || null, referenceIssuedBy: f.referenceIssuedBy.trim() || null, achievements: f.achievements.trim() || null }) }), onSuccess: () => { setEditing(false); setError(null); refresh(); window.scrollTo(0, 0); }, onError: fail });
  const saveEdit = useMutation({ mutationFn: (f: Form) => api('/api/public/application', { method: 'PATCH', body: JSON.stringify({ ...draftBody(f), revision: app?.revision }) }), onSuccess: () => { setEditing(false); setError(null); refresh(); window.scrollTo(0, 0); }, onError: fail });
  const respond = useMutation({ mutationFn: (response: 'ACCEPT' | 'DECLINE') => api('/api/public/application/offer/respond', { method: 'POST', body: JSON.stringify({ response }) }), onSuccess: () => { setConfirm(null); refresh(); }, onError: fail });
  const withdraw = useMutation({ mutationFn: () => api('/api/public/application/withdraw', { method: 'POST' }), onSuccess: () => { setConfirm(null); refresh(); }, onError: fail });
  const upload = useMutation({ mutationFn: (doc: Record<string, unknown>) => api('/api/public/application/documents', { method: 'POST', body: JSON.stringify(doc) }), onSuccess: () => { setSaved('Document uploaded'); refresh(); }, onError: fail });
  const signOut = useMutation({ mutationFn: () => api('/api/public/auth/logout', { method: 'POST' }), onSettled: () => { queryClient.clear(); navigate('/login', { replace: true }); } });

  const uploadFile = (kind: string, format: string, file: File) => {
    setError(null);
    if (file.size > MAX_UPLOAD_BYTES) return setError(`${file.name} is larger than 10 MB. Scan at a lower resolution and try again.`);
    const lowerName = file.name.toLowerCase();
    const isJpg = file.type === 'image/jpeg' || (!file.type && (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')));
    const isPdf = file.type === 'application/pdf' || (!file.type && lowerName.endsWith('.pdf'));
    if (format === 'JPG' && !isJpg) return setError('The passport-size photo must be a JPG photo.');
    if (format === 'PDF' && !isPdf) return setError('This document must be uploaded as a PDF.');
    const reader = new FileReader();
    reader.onload = () => upload.mutate({ kind, fileName: file.name, mime: format === 'JPG' ? 'image/jpeg' : 'application/pdf', size: file.size, contentBase64: String(reader.result).split(',')[1] });
    reader.onerror = () => setError('The file could not be read. Try again.');
    reader.readAsDataURL(file);
  };

  if (query.isLoading || (app && !form)) {
    return (
      <PublicShell>
        <p className="text-sm text-muted">Loading your application…</p>
      </PublicShell>
    );
  }
  if (!app || !form) {
    return (
      <PublicShell>
        <ErrorNote>{query.error instanceof Error ? query.error.message : 'Your application could not be loaded.'}</ErrorNote>
      </PublicShell>
    );
  }

  const status = app.status;
  const formOpen = status === 'IN_PROGRESS' || status === 'RETURNED_FOR_CORRECTION' || editing;
  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setSaved(null);
    setForm((f) => (f ? { ...f, [key]: value } : f));
  };
  // After submission the identity fields are fixed; the server ignores changes to them.
  const identityLocked = status === 'SUBMITTED';
  const lockHint = identityLocked ? 'Cannot be changed after submission. Contact Admin & HR if it is wrong.' : undefined;
  const synopsisWords = words(form.synopsis);
  const datesInvalid = Boolean(form.startDate && form.endDate && form.endDate <= form.startDate);
  const hasLetter = app.documents.some((d) => d.kind === 'COLLEGE_LETTER');
  const hasPhoto = app.documents.some((d) => d.kind === 'PHOTO');
  const hasMarksheet = app.documents.some((d) => d.kind === 'MARKSHEET');
  const hasAadhaarCard = app.documents.some((d) => d.kind === 'AADHAAR_CARD');
  const hasCollegeId = app.documents.some((d) => d.kind === 'COLLEGE_ID_CARD');
  const weeksRange = DURATION_WEEKS[app.level];
  const durationIssue = durationProblem(app.level, form.durationWeeks === '' ? null : Number(form.durationWeeks), form.startDate, form.endDate);
  // The letters are pre-filled from the application, so they are only issued
  // once every field in steps 1-3 is filled AND valid. Downloading early or with
  // invalid duration/details would produce a wrong letter the college cannot sign.
  const templateMissing: string[] = ([
    ['in Personal details: full name', form.fullName],
    ['date of birth', form.dob],
    ["father's name", form.fatherName],
    ['gender', form.gender],
    ['category', form.category],
    ['Aadhaar first 2 digits', form.aadhaarFirst2],
    ['Aadhaar last 4 digits', form.aadhaarLast4],
    ['mobile number', form.phone],
    ['permanent address', form.permanentAddress],
    ['in College and course: college name', form.collegeName],
    ['university name', form.universityName],
    ['roll number', form.rollNumber],
    ['college contact number', form.collegePhone],
    ['college address', form.collegeAddress],
    ['in College and course: college email id', form.collegeEmail],
    ['college fax number', form.collegeFax],
    ['Principal / HOD name', form.principalName],
    ['university affiliation number', form.affiliationNo],
    ['AICTE permanent code', form.aicteCode],
    ['DTE code', form.dteCode],
    ['faculty coordinator name', form.facultyName],
    ['faculty coordinator designation', form.facultyDesignation],
    ['faculty coordinator department', form.facultyDepartment],
    ['faculty coordinator email id', form.facultyEmail],
    ['faculty coordinator contact number', form.facultyPhone],
    ['discipline', form.discipline],
    ['branch code', form.branchCode],
    ['degree', form.degree],
    ['semester', form.semester],
    ['year of study', form.yearOfStudy],
    ['CGPA', form.cgpa === '' ? '' : String(form.cgpa)],
    ['in Proposed project: duration', form.durationWeeks === '' ? '' : String(form.durationWeeks)],
    ['start date', form.startDate],
    ['end date', form.endDate],
    ['proposed project topic', form.topic],
    ['synopsis', form.synopsis],
  ] as [string, string][]).filter(([, v]) => !String(v).trim()).map(([label]) => label);
  const templateInvalid: string[] = [
    ...(form.aadhaarFirst2 && !/^\d{2}$/.test(form.aadhaarFirst2) ? ['Aadhaar first 2 digits must be 2 digits'] : []),
    ...(form.aadhaarLast4 && !/^\d{4}$/.test(form.aadhaarLast4) ? ['Aadhaar last 4 digits must be 4 digits'] : []),
    ...(form.phone && !/^[6-9]\d{9}$/.test(form.phone) ? ['Mobile number must be 10 digits'] : []),
    ...(form.altPhone && !/^[6-9]\d{9}$/.test(form.altPhone) ? ['Alternate number must be 10 digits'] : []),
    ...(form.collegePhone.trim() && form.collegePhone.trim().length < 6 ? ['College contact number is too short'] : []),
    ...(durationIssue ? [durationIssue] : []),
    ...(synopsisWords > 150 ? ['Synopsis must not exceed 150 words'] : []),
  ];
  const detailsComplete = templateMissing.length === 0 && templateInvalid.length === 0;
  const openTemplate = async (path: string, title?: string) => {
    try {
      await saveDraft.mutateAsync(form);
      if (title) {
        setPreview({ title, url: `${path}?inline=1&t=${Date.now()}`, kind: 'pdf' });
        return;
      }
      const a = document.createElement('a');
      a.href = path;
      a.download = '';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      /* saveDraft's onError already shows the reason */
    }
  };
  const stepIndex = STEPS.findIndex((s) => s.key === step);
  const goTo = (index: number) => {
    setError(null);
    setStep(STEPS[Math.max(0, Math.min(STEPS.length - 1, index))]!.key);
    // Each step starts at its first field, not wherever the last one was scrolled to.
    document.getElementById('form-steps')?.scrollIntoView({ block: 'start' });
  };
  const saveAndNext = () => saveDraft.mutate(form, { onSuccess: () => goTo(stepIndex + 1) });
  // Same rule the server enforces (guideline para 2).
  const canWithdraw = !['WITHDRAWN', 'CANCELLED', 'EXPIRED', 'REJECTED', 'REJECTED_ELIGIBILITY', 'NOT_RECOMMENDED', 'COMPLETED', 'CERTIFICATE_ISSUED'].includes(status);
  const docRow = (doc: { kind: string; label: string; detail: string; required: boolean; format: string }) => {
    const existing = app.documents.find((d) => d.kind === doc.kind);
    return (
      <li key={doc.kind} className="flex flex-wrap items-center justify-between gap-3 py-3">
        <div className="flex min-w-0 items-center gap-3">
          {existing && doc.format === 'JPG' && (
            <img
              src={`/api/public/application/documents/${existing.id}/download?inline=1&v=${existing.version}`}
              alt={doc.label}
              className="h-12 w-10 shrink-0 rounded border border-rule object-cover"
            />
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium">
              {doc.label} {doc.required ? <span className="text-red-700">(required)</span> : <span className="text-muted">(optional)</span>}
            </p>
            <p className="text-xs text-muted">{existing ? `Uploaded ${formatDate(existing.uploadedAt)}${existing.version > 1 ? ` (version ${existing.version})` : ''}${existing.verifiedAt ? ' · verified by ADA' : ''} · ${doc.format}` : `${doc.detail} (${doc.format} only)`}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {existing && (
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() =>
                setPreview({
                  title: doc.label,
                  url: `/api/public/application/documents/${existing.id}/download?inline=1&v=${existing.version}`,
                  kind: doc.format === 'JPG' ? 'image' : 'pdf',
                })
              }
            >
              Preview
            </button>
          )}
          <label className={existing ? 'btn-secondary btn-sm cursor-pointer' : 'btn btn-sm cursor-pointer'}>
            {upload.isPending ? 'Uploading…' : existing ? 'Replace' : 'Upload'}
            <input type="file" className="sr-only" accept={doc.format === 'JPG' ? '.jpg,.jpeg' : '.pdf'} disabled={upload.isPending} onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadFile(doc.kind, doc.format, f); e.target.value = ''; }} />
          </label>
        </div>
      </li>
    );
  };

  /* -- Status panel ---------------------------------------------------- */
  let panel: ReactNode = null;
  switch (status) {
    case 'IN_PROGRESS':
      panel = <Panel tone="info" title="Complete your application">Fill in the five steps below and submit. Your work is saved each time you press Save and continue. On submission you get an application number on this page and by email — keep it safe, it is how you track this application.</Panel>;
      break;
    case 'SUBMITTED':
      panel = (
        <Panel tone="info" title="Application received">
          <p>
            Note your application number at the top of this page — you need it, with your date of birth, to track your
            application. It has also been emailed to {app.student.email}.
          </p>
          <p>Admin &amp; HR will check it against the eligibility rules. You can still correct it until screening starts.</p>
        </Panel>
      );
      break;
    case 'RETURNED_FOR_CORRECTION':
      panel = (
        <Panel tone="warn" title="Admin & HR has asked you to correct your application">
          {app.staffNote && <p className="rounded-md border border-amber-200 bg-white px-3 py-2 text-ink">“{app.staffNote}”</p>}
          <p>Make the changes below and submit again.</p>
        </Panel>
      );
      break;
    case 'HR_SCREENING':
    case 'COMMITTEE_REVIEW':
    case 'DIRECTOR_DECISION':
      panel = <Panel tone="info" title={STATUS_LABELS[status]}>Your application is being considered. No action is needed from you. You will be emailed when there is a decision.</Panel>;
      break;
    case 'OFFER_ISSUED':
      panel = (
        <Panel
          tone="good"
          title="You have been offered a place"
          actions={
            <>
              <button type="button" className="btn" disabled={respond.isPending} onClick={() => respond.mutate('ACCEPT')}>
                Accept the offer
              </button>
              <a className="btn-secondary" href="/api/public/application/documents/offer-letter" target="_blank" rel="noreferrer">
                Offer letter (PDF)
              </a>
              <button type="button" className="btn-danger" onClick={() => setConfirm('decline')}>
                Decline
              </button>
            </>
          }
        >
          <p>
            Report to Admin (HR &amp; FMS), ADA, on <strong className="text-ink">{formatDate(app.offer?.reportingDate)}</strong>. If you do not report on that date your registration is cancelled; the date cannot be changed.
          </p>
          <p>After you accept, this page asks for your police clearance certificate and photo ID. Upload them here before you report.</p>
        </Panel>
      );
      break;
    case 'ACCEPTED':
    case 'DOCUMENT_VERIFIED':
    case 'SECURITY_PASS':
      panel = (
        <Panel
          tone="good"
          title={status === 'ACCEPTED' ? 'Offer accepted. Get ready to report' : 'Reporting in progress'}
          actions={
            <>
              <a className="btn" href="#reporting-documents">
                Upload reporting documents
              </a>
              <a className="btn-secondary" href="/api/public/application/documents/offer-letter" target="_blank" rel="noreferrer">
                Offer letter (PDF)
              </a>
            </>
          }
        >
          <p>
            Report on <strong className="text-ink">{formatDate(app.offer?.reportingDate)}</strong>, 9:00 am, and bring:
          </p>
          <ul className="list-disc space-y-0.5 pl-5">
            <li>Police Clearance Certificate from your place of residence, stating your period of stay and address. You cannot join without it.</li>
            <li>A valid photo ID.</li>
            <li>The signed undertaking, countersigned by your Principal/HOD with the college seal.</li>
            <li>The originals of the documents you uploaded.</li>
          </ul>
          <p>Mobile phones, laptops and storage devices are not allowed inside ADA.</p>
        </Panel>
      );
      break;
    case 'IN_TRAINING':
      panel = <Panel tone="good" title="Training in progress">Working hours are 9:00 am to 5:00 pm. 100% attendance is required for the certificate; if you cannot attend on a day, tell your guide by SMS or email.</Panel>;
      break;
    case 'COMPLETED':
      panel = <Panel tone="good" title="Training completed">Your guide has given clearance. Admin &amp; HR will issue your certificate.</Panel>;
      break;
    case 'CERTIFICATE_ISSUED':
      panel = app.certificate && (
        <Panel
          tone="good"
          title="Your certificate has been issued"
          actions={
            <>
              <a className="btn" href="/api/public/application/documents/certificate" target="_blank" rel="noreferrer">
                Download certificate (PDF)
              </a>
              <button type="button" className="btn-secondary" onClick={() => navigate(`/verify?serial=${encodeURIComponent(app.certificate!.serialNo)}`)}>
                Check it online
              </button>
            </>
          }
        >
          <p>
            Serial number <span className="mono text-ink">{app.certificate.serialNo}</span>, issued {formatDate(app.certificate.issuedAt)}. Anyone can verify it with this number. A duplicate cannot be issued, so keep it safe.
          </p>
        </Panel>
      );
      break;
    case 'REJECTED_ELIGIBILITY':
    case 'NOT_RECOMMENDED':
    case 'REJECTED':
      panel = (
        <Panel tone="bad" title="Your application was not successful">
          {app.staffNote && status !== 'NOT_RECOMMENDED' && <p className="rounded-md border border-red-200 bg-white px-3 py-2 text-ink">Reason given: “{app.staffNote}”</p>}
          <p>Thank you for your interest in ADA. This application is now closed.</p>
        </Panel>
      );
      break;
    case 'WITHDRAWN':
      panel = <Panel tone="bad" title="Application withdrawn">{app.offer?.declinedAt ? 'You declined the offer. ' : ''}This application is closed.</Panel>;
      break;
    case 'CANCELLED':
      panel = <Panel tone="bad" title="Registration cancelled">{app.staffNote ? `Reason: ${app.staffNote}.` : 'This application is closed.'}</Panel>;
      break;
    default:
      panel = null;
  }

  return (
    <PublicShell>
      <div className="space-y-6">
        <header className="card card-pad">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                {app.applicationNo ? (
                  <>
                    <span className="mono font-semibold text-ink-soft select-all">{app.applicationNo}</span>
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => {
                        void navigator.clipboard?.writeText(app.applicationNo ?? '').then(() => {
                          setCopied(true);
                          window.setTimeout(() => setCopied(false), 2000);
                        }).catch(() => undefined);
                      }}
                    >
                      {copied ? 'Copied ✓' : 'Copy'}
                    </button>
                  </>
                ) : (
                  'Your application number is issued when you submit, and emailed to you.'
                )}
              </p>
              <h1 className="mt-1 text-2xl font-bold">{app.student.fullName || 'Your application'}</h1>
              <p className="mt-1 text-sm text-muted">
                {app.level === 'UG' ? 'Undergraduate' : 'Postgraduate'} internship · {app.lab.name} ({app.lab.code}) · Intake {app.intakeYear}
                {app.sponsorName && (app.entryChannel === 'REFERRED' || app.entryChannel === 'NOMINATED') && ` · referred by ${app.sponsorName}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={status} />
              {status !== 'IN_PROGRESS' && (
                <a className="btn-secondary btn-sm" href="/api/public/application/documents/summary-pdf" target="_blank" rel="noreferrer">
                  Application (PDF)
                </a>
              )}
              <button type="button" className="btn-ghost btn-sm" onClick={() => signOut.mutate()}>
                Sign out
              </button>
            </div>
          </div>
          {status !== 'IN_PROGRESS' && (
            <div className="mt-6 border-t border-rule-soft pt-5">
              <RouteBar status={status} />
            </div>
          )}
        </header>

        {panel}
        {error && <ErrorNote>{error}</ErrorNote>}

        {['ACCEPTED', 'DOCUMENT_VERIFIED'].includes(status) && (
          <section id="reporting-documents" className="card card-pad scroll-mt-24">
            <h2 className="section-title">Reporting documents</h2>
            <p className="mt-1 text-sm text-muted">Upload scans in advance so Security can check them quickly. Bring the originals as well.</p>
            <ul className="mt-2 divide-y divide-rule-soft">{DOCS_FOR_REPORTING.map(docRow)}</ul>
          </section>
        )}

        {formOpen ? (
          <section className="card">
            <nav id="form-steps" aria-label="Form steps" className="scroll-mt-24 border-b border-rule px-6 py-3">
              <ol className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                {STEPS.map((s, i) => (
                  <li key={s.key}>
                    <button type="button" onClick={() => goTo(i)} aria-current={s.key === step ? 'step' : undefined} className={`flex items-center gap-2 ${s.key === step ? 'font-semibold text-ink' : 'text-muted hover:text-ink'}`}>
                      <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${s.key === step ? 'bg-ada text-white' : 'bg-slate-100'}`}>{i + 1}</span>
                      {s.label}
                    </button>
                  </li>
                ))}
              </ol>
            </nav>

            <div className="p-6">
              {step === 'personal' && (
                <div className="grid gap-5 md:grid-cols-2">
                  <Field label="Full name" htmlFor="fullName" hint={lockHint ?? 'As on your 10th standard certificate.'}>
                    <input id="fullName" className="field" value={form.fullName} onChange={(e) => set('fullName', e.target.value)} maxLength={100} autoComplete="name" readOnly={identityLocked} />
                  </Field>
                  <Field label="Date of birth" htmlFor="dob" hint={lockHint}>
                    <DateField id="dob" value={form.dob} max={isoToday()} disabled={identityLocked} onChange={(v) => set('dob', v)} />
                  </Field>
                  <Field label="Father's name" htmlFor="fatherName" hint={lockHint}>
                    <input id="fatherName" className="field" value={form.fatherName} onChange={(e) => set('fatherName', e.target.value)} maxLength={100} readOnly={identityLocked} />
                  </Field>
                  <Field label="Gender" htmlFor="gender">
                    <select id="gender" className="field" value={form.gender} onChange={(e) => set('gender', e.target.value)} disabled={identityLocked}>
                      <option value="">Choose</option>
                      <option>Male</option>
                      <option>Female</option>
                      <option>Other</option>
                    </select>
                  </Field>
                  <Field label="Nationality" htmlFor="nationality" hint="Only Indian citizens are eligible.">
                    <input id="nationality" className="field" value={form.nationality} readOnly />
                  </Field>
                  <Field label="Category" htmlFor="category">
                    <select id="category" className="field" value={form.category} onChange={(e) => set('category', e.target.value)}>
                      <option value="">Choose</option>
                      <option value="GENERAL">General</option>
                      <option value="EWS">EWS</option>
                      <option value="OBC">OBC</option>
                      <option value="SC">SC</option>
                      <option value="ST">ST</option>
                    </select>
                  </Field>
                  <Field label="Aadhaar: first 2 digits" htmlFor="aadhaarFirst2" hint={lockHint ?? 'Only the first two and last four digits are asked for, as in the ADA form.'}>
                    <input id="aadhaarFirst2" className="field mono" inputMode="numeric" maxLength={2} placeholder="12" value={form.aadhaarFirst2} onChange={(e) => set('aadhaarFirst2', e.target.value.replace(/\D/g, '').slice(0, 2))} readOnly={identityLocked} />
                  </Field>
                  <Field label="Aadhaar: last 4 digits" htmlFor="aadhaar" hint={lockHint}>
                    <input id="aadhaar" className="field mono" inputMode="numeric" maxLength={4} placeholder="1234" value={form.aadhaarLast4} onChange={(e) => set('aadhaarLast4', e.target.value.replace(/\D/g, ''))} readOnly={identityLocked} />
                  </Field>
                  <Field label="Mobile number" htmlFor="phone" hint="10 digits, without +91.">
                    <input id="phone" type="tel" className="field" inputMode="numeric" maxLength={10} value={form.phone} onChange={(e) => set('phone', e.target.value.replace(/\D/g, ''))} autoComplete="tel-national" />
                  </Field>
                  <Field label="Alternate number (optional)" htmlFor="altPhone">
                    <input id="altPhone" type="tel" className="field" inputMode="numeric" maxLength={10} value={form.altPhone} onChange={(e) => set('altPhone', e.target.value.replace(/\D/g, ''))} />
                  </Field>
                  <Field label="Permanent address" htmlFor="permanentAddress" className="md:col-span-2">
                    <textarea id="permanentAddress" rows={2} className="field" value={form.permanentAddress} onChange={(e) => set('permanentAddress', e.target.value)} maxLength={500} />
                  </Field>
                  <Field label="Local address (if any, optional)" htmlFor="localAddress" hint="Where you will stay during the internship, if different from permanent address." className="md:col-span-2">
                    <textarea id="localAddress" rows={2} className="field" value={form.localAddress} onChange={(e) => set('localAddress', e.target.value)} maxLength={500} />
                  </Field>
                </div>
              )}

              {step === 'academic' && (
                <div className="grid gap-5 md:grid-cols-2">
                  <Field label="College or institution" htmlFor="collegeName" hint="Exactly as on the college letterhead. It is printed on your certificate." className="md:col-span-2">
                    <input id="collegeName" className="field" value={form.collegeName} onChange={(e) => set('collegeName', e.target.value)} maxLength={150} />
                  </Field>
                  <Field label="University" htmlFor="universityName">
                    <input id="universityName" className="field" value={form.universityName} onChange={(e) => set('universityName', e.target.value)} maxLength={150} />
                  </Field>
                  <Field label="University registration / roll number" htmlFor="rollNumber">
                    <input id="rollNumber" className="field mono" value={form.rollNumber} onChange={(e) => set('rollNumber', e.target.value.toUpperCase())} maxLength={40} />
                  </Field>
                  <Field label="College contact number" htmlFor="collegePhone" hint="Landline or office mobile number of the college.">
                    <input id="collegePhone" type="tel" className="field" value={form.collegePhone} onChange={(e) => set('collegePhone', e.target.value)} maxLength={30} placeholder="080-26761234" />
                  </Field>
                  <Field label="Reference letter issued by (optional)" htmlFor="referenceIssuedBy" hint="Name / designation of Principal or HOD issuing the letter.">
                    <input id="referenceIssuedBy" className="field" value={form.referenceIssuedBy} onChange={(e) => set('referenceIssuedBy', e.target.value)} maxLength={150} placeholder="Principal / HOD" />
                  </Field>
                  <Field label="College address with PIN" htmlFor="collegeAddress" className="md:col-span-2">
                    <textarea id="collegeAddress" rows={2} className="field" value={form.collegeAddress} onChange={(e) => set('collegeAddress', e.target.value)} maxLength={300} />
                  </Field>
                  <div className="md:col-span-2 mt-2 border-t border-rule-soft pt-4">
                    <h3 className="text-sm font-semibold">College office details</h3>
                    <p className="mt-1 text-xs text-ink-soft">
                      Ask your college office for these values. They are printed on the recommendation letter, so the letter is complete before your Principal or HOD signs it.
                    </p>
                  </div>
                  <Field label="College email id" htmlFor="collegeEmail" hint="Official email of the college office.">
                    <input id="collegeEmail" type="email" className="field" value={form.collegeEmail} onChange={(e) => set('collegeEmail', e.target.value)} maxLength={150} placeholder="office@college.edu.in" />
                  </Field>
                  <Field label="College fax number" htmlFor="collegeFax">
                    <input id="collegeFax" className="field" value={form.collegeFax} onChange={(e) => set('collegeFax', e.target.value)} maxLength={30} placeholder="080-26761235" />
                  </Field>
                  <Field label="Principal / Director name" htmlFor="principalName" hint="The person who signs the letter and holds the seal.">
                    <input id="principalName" className="field" value={form.principalName} onChange={(e) => set('principalName', e.target.value)} maxLength={100} />
                  </Field>
                  <Field label="University affiliation number" htmlFor="affiliationNo" hint="The affiliation number the university gave the college.">
                    <input id="affiliationNo" className="field" value={form.affiliationNo} onChange={(e) => set('affiliationNo', e.target.value)} maxLength={50} />
                  </Field>
                  <Field label="AICTE permanent code" htmlFor="aicteCode" hint="From the college AICTE approval letter.">
                    <input id="aicteCode" className="field mono" value={form.aicteCode} onChange={(e) => set('aicteCode', e.target.value)} maxLength={30} />
                  </Field>
                  <Field label="DTE code" htmlFor="dteCode" hint="State Directorate of Technical Education code, if your state uses one.">
                    <input id="dteCode" className="field mono" value={form.dteCode} onChange={(e) => set('dteCode', e.target.value)} maxLength={30} />
                  </Field>
                  <div className="md:col-span-2 mt-2 border-t border-rule-soft pt-4">
                    <h3 className="text-sm font-semibold">Faculty coordinator</h3>
                    <p className="mt-1 text-xs text-ink-soft">
                      The teacher your college names to coordinate this internship. ADA contacts this person for attendance and clearance.
                    </p>
                  </div>
                  <Field label="Faculty coordinator name" htmlFor="facultyName">
                    <input id="facultyName" className="field" value={form.facultyName} onChange={(e) => set('facultyName', e.target.value)} maxLength={100} />
                  </Field>
                  <Field label="Designation" htmlFor="facultyDesignation">
                    <input id="facultyDesignation" className="field" value={form.facultyDesignation} onChange={(e) => set('facultyDesignation', e.target.value)} maxLength={100} placeholder="Assistant Professor" />
                  </Field>
                  <Field label="Department" htmlFor="facultyDepartment">
                    <input id="facultyDepartment" className="field" value={form.facultyDepartment} onChange={(e) => set('facultyDepartment', e.target.value)} maxLength={100} placeholder="Aeronautical Engineering" />
                  </Field>
                  <Field label="Faculty coordinator email id" htmlFor="facultyEmail">
                    <input id="facultyEmail" type="email" className="field" value={form.facultyEmail} onChange={(e) => set('facultyEmail', e.target.value)} maxLength={150} />
                  </Field>
                  <Field label="Faculty coordinator contact number" htmlFor="facultyPhone" className="md:col-span-2">
                    <input id="facultyPhone" type="tel" className="field" value={form.facultyPhone} onChange={(e) => set('facultyPhone', e.target.value)} maxLength={30} />
                  </Field>
                  <Field label="Degree" htmlFor="degree">
                    <select id="degree" className="field" value={form.degree} onChange={(e) => set('degree', e.target.value)}>
                      {(app.level === 'UG' ? ['B.E.', 'B.Tech'] : ['M.E.', 'M.Tech']).map((d) => (
                        <option key={d}>{d}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Discipline" htmlFor="discipline" hint="For example, Aeronautical Engineering.">
                    <input id="discipline" className="field" value={form.discipline} onChange={(e) => set('discipline', e.target.value)} maxLength={100} />
                  </Field>
                  <Field label="Branch code" htmlFor="branchCode" hint="For example, AE or ECE.">
                    <input id="branchCode" className="field" value={form.branchCode} onChange={(e) => set('branchCode', e.target.value.toUpperCase())} maxLength={20} />
                  </Field>
                  <Field label="Semester completed" htmlFor="semester" hint={app.level === 'UG' ? 'Eligible after 4th or 6th semester.' : 'Eligible in 3rd or 4th semester.'}>
                    <input id="semester" className="field" placeholder="6th" value={form.semester} onChange={(e) => set('semester', e.target.value)} maxLength={20} />
                  </Field>
                  <Field label="Year of study" htmlFor="yearOfStudy">
                    <input id="yearOfStudy" className="field" placeholder="3rd year" value={form.yearOfStudy} onChange={(e) => set('yearOfStudy', e.target.value)} maxLength={20} />
                  </Field>
                  <Field label="Average CGPA (out of 10)" htmlFor="cgpa" hint="Average of all semesters completed.">
                    <input id="cgpa" type="number" step="0.01" min={0} max={10} className="field num" value={form.cgpa} onChange={(e) => set('cgpa', e.target.value === '' ? '' : Number(e.target.value))} />
                  </Field>
                  <Field label="Achievements (optional)" htmlFor="achievements" hint="Awards / professional membership, if any." className="md:col-span-2">
                    <textarea id="achievements" rows={2} className="field" value={form.achievements} onChange={(e) => set('achievements', e.target.value)} maxLength={500} />
                  </Field>
                </div>
              )}

              {step === 'project' && (
                <div className="space-y-5">
                  <div className="grid gap-5 md:grid-cols-3">
                    <Field label="Duration in weeks" htmlFor="durationWeeks" hint={`${app.level === 'UG' ? 'Undergraduate' : 'Postgraduate'}: ${weeksRange.text}.`} error={form.durationWeeks !== '' && durationIssue && !datesInvalid ? durationIssue : null}>
                      <input
                        id="durationWeeks"
                        type="number"
                        min={weeksRange.min}
                        max={weeksRange.max}
                        className="field num"
                        value={form.durationWeeks}
                        onChange={(e) => {
                          const w = e.target.value === '' ? '' : Number(e.target.value);
                          setForm((f) => (f ? { ...f, durationWeeks: w, endDate: f.startDate && w ? addDays(f.startDate, Number(w) * 7) : f.endDate } : f));
                        }}
                      />
                    </Field>
                    <Field label="Start date" htmlFor="startDate" hint="At least a month from today.">
                      <DateField
                        id="startDate"
                        min={addDays(isoToday(), 30)}
                        value={form.startDate}
                        onChange={(start) => {
                          setForm((f) => (f ? { ...f, startDate: start, endDate: start && f.durationWeeks ? addDays(start, Number(f.durationWeeks) * 7) : f.endDate } : f));
                        }}
                      />
                    </Field>
                    <Field label="End date" htmlFor="endDate" error={datesInvalid ? 'The end date must be after the start date.' : null} hint="Filled in from the start date and duration.">
                      <DateField id="endDate" min={form.startDate} value={form.endDate} invalid={datesInvalid} onChange={(v) => set('endDate', v)} />
                    </Field>
                  </div>
                  <Field label="Proposed project topic" htmlFor="topic">
                    <input id="topic" className="field" value={form.topic} onChange={(e) => set('topic', e.target.value)} maxLength={250} />
                  </Field>
                  <Field
                    label={
                      <span className="flex justify-between">
                        <span>Synopsis</span>
                        <span className={`num font-normal ${synopsisWords > 150 ? 'font-semibold text-red-700' : 'text-muted'}`}>{synopsisWords} / 150 words</span>
                      </span>
                    }
                    htmlFor="synopsis"
                    error={synopsisWords > 150 ? 'The guidelines allow at most 150 words.' : null}
                    hint="Objectives, method and why the work suits ADA."
                  >
                    <textarea id="synopsis" rows={6} className={`field ${synopsisWords > 150 ? 'field-error' : ''}`} value={form.synopsis} onChange={(e) => set('synopsis', e.target.value)} />
                  </Field>
                  <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" className="mt-1" checked={form.employeeChildFlag} onChange={(e) => set('employeeChildFlag', e.target.checked)} />
                    I am the son or daughter of an ADA employee.
                  </label>
                </div>
              )}

              {step === 'docs' && (
                <div className="space-y-5">
                  <div className="rounded-md bg-slate-50 px-4 py-3 text-sm">
                    <p className="max-w-2xl text-ink-soft">
                      The letters and undertaking are pre-filled with your details in ADA&apos;s exact format, so they unlock only after every field in steps 1–3 is complete and valid. Download, print the recommendation letter on college letterhead, get it signed and sealed by your Principal/HOD, then upload the PDF scan below.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" className="btn-secondary btn-sm" disabled={!detailsComplete || saveDraft.isPending} onClick={() => void openTemplate('/api/public/application/documents/recommendation-template')}>
                        Download recommendation letter (PDF)
                      </button>
                      <button type="button" className="btn-ghost btn-sm" disabled={!detailsComplete || saveDraft.isPending} onClick={() => void openTemplate('/api/public/application/documents/recommendation-template', 'College recommendation letter (pre-filled)')}>
                        Preview
                      </button>
                      <button type="button" className="btn-secondary btn-sm" disabled={!detailsComplete || saveDraft.isPending} onClick={() => void openTemplate('/api/public/application/documents/covering-letter-template')}>
                        Download covering letter (PDF)
                      </button>
                      <button type="button" className="btn-ghost btn-sm" disabled={!detailsComplete || saveDraft.isPending} onClick={() => void openTemplate('/api/public/application/documents/covering-letter-template', 'Covering letter (pre-filled)')}>
                        Preview
                      </button>
                      <button type="button" className="btn-secondary btn-sm" disabled={!detailsComplete || saveDraft.isPending} onClick={() => void openTemplate('/api/public/application/documents/undertaking-template')}>
                        Download undertaking (PDF)
                      </button>
                      <button type="button" className="btn-ghost btn-sm" disabled={!detailsComplete || saveDraft.isPending} onClick={() => void openTemplate('/api/public/application/documents/undertaking-template', 'Student undertaking (pre-filled)')}>
                        Preview
                      </button>
                    </div>
                    {templateMissing.length > 0 && (
                      <p className="mt-2 text-xs text-red-700">
                        Complete every field in steps 1–3 before downloading. Still missing: {templateMissing.join(', ')}.
                      </p>
                    )}
                    {templateInvalid.length > 0 && (
                      <p className="mt-1 text-xs text-red-700">
                        Fix before downloading: {templateInvalid.join('; ')}.
                      </p>
                    )}
                  </div>
                  <ul className="divide-y divide-rule-soft">{DOCS_BEFORE_SUBMIT.map(docRow)}</ul>
                  <p className="hint">Passport photo: JPG only. Every other document: PDF only. Up to 10 MB each. Uploading again replaces the earlier copy; ADA keeps both versions. Use Preview to check the PDF or photo you uploaded.</p>
                </div>
              )}

              {step === 'review' && (() => {
                const uploadedPdfs = DOCS_BEFORE_SUBMIT.filter((d) => d.format === 'PDF')
                  .map((d) => {
                    const doc = app.documents.find((u) => u.kind === d.kind);
                    return doc ? { key: d.kind, label: d.label, url: `/api/public/application/documents/${doc.id}/download?inline=1&v=${doc.version}` } : null;
                  })
                  .filter((x): x is { key: string; label: string; url: string } => Boolean(x));
                if (detailsComplete) {
                  uploadedPdfs.push({ key: 'SUMMARY_PDF', label: 'Filled application form (PDF)', url: '/api/public/application/documents/summary-pdf?inline=1' });
                }
                const activeReviewDoc = uploadedPdfs.find((d) => d.key === reviewDocKey) ?? uploadedPdfs[0] ?? null;
                const photoDoc = app.documents.find((d) => d.kind === 'PHOTO');

                return (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <Facts
                          items={[
                            ['Name', form.fullName],
                            ["Father's name", form.fatherName],
                            ['Date of birth', formatDate(form.dob)],
                            ['Gender & category', [form.gender, form.category].filter(Boolean).join(' · ')],
                            ['Nationality', form.nationality],
                            ['Aadhaar', <span className="mono">{form.aadhaarFirst2 && form.aadhaarLast4 ? `${form.aadhaarFirst2}XXXXXX${form.aadhaarLast4}` : '—'}</span>],
                            ['Mobile & alternate', [form.phone, form.altPhone].filter(Boolean).join(' / ')],
                            ['Email', app.student.email],
                            ['Permanent address', form.permanentAddress],
                            ['Local address', form.localAddress || 'Same as permanent / none'],
                            ['College', form.collegeName],
                            ['College contact no.', form.collegePhone],
                            ['College address', form.collegeAddress],
                            ['University & roll number', [form.universityName, form.rollNumber].filter(Boolean).join(', ')],
                            ['Course', [form.degree, form.discipline, form.branchCode && `(${form.branchCode})`, form.semester && `${form.semester} semester`, form.yearOfStudy].filter(Boolean).join(', ')],
                            ['CGPA', form.cgpa],
                            ['Reference letter issued by', form.referenceIssuedBy || 'Principal / HOD'],
                            ...(form.achievements.trim() ? ([['Achievements', form.achievements]] as [string, ReactNode][]) : []),
                            ['Proposed project topic', form.topic],
                            ['Proposed project period', `${formatDate(form.startDate)} to ${formatDate(form.endDate)} (${form.durationWeeks} weeks)`],
                            ['Child of ADA employee', form.employeeChildFlag ? 'Yes' : 'No'],
                            ['Lab (from referral code)', `${app.lab.name} (${app.lab.code})`],
                            ...(durationIssue ? ([['Duration', <span className="font-semibold text-red-700">{durationIssue}</span>]] as [string, ReactNode][]) : []),
                          ]}
                        />
                        {form.synopsis && (
                          <div className="mt-4 rounded-md border border-rule-soft bg-slate-50 px-4 py-3">
                            <p className="text-xs font-medium text-muted">Proposed project synopsis ({synopsisWords} / 150 words)</p>
                            <p className="mt-1 text-sm leading-relaxed whitespace-pre-line">{form.synopsis}</p>
                          </div>
                        )}
                      </div>
                      {photoDoc && (
                        <div className="shrink-0 rounded-md border border-rule bg-white p-2 text-center">
                          <img
                            src={`/api/public/application/documents/${photoDoc.id}/download?inline=1&v=${photoDoc.version}`}
                            alt="Passport-size photograph"
                            className="h-32 w-26 rounded object-cover"
                          />
                          <p className="mt-1 text-[11px] text-muted">Passport photo (JPG)</p>
                        </div>
                      )}
                    </div>

                    <div className="rounded-md border border-rule p-4">
                      <h3 className="text-sm font-semibold">Documents &amp; PDF review</h3>
                      <ul className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                        {[
                          ['College recommendation letter (PDF)', hasLetter, true],
                          ['Passport-size photo (JPG)', hasPhoto, true],
                          ['Marksheet of all semesters (PDF)', hasMarksheet, true],
                          ['Copy of latest Aadhaar card (PDF)', hasAadhaarCard, true],
                          ['College ID card (PDF)', hasCollegeId, true],
                          ['Signed undertaking (PDF)', app.documents.some((d) => d.kind === 'UNDERTAKING'), false],
                        ].map(([label, ok, req]) => (
                          <li key={String(label)} className="flex items-center justify-between rounded bg-slate-50 px-3 py-2">
                            <span>{label}</span>
                            {ok ? (
                              <span className="font-semibold text-emerald-700">Uploaded ✓</span>
                            ) : req ? (
                              <span className="font-semibold text-red-700">Missing (required)</span>
                            ) : (
                              <span className="text-muted">Optional now</span>
                            )}
                          </li>
                        ))}
                      </ul>

                      {uploadedPdfs.length > 0 && (
                        <div className="mt-4 border-t border-rule-soft pt-4">
                          <p className="text-xs font-medium text-muted">Review your uploaded PDFs and application form before submitting:</p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {uploadedPdfs.map((d) => (
                              <button
                                key={d.key}
                                type="button"
                                className={activeReviewDoc?.key === d.key ? 'btn btn-sm' : 'btn-secondary btn-sm'}
                                onClick={() => setReviewDocKey(d.key)}
                              >
                                {d.label}
                              </button>
                            ))}
                          </div>
                          {activeReviewDoc && (
                            <div className="mt-3 overflow-hidden rounded-md border border-rule bg-slate-100">
                              <div className="flex items-center justify-between border-b border-rule bg-white px-3 py-2 text-xs">
                                <span className="font-medium">{activeReviewDoc.label}</span>
                                <a className="text-ada underline" href={activeReviewDoc.url} target="_blank" rel="noreferrer">
                                  Open in new tab
                                </a>
                              </div>
                              <iframe
                                key={activeReviewDoc.url}
                                title={activeReviewDoc.label}
                                src={activeReviewDoc.url}
                                className="h-[420px] w-full bg-white"
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {status !== 'SUBMITTED' && (
                      <label className="flex items-start gap-3 rounded-md border border-rule bg-slate-50 px-4 py-3 text-sm leading-relaxed">
                        <input type="checkbox" className="mt-1" checked={form.declarationSigned} onChange={(e) => set('declarationSigned', e.target.checked)} />
                        The above information is correct as per best of my knowledge and belief. In case, information is found to be incorrect, my candidature may be cancelled. I understand there is no stipend, that 100% attendance is required, and that I must produce a police clearance certificate to join.
                      </label>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule bg-slate-50 px-6 py-4">
              <div className="flex items-center gap-3">
                <button type="button" className="btn-secondary" onClick={() => goTo(stepIndex - 1)} disabled={stepIndex === 0}>
                  Back
                </button>
                {status !== 'SUBMITTED' && (
                  <button type="button" className="btn-ghost" onClick={() => saveDraft.mutate(form)} disabled={saveDraft.isPending}>
                    {saveDraft.isPending ? 'Saving…' : 'Save'}
                  </button>
                )}
                {saved && <span role="status" className="text-sm text-emerald-700">✓ {saved}</span>}
                {editing && (
                  <button type="button" className="btn-ghost" onClick={() => { setEditing(false); setForm(formFrom(app)); setError(null); }}>
                    Cancel changes
                  </button>
                )}
              </div>
              {stepIndex < STEPS.length - 1 ? (
                status === 'SUBMITTED' ? (
                  <button type="button" className="btn" onClick={() => goTo(stepIndex + 1)}>
                    Next
                  </button>
                ) : (
                  <button type="button" className="btn" onClick={saveAndNext} disabled={saveDraft.isPending}>
                    Save and continue
                  </button>
                )
              ) : status === 'SUBMITTED' ? (
                <button type="button" className="btn" disabled={saveEdit.isPending || synopsisWords > 150 || Boolean(durationIssue)} onClick={() => saveEdit.mutate(form)}>
                  {saveEdit.isPending ? 'Saving…' : 'Save changes'}
                </button>
              ) : (
                <button type="button" className="btn" disabled={submit.isPending || !form.declarationSigned || !detailsComplete || !hasLetter || !hasPhoto || !hasMarksheet || !hasAadhaarCard || !hasCollegeId} onClick={() => submit.mutate(form)}>
                  {submit.isPending ? 'Submitting…' : status === 'RETURNED_FOR_CORRECTION' ? 'Submit again' : 'Submit application'}
                </button>
              )}
            </div>
          </section>
        ) : (
          <section className="card card-pad">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="section-title">Your application</h2>
                <p className="text-sm text-muted">Submitted {formatDate(app.submittedAt ?? null)}{app.revision > 1 ? `, revised ${app.revision - 1} time${app.revision > 2 ? 's' : ''}` : ''}</p>
              </div>
              {app.editable && (
                <button type="button" className="btn-secondary" onClick={() => { setForm(formFrom(app)); setEditing(true); setStep('personal'); }}>
                  Correct my application
                </button>
              )}
            </div>
            <Facts
              items={[
                ['Name', app.student.fullName],
                ["Father's name", app.student.fatherName],
                ['Date of birth', formatDate(app.student.dob)],
                ['Gender & category', [app.student.gender, app.student.category].filter(Boolean).join(' · ')],
                ['Email', app.student.email],
                ['Mobile', [app.student.phone, app.student.altPhone].filter(Boolean).join(' / ')],
                ['Aadhaar', <span className="mono">{app.student.aadhaarMasked}</span>],
                ['Permanent address', app.student.permanentAddress],
                ['Local address', app.student.localAddress || 'Same as permanent / none'],
                ['College', app.student.collegeName],
                ['College contact no.', app.student.collegePhone],
                ['College address', app.student.collegeAddress],
                ['University and roll number', [app.student.universityName, app.student.rollNumber].filter(Boolean).join(', ')],
                ['Course', [app.academic.degree, app.academic.discipline, app.academic.branchCode && `(${app.academic.branchCode})`].filter(Boolean).join(', ')],
                ['CGPA', app.academic.cgpa],
                ...(app.academic.achievements ? ([['Achievements', app.academic.achievements]] as [string, ReactNode][]) : []),
                ['Period', `${formatDate(app.project.startDate)} to ${formatDate(app.project.endDate)} (${app.project.durationWeeks ?? '—'} weeks)`],
                ['Proposed project', app.project.topic],
              ]}
            />
            {app.project.synopsis && (
              <div className="mt-5 border-t border-rule-soft pt-4">
                <p className="text-xs text-muted">Synopsis</p>
                <p className="mt-1 max-w-prose text-sm leading-relaxed whitespace-pre-line">{app.project.synopsis}</p>
              </div>
            )}
            {app.documents.length > 0 && (
              <div className="mt-5 border-t border-rule-soft pt-4">
                <p className="mb-2 text-xs font-medium text-muted">Submitted documents</p>
                <ul className="divide-y divide-rule-soft">
                  {app.documents.map((doc) => {
                    const meta = [...DOCS_BEFORE_SUBMIT, ...DOCS_FOR_REPORTING].find((d) => d.kind === doc.kind);
                    const isImg = doc.kind === 'PHOTO';
                    const url = `/api/public/application/documents/${doc.id}/download?inline=1&v=${doc.version}`;
                    return (
                      <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                        <span>
                          {meta?.label ?? doc.kind}
                          {doc.version > 1 && <span className="ml-1.5 text-xs text-muted">(v{doc.version})</span>}
                        </span>
                        <button
                          type="button"
                          className="btn-ghost btn-sm"
                          onClick={() => setPreview({ title: meta?.label ?? doc.kind, url, kind: isImg ? 'image' : 'pdf' })}
                        >
                          Preview
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            {app.lockNotice && <p className="hint mt-5">{app.lockNotice}</p>}
          </section>
        )}

        {canWithdraw && (
          <p className="text-sm text-muted">
            No longer want this internship?{' '}
            <button type="button" className="font-medium text-red-700 underline" onClick={() => setConfirm('withdraw')}>
              Withdraw my application
            </button>
          </p>
        )}
      </div>

      {preview && (
        <Dialog
          wide
          title={preview.title}
          onClose={() => setPreview(null)}
          footer={
            <>
              <a className="btn-secondary" href={preview.url} target="_blank" rel="noreferrer">
                Open in new tab
              </a>
              <button type="button" className="btn" onClick={() => setPreview(null)}>
                Close
              </button>
            </>
          }
        >
          {preview.kind === 'image' ? (
            <img src={preview.url} alt={preview.title} className="mx-auto max-h-[65vh] rounded border border-rule object-contain" />
          ) : (
            <iframe title={preview.title} src={preview.url} className="h-[68vh] w-full rounded border border-rule bg-white" />
          )}
        </Dialog>
      )}

      {confirm && (
        <Dialog
          title={confirm === 'decline' ? 'Decline the offer?' : 'Withdraw your application?'}
          onClose={() => setConfirm(null)}
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setConfirm(null)}>
                Go back
              </button>
              <button
                type="button"
                className="btn-danger"
                disabled={respond.isPending || withdraw.isPending}
                onClick={() => (confirm === 'decline' ? respond.mutate('DECLINE') : withdraw.mutate())}
              >
                {confirm === 'decline' ? 'Decline offer' : 'Withdraw application'}
              </button>
            </>
          }
        >
          <p>This is final. Your application will be closed and cannot be reopened.</p>
        </Dialog>
      )}
    </PublicShell>
  );
};
