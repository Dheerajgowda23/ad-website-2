export const LEVELS = ['UG', 'PG'] as const;
export type Level = (typeof LEVELS)[number];

/**
 * The application state machine - handoff §4.
 *
 * One status at a time. Transitions are owned by a service; a client never sends
 * a status. Declared here so the API, both UIs and tests agree on the same edges.
 */
export const APPLICATION_STATUSES = [
  'INVITED',
  'IN_PROGRESS',
  'SUBMITTED',
  'RETURNED_FOR_CORRECTION',
  'HR_SCREENING',
  'REJECTED_ELIGIBILITY',
  'COMMITTEE_REVIEW',
  'NOT_RECOMMENDED',
  'DIRECTOR_DECISION',
  'REJECTED',
  'OFFER_ISSUED',
  'ACCEPTED',
  'DOCUMENT_VERIFIED',
  'SECURITY_PASS',
  'IN_TRAINING',
  'COMPLETED',
  'CERTIFICATE_ISSUED',
  'WITHDRAWN',
  'CANCELLED',
  'EXPIRED',
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** Plain-English status names, shared by the student and staff portals. */
export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  INVITED: 'Invited',
  IN_PROGRESS: 'Form in progress',
  SUBMITTED: 'Submitted',
  RETURNED_FOR_CORRECTION: 'Returned for correction',
  HR_SCREENING: 'HR screening',
  REJECTED_ELIGIBILITY: 'Not eligible',
  COMMITTEE_REVIEW: 'Committee review',
  NOT_RECOMMENDED: 'Not recommended',
  DIRECTOR_DECISION: 'Awaiting Director',
  REJECTED: 'Not selected',
  OFFER_ISSUED: 'Offer issued',
  ACCEPTED: 'Offer accepted',
  DOCUMENT_VERIFIED: 'Documents verified',
  SECURITY_PASS: 'Security pass issued',
  IN_TRAINING: 'In training',
  COMPLETED: 'Training completed',
  CERTIFICATE_ISSUED: 'Certificate issued',
  WITHDRAWN: 'Withdrawn',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
};

/** Visual tone for a status: who has the ball, or how it ended. */
export type StatusTone = 'neutral' | 'waiting' | 'action' | 'success' | 'stopped';

export const STATUS_TONE: Record<ApplicationStatus, StatusTone> = {
  INVITED: 'neutral',
  IN_PROGRESS: 'neutral',
  SUBMITTED: 'action',
  RETURNED_FOR_CORRECTION: 'waiting',
  HR_SCREENING: 'action',
  REJECTED_ELIGIBILITY: 'stopped',
  COMMITTEE_REVIEW: 'action',
  NOT_RECOMMENDED: 'stopped',
  DIRECTOR_DECISION: 'action',
  REJECTED: 'stopped',
  OFFER_ISSUED: 'waiting',
  ACCEPTED: 'action',
  DOCUMENT_VERIFIED: 'action',
  SECURITY_PASS: 'action',
  IN_TRAINING: 'success',
  COMPLETED: 'action',
  CERTIFICATE_ISSUED: 'success',
  WITHDRAWN: 'stopped',
  CANCELLED: 'stopped',
  EXPIRED: 'stopped',
};

/** The route an application travels, in the order ADA's guidelines set out. */
export const ROUTE_STAGES = [
  { key: 'submitted', label: 'Submitted', statuses: ['SUBMITTED', 'RETURNED_FOR_CORRECTION'] },
  { key: 'screening', label: 'HR screening', statuses: ['HR_SCREENING', 'REJECTED_ELIGIBILITY'] },
  { key: 'committee', label: 'Committee', statuses: ['COMMITTEE_REVIEW', 'NOT_RECOMMENDED'] },
  { key: 'director', label: 'Director', statuses: ['DIRECTOR_DECISION', 'REJECTED'] },
  { key: 'offer', label: 'Offer', statuses: ['OFFER_ISSUED'] },
  { key: 'reporting', label: 'Reporting', statuses: ['ACCEPTED', 'DOCUMENT_VERIFIED', 'SECURITY_PASS'] },
  { key: 'training', label: 'Training', statuses: ['IN_TRAINING', 'COMPLETED'] },
  { key: 'certificate', label: 'Certificate', statuses: ['CERTIFICATE_ISSUED'] },
] as const satisfies readonly { key: string; label: string; statuses: readonly ApplicationStatus[] }[];

/** Index of the stage a status belongs to; -1 before submission. */
export const routeStageIndex = (status: ApplicationStatus): number =>
  ROUTE_STAGES.findIndex((stage) => (stage.statuses as readonly ApplicationStatus[]).includes(status));

const FORWARD: Partial<Record<ApplicationStatus, readonly ApplicationStatus[]>> = {
  INVITED: ['IN_PROGRESS', 'EXPIRED'],
  IN_PROGRESS: ['SUBMITTED', 'EXPIRED'],
  SUBMITTED: ['HR_SCREENING', 'RETURNED_FOR_CORRECTION'],
  RETURNED_FOR_CORRECTION: ['SUBMITTED'],
  HR_SCREENING: ['COMMITTEE_REVIEW', 'REJECTED_ELIGIBILITY'],
  COMMITTEE_REVIEW: ['DIRECTOR_DECISION', 'NOT_RECOMMENDED'],
  DIRECTOR_DECISION: ['OFFER_ISSUED', 'REJECTED'],
  OFFER_ISSUED: ['ACCEPTED', 'EXPIRED'],
  ACCEPTED: ['DOCUMENT_VERIFIED'],
  DOCUMENT_VERIFIED: ['SECURITY_PASS'],
  SECURITY_PASS: ['IN_TRAINING'],
  IN_TRAINING: ['COMPLETED'],
  COMPLETED: ['CERTIFICATE_ISSUED'],
};

/** Statuses a student may still edit in; anything else is locked (§7). */
export const EDITABLE_STATUSES: readonly ApplicationStatus[] = ['SUBMITTED', 'RETURNED_FOR_CORRECTION'];

export const TERMINAL_STATUSES: readonly ApplicationStatus[] = [
  'REJECTED_ELIGIBILITY',
  'NOT_RECOMMENDED',
  'REJECTED',
  'CERTIFICATE_ISSUED',
  'WITHDRAWN',
  'CANCELLED',
  'EXPIRED',
];

/**
 * Statuses that occupy a seat. The guideline limits are concurrent ("at any time
 * during the year"), so a trainee who has finished (COMPLETED, CERTIFICATE_ISSUED)
 * frees the seat. Offers not yet accepted are counted separately as reserved.
 */
export const SEAT_OCCUPYING_STATUSES: readonly ApplicationStatus[] = [
  'ACCEPTED',
  'DOCUMENT_VERIFIED',
  'SECURITY_PASS',
  'IN_TRAINING',
];

/** Concurrent places, guideline para 2: 50 UG and 25 PG at any time. */
export const SEAT_LIMITS = { UG: 50, PG: 25 } as const;

/**
 * Permitted duration in weeks, guideline para 2: UG project training 12-20 weeks
 * (maximum); PG project work 6-12 months (26-52 weeks).
 */
export const DURATION_WEEKS = {
  UG: { min: 12, max: 20, text: '12 to 20 weeks' },
  PG: { min: 26, max: 52, text: '6 to 12 months (26 to 52 weeks)' },
} as const;

/** Why a duration breaks the guidelines, or null when it is fine. */
export const durationProblem = (
  level: Level,
  weeks: number | null | undefined,
  startDate?: string | null,
  endDate?: string | null,
): string | null => {
  const band = DURATION_WEEKS[level];
  if (weeks === null || weeks === undefined || weeks < band.min || weeks > band.max) {
    return `${level === 'UG' ? 'Undergraduate' : 'Postgraduate'} training must last ${band.text}.`;
  }
  if (startDate && endDate && endDate <= startDate) return 'The end date must be after the start date.';
  return null;
};

export const canTransition = (from: ApplicationStatus, to: ApplicationStatus): boolean => {
  if (from === to) return false;
  // Any active application can be withdrawn by the student or cancelled by Admin & HR.
  if (to === 'WITHDRAWN' || to === 'CANCELLED') return !TERMINAL_STATUSES.includes(from) && from !== 'CERTIFICATE_ISSUED';
  return FORWARD[from]?.includes(to) ?? false;
};

export const isEditable = (status: ApplicationStatus): boolean => EDITABLE_STATUSES.includes(status);

export const isLocked = (status: ApplicationStatus): boolean =>
  !EDITABLE_STATUSES.includes(status) && status !== 'IN_PROGRESS' && status !== 'INVITED';
