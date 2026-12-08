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

/* ---- Date field -------------------------------------------------------- */

/**
 * DD/MM/YYYY segmented input with a calendar popup.
 *
 * The native `<input type="date">` renders in the OS/browser locale: on
 * en-US Windows it is MM/DD/YYYY, so an Indian DOB like 18/04 cannot even be
 * typed. This field always speaks DD/MM/YYYY and keeps the value as
 * YYYY-MM-DD, so every API payload stays unchanged.
 */

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const pad2 = (n: number): string => String(n).padStart(2, '0');

interface DateParts {
  d: string;
  m: string;
  y: string;
}

const dateParts = (value: string): DateParts => {
  const [y = '', m = '', d = ''] = (value || '').split('-');
  return { d, m, y };
};

const partsToIso = (p: DateParts): string | null => {
  const d = Number(p.d);
  const m = Number(p.m);
  const y = Number(p.y);
  if (!p.d || !p.m || p.y.length !== 4 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${pad2(m)}-${pad2(d)}`;
};

export const DateField = ({
  id,
  value,
  onChange,
  min,
  max,
  disabled = false,
  invalid = false,
}: {
  id: string;
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  invalid?: boolean;
}) => {
  const [parts, setParts] = useState<DateParts>(() => dateParts(value));
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => {
    const t = new Date();
    return { y: t.getFullYear(), m: t.getMonth() + 1 };
  });
  const dayRef = useRef<HTMLInputElement>(null);
  const monthRef = useRef<HTMLInputElement>(null);
  const yearRef = useRef<HTMLInputElement>(null);

  // External changes (form reset, server value) re-seed the segments; typing a
  // complete date emits it and lands back here with the same parts.
  useEffect(() => {
    setParts(dateParts(value));
  }, [value]);

  const commit = (next: DateParts) => {
    setParts(next);
    const iso = partsToIso(next);
    if (iso && (!min || iso >= min) && (!max || iso <= max)) onChange(iso);
    else if (!next.d && !next.m && !next.y) onChange('');
  };

  const setPart = (key: keyof DateParts, raw: string, maxLen: number, next?: () => HTMLInputElement | null) => {
    const v = raw.replace(/\D/g, '').slice(0, maxLen);
    commit({ ...parts, [key]: v });
    if (v.length === maxLen && next) {
      const el = next();
      el?.focus();
      el?.select();
    }
  };

  const openCalendar = () => {
    const iso = partsToIso(parts) ?? (value && partsToIso(dateParts(value)));
    if (iso) {
      const p = dateParts(iso);
      setCursor({ y: Number(p.y), m: Number(p.m) });
    }
    setOpen((o) => !o);
  };

  const shiftMonth = (delta: number) =>
    setCursor(({ y, m }) => {
      const total = y * 12 + (m - 1) + delta;
      return { y: Math.floor(total / 12), m: (total % 12) + 1 };
    });

  const firstWeekday = new Date(Date.UTC(cursor.y, cursor.m - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(cursor.y, cursor.m, 0)).getUTCDate();
  const todayIso = (() => {
    const t = new Date();
    return `${t.getFullYear()}-${pad2(t.getMonth() + 1)}-${pad2(t.getDate())}`;
  })();

  const segClass = `field num px-1 text-center ${invalid ? 'field-error' : ''}`;

  return (
    <div className="relative">
      <div className="flex items-center gap-1">
        <input
          id={id}
          ref={dayRef}
          className={`${segClass} w-14`}
          inputMode="numeric"
          placeholder="DD"
          aria-label="Day"
          maxLength={2}
          value={parts.d}
          disabled={disabled}
          onChange={(e) => setPart('d', e.target.value, 2, () => monthRef.current)}
          onFocus={(e) => e.target.select()}
        />
        <span aria-hidden="true" className="text-muted">/</span>
        <input
          ref={monthRef}
          className={`${segClass} w-14`}
          inputMode="numeric"
          placeholder="MM"
          aria-label="Month"
          maxLength={2}
          value={parts.m}
          disabled={disabled}
          onChange={(e) => setPart('m', e.target.value, 2, () => yearRef.current)}
          onFocus={(e) => e.target.select()}
        />
        <span aria-hidden="true" className="text-muted">/</span>
        <input
          ref={yearRef}
          className={`${segClass} w-20`}
          inputMode="numeric"
          placeholder="YYYY"
          aria-label="Year"
          maxLength={4}
          value={parts.y}
          disabled={disabled}
          onChange={(e) => setPart('y', e.target.value, 4)}
          onFocus={(e) => e.target.select()}
        />
        <button
          type="button"
          aria-label="Open calendar"
          aria-expanded={open}
          className="btn-ghost btn-sm shrink-0"
          disabled={disabled}
          onClick={openCalendar}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="3" y="4" width="18" height="17" rx="2" />
            <path d="M8 2v4M16 2v4M3 9h18" />
          </svg>
        </button>
      </div>

      {open && !disabled && (
        <>
          <button
            type="button"
            aria-hidden="true"
            tabIndex={-1}
            className="fixed inset-0 z-40 cursor-default bg-transparent"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 top-full z-50 mt-1 w-72 rounded-lg border border-rule bg-white p-3 shadow-xl">
            <div className="mb-2 flex items-center justify-between">
              <button type="button" className="btn-ghost btn-sm" aria-label="Previous month" onClick={() => shiftMonth(-1)}>‹</button>
              <span className="text-sm font-semibold text-ink">{MONTH_NAMES[cursor.m - 1]} {cursor.y}</span>
              <button type="button" className="btn-ghost btn-sm" aria-label="Next month" onClick={() => shiftMonth(1)}>›</button>
            </div>
            <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold text-muted" aria-hidden="true">
              {WEEKDAYS.map((w) => <span key={w}>{w}</span>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: firstWeekday }, (_, i) => <span key={`b${i}`} />)}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const day = i + 1;
                const iso = `${cursor.y}-${pad2(cursor.m)}-${pad2(day)}`;
                const blocked = Boolean((min && iso < min) || (max && iso > max));
                return (
                  <button
                    key={iso}
                    type="button"
                    disabled={blocked}
                    aria-label={iso}
                    aria-current={iso === todayIso ? 'date' : undefined}
                    className={`num h-8 rounded text-sm ${iso === value ? 'bg-ada font-semibold text-white' : 'text-ink hover:bg-ada-tint'} ${iso === todayIso && iso !== value ? 'ring-1 ring-ada' : ''} disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent`}
                    onClick={() => {
                      commit({ d: pad2(day), m: pad2(cursor.m), y: String(cursor.y) });
                      setOpen(false);
                      dayRef.current?.focus();
                    }}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-center text-[11px] text-muted">DD / MM / YYYY</p>
          </div>
        </>
      )}
    </div>
  );
};

/** Month + year picker (YYYY-MM). Replaces the locale-dependent month input. */
export const MonthField = ({
  id,
  value,
  onChange,
  disabled = false,
}: {
  id: string;
  value: string;
  onChange: (month: string) => void;
  disabled?: boolean;
}) => {
  const [y = '', m = ''] = (value || '').split('-');
  const emit = (nextY: string, nextM: string) => {
    if (nextY.length === 4 && nextM) onChange(`${nextY}-${pad2(Number(nextM))}`);
  };
  return (
    <div className="flex gap-2">
      <select
        id={id}
        className="field"
        aria-label="Month"
        value={m}
        disabled={disabled}
        onChange={(e) => emit(y, e.target.value)}
      >
        <option value="">Month</option>
        {MONTH_NAMES.map((name, i) => (
          <option key={name} value={pad2(i + 1)}>{name}</option>
        ))}
      </select>
      <input
        className="field num w-24 shrink-0"
        inputMode="numeric"
        placeholder="YYYY"
        aria-label="Year"
        maxLength={4}
        value={y}
        disabled={disabled}
        onChange={(e) => emit(e.target.value.replace(/\D/g, '').slice(0, 4), m)}
      />
    </div>
  );
};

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
