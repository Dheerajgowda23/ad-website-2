import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ROUTE_STAGES,
  STATUS_LABELS,
  STATUS_TONE,
  routeStageIndex,
  type ApplicationStatus,
} from '@ada/shared';

/* ---- Formatting ------------------------------------------------------ */

const DATE = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const DATE_TIME = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** 04 Dec 2026. Accepts ISO strings or YYYY-MM-DD (read as a calendar day, not shifted by time zone). */
export const formatDate = (value: string | Date | null | undefined): string => {
  if (!value) return '—';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return DATE.format(new Date(y!, m! - 1, d!));
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : DATE.format(date);
};

export const formatDateTime = (value: string | Date | null | undefined): string => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : DATE_TIME.format(date);
};

/** Today as YYYY-MM-DD in local time (for date inputs). */
export const todayIso = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const addDaysIso = (days: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const currentMonth = (): string => todayIso().slice(0, 7);

/** Turns an UPPER_SNAKE code into readable words for codes with no label map. */
export const humanize = (code: string | null | undefined): string =>
  code ? code.charAt(0) + code.slice(1).toLowerCase().replace(/_/g, ' ') : '—';

/* ---- Status ---------------------------------------------------------- */

export const StatusBadge = ({ status }: { status: string }) => {
  const known = status in STATUS_LABELS;
  const tone = known ? STATUS_TONE[status as ApplicationStatus] : 'neutral';
  return (
    <span className={`badge badge-${tone}`}>
      {known ? STATUS_LABELS[status as ApplicationStatus] : humanize(status)}
    </span>
  );
};

export const Badge = ({ tone, children }: { tone: 'neutral' | 'action' | 'waiting' | 'success' | 'stopped'; children: ReactNode }) => (
  <span className={`badge badge-${tone}`}>{children}</span>
);

/**
 * Where the application is on ADA's route. Passed stages are solid, the
 * current one is ringed, a stage where the case stopped is marked red.
 */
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
              <span
                aria-hidden="true"
                className={`absolute top-[9px] right-1/2 h-0.5 w-full ${current >= index ? 'bg-ada' : 'bg-rule'}`}
              />
            )}
            <span
              aria-hidden="true"
              className={`relative z-10 flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                failed
                  ? 'border-red-600 bg-red-600'
                  : done
                    ? 'border-ada bg-ada'
                    : here
                      ? 'border-ada bg-white ring-4 ring-ada/15'
                      : 'border-rule bg-white'
              }`}
            >
              {done && !failed && (
                <svg viewBox="0 0 12 12" className="h-3 w-3 text-white" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M2.5 6.5l2.5 2.5 4.5-5" />
                </svg>
              )}
            </span>
            <span
              className={`mt-1.5 px-1 text-xs leading-tight ${
                failed ? 'font-semibold text-red-700' : here ? 'font-semibold text-ink' : done ? 'text-ink-soft' : 'text-muted'
              }`}
            >
              {stage.label}
              {here && <span className="sr-only"> (current)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
};

/* ---- Page structure -------------------------------------------------- */

export const PageHeader = ({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
    <div className="max-w-3xl">
      <h1 className="text-xl font-semibold text-ink">{title}</h1>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const EmptyRow = ({ colSpan, children }: { colSpan: number; children: ReactNode }) => (
  <tr>
    <td colSpan={colSpan} className="!py-10 text-center text-sm text-muted">
      {children}
    </td>
  </tr>
);

export const LoadingRow = ({ colSpan }: { colSpan: number }) => (
  <EmptyRow colSpan={colSpan}>Loading…</EmptyRow>
);

export const ErrorNote = ({ error }: { error: unknown }) =>
  error ? (
    <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
      {error instanceof Error ? error.message : String(error)}
    </p>
  ) : null;

export const Field = ({
  label,
  htmlFor,
  hint,
  children,
  className = '',
}: {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) => (
  <div className={className}>
    <label className="label" htmlFor={htmlFor}>
      {label}
    </label>
    {children}
    {hint && <p className="hint">{hint}</p>}
  </div>
);

/** Label/value pairs for record views. */
export const Facts = ({ items }: { items: [string, ReactNode][] }) => (
  <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
    {items.map(([term, value]) => (
      <div key={term}>
        <dt className="text-xs text-muted">{term}</dt>
        <dd className="mt-0.5 text-sm break-words text-ink">{value === null || value === undefined || value === '' ? '—' : value}</dd>
      </div>
    ))}
  </dl>
);

/* ---- Dialog ---------------------------------------------------------- */

/**
 * Native <dialog>: focus moves in and is trapped, Esc closes, focus returns to
 * the opener. Rendered only while open.
 */
export const Dialog = ({
  title,
  onClose,
  children,
  footer,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) => {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className={`m-auto w-[calc(100%-2rem)] ${wide ? 'max-w-2xl' : 'max-w-lg'} rounded-lg border border-rule bg-white p-0 text-ink shadow-xl backdrop:bg-ink/40`}
      aria-labelledby="dialog-title"
    >
      <div className="flex items-start justify-between gap-4 border-b border-rule px-5 py-4">
        <h2 id="dialog-title" className="text-base font-semibold">
          {title}
        </h2>
        <button type="button" onClick={onClose} className="btn-ghost btn-sm text-muted" aria-label="Close">
          ✕
        </button>
      </div>
      <div className="max-h-[70vh] space-y-4 overflow-y-auto px-5 py-4">{children}</div>
      {footer && <div className="flex justify-end gap-2 border-t border-rule bg-slate-50 px-5 py-3">{footer}</div>}
    </dialog>
  );
};

/* ---- Notices (replace window.alert) --------------------------------- */

type Notice = { id: number; tone: 'success' | 'error'; text: string };
const NoticeContext = createContext<(tone: Notice['tone'], text: string) => void>(() => undefined);

export const NoticeProvider = ({ children }: { children: ReactNode }) => {
  const [notices, setNotices] = useState<Notice[]>([]);
  const push = useCallback((tone: Notice['tone'], text: string) => {
    const id = Date.now() + Math.random();
    setNotices((list) => [...list, { id, tone, text }]);
    setTimeout(() => setNotices((list) => list.filter((n) => n.id !== id)), tone === 'error' ? 8000 : 4500);
  }, []);
  return (
    <NoticeContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[min(28rem,calc(100%-2rem))] flex-col gap-2" aria-live="polite">
        {notices.map((n) => (
          <div
            key={n.id}
            role={n.tone === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto rounded-md border px-4 py-3 text-sm shadow-lg ${
              n.tone === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-white text-ink'
            }`}
          >
            {n.tone === 'success' && <span className="mr-2 font-bold text-emerald-700">✓</span>}
            {n.text}
          </div>
        ))}
      </div>
    </NoticeContext.Provider>
  );
};

export const useNotice = () => useContext(NoticeContext);
