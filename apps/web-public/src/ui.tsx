import { useEffect, useRef, type ReactNode } from 'react';
import {
  ROUTE_STAGES,
  STATUS_LABELS,
  STATUS_TONE,
  routeStageIndex,
  type ApplicationStatus,
} from '@ada/shared';
import { Navbar } from './Navbar.js';

/* Student-facing building blocks; same look as the staff portal. */

export const PublicShell = ({ children, width = 'max-w-5xl' }: { children: ReactNode; width?: string }) => (
  <div className="flex min-h-screen flex-col blueprint-bg text-ink">
    <Navbar />
    <main className={`mx-auto w-full ${width} flex-1 px-5 py-10 sm:px-6`}>{children}</main>
    <footer className="border-t border-rule bg-white py-6 text-center text-xs text-muted">
      Aeronautical Development Agency · P.B. No. 1718, Vimanapura Post, Bengaluru 560017
    </footer>
  </div>
);

const DATE = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

export const formatDate = (value: string | Date | null | undefined): string => {
  if (!value) return '—';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return DATE.format(new Date(y!, m! - 1, d!));
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : DATE.format(date);
};

export const StatusBadge = ({ status }: { status: string }) => {
  const known = status in STATUS_LABELS;
  return (
    <span className={`badge badge-${known ? STATUS_TONE[status as ApplicationStatus] : 'neutral'}`}>
      {known ? STATUS_LABELS[status as ApplicationStatus] : status}
    </span>
  );
};

export const RouteBar = ({ status }: { status: ApplicationStatus }) => {
  const current = routeStageIndex(status);
  const stopped = STATUS_TONE[status] === 'stopped';
  return (
    <ol className="flex w-full items-start" aria-label={`Progress: ${STATUS_LABELS[status]}`}>
      {ROUTE_STAGES.map((stage, index) => {
        const done = current > index || status === 'CERTIFICATE_ISSUED';
        const here = current === index;
        const failed = here && stopped;
        return (
          <li key={stage.key} className="relative flex flex-1 flex-col items-center text-center">
            {index > 0 && (
              <span aria-hidden="true" className={`absolute top-[9px] right-1/2 h-0.5 w-full ${current >= index ? 'bg-ada' : 'bg-rule'}`} />
            )}
            <span
              aria-hidden="true"
              className={`relative z-10 flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                failed ? 'border-red-600 bg-red-600' : done ? 'border-ada bg-ada' : here ? 'border-ada bg-white ring-4 ring-ada/15' : 'border-rule bg-white'
              }`}
            >
              {done && !failed && (
                <svg viewBox="0 0 12 12" className="h-3 w-3 text-white" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M2.5 6.5l2.5 2.5 4.5-5" />
                </svg>
              )}
            </span>
            <span className={`mt-1.5 hidden px-1 text-xs leading-tight sm:block ${failed ? 'font-semibold text-red-700' : here ? 'font-semibold text-ink' : done ? 'text-ink-soft' : 'text-muted'}`}>
              {stage.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
};

export const Field = ({ label, htmlFor, hint, error, children, className = '' }: { label: ReactNode; htmlFor: string; hint?: ReactNode; error?: string | null; children: ReactNode; className?: string }) => (
  <div className={className}>
    <label className="label" htmlFor={htmlFor}>
      {label}
    </label>
    {children}
    {error ? <p className="mt-1 text-xs text-red-700">{error}</p> : hint ? <p className="hint">{hint}</p> : null}
  </div>
);

export const Facts = ({ items }: { items: [string, ReactNode][] }) => (
  <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
    {items.map(([term, value]) => (
      <div key={term}>
        <dt className="text-xs text-muted">{term}</dt>
        <dd className="mt-0.5 text-sm break-words">{value === null || value === undefined || value === '' ? '—' : value}</dd>
      </div>
    ))}
  </dl>
);

export const ErrorNote = ({ children }: { children: ReactNode }) =>
  children ? (
    <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      {children}
    </p>
  ) : null;

export const Dialog = ({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) => {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      aria-labelledby="dialog-title"
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-lg border border-rule bg-white p-0 text-ink shadow-xl backdrop:bg-ink/40"
    >
      <div className="border-b border-rule px-5 py-4">
        <h2 id="dialog-title" className="text-base font-semibold">
          {title}
        </h2>
      </div>
      <div className="space-y-3 px-5 py-4 text-sm">{children}</div>
      {footer && <div className="flex justify-end gap-2 border-t border-rule bg-slate-50 px-5 py-3">{footer}</div>}
    </dialog>
  );
};
