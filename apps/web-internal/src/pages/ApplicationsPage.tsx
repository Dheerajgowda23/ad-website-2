import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { APPLICATION_STATUSES, STATUS_LABELS, type ApplicationStatus, type Level } from '@ada/shared';
import { api } from '../api.js';
import { useSession } from '../session.js';
import { Dialog, EmptyRow, ErrorNote, Field, LoadingRow, PageHeader, StatusBadge, formatDate, useNotice } from '../ui.js';

export interface ApplicationListItem {
  id: string;
  applicationNo: string | null;
  status: ApplicationStatus;
  level: Level;
  studentName: string | null;
  studentEmail: string;
  labCode: string;
  sponsorName: string | null;
  directorateName: string | null;
  topic: string | null;
  cgpa: number | null;
  durationWeeks: number | null;
  collegeLetterVerified: boolean;
  submittedAt: string | null;
  averageScore: number | null;
}

export const useApplications = (filters: { status?: string; q?: string } = {}) =>
  useQuery<{ applications: ApplicationListItem[] }>({
    queryKey: ['applications', filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters.status) params.set('status', filters.status);
      if (filters.q) params.set('q', filters.q);
      return api(`/api/staff/casework/applications?${params}`);
    },
  });

type Column = { header: string; cell: (app: ApplicationListItem) => ReactNode; className?: string };

export const COLUMNS = {
  number: { header: 'Application', cell: (a) => <span className="mono font-semibold">{a.applicationNo ?? 'Not submitted'}</span> },
  candidate: {
    header: 'Candidate',
    cell: (a) => (
      <>
        <span className="font-medium">{a.studentName ?? '—'}</span>
        <span className="block text-xs text-muted">{a.studentEmail}</span>
      </>
    ),
  },
  level: { header: 'Level', cell: (a) => a.level },
  topic: { header: 'Topic', cell: (a) => <span className="line-clamp-2 max-w-xs">{a.topic ?? '—'}</span> },
  cgpa: { header: 'CGPA', cell: (a) => <span className="num">{a.cgpa ?? '—'}</span>, className: 'text-right' },
  letter: {
    header: 'College letter',
    cell: (a) => (a.collegeLetterVerified ? <span className="text-emerald-700">Verified</span> : <span className="text-amber-700">Not verified</span>),
  },
  score: {
    header: 'Committee score',
    cell: (a) => <span className="num">{a.averageScore === null ? '—' : `${Math.round(a.averageScore)} / 100`}</span>,
  },
  directorate: { header: 'Directorate', cell: (a) => a.directorateName ?? '—' },
  submitted: { header: 'Submitted', cell: (a) => <span className="num whitespace-nowrap">{formatDate(a.submittedAt)}</span> },
  status: { header: 'Status', cell: (a) => <StatusBadge status={a.status} /> },
} satisfies Record<string, Column>;

/** Rows open the record. Optional checkbox column for bulk actions. */
export const ApplicationTable = ({
  rows,
  columns,
  loading,
  empty,
  selected,
  onSelect,
}: {
  rows: ApplicationListItem[];
  columns: Column[];
  loading: boolean;
  empty: string;
  selected?: string[];
  onSelect?: (ids: string[]) => void;
}) => {
  const navigate = useNavigate();
  const span = columns.length + (onSelect ? 1 : 0);
  return (
    <div className="card overflow-x-auto">
      <table className="table">
        <thead>
          <tr>
            {onSelect && (
              <th className="w-10">
                <input
                  type="checkbox"
                  aria-label="Select all"
                  checked={rows.length > 0 && selected?.length === rows.length}
                  onChange={(e) => onSelect(e.target.checked ? rows.map((r) => r.id) : [])}
                />
              </th>
            )}
            {columns.map((c) => (
              <th key={c.header} className={c.className}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && <LoadingRow colSpan={span} />}
          {!loading && rows.length === 0 && <EmptyRow colSpan={span}>{empty}</EmptyRow>}
          {rows.map((app) => (
            <tr
              key={app.id}
              className="row-link"
              onClick={() => navigate(`/applications/${app.id}`)}
              onKeyDown={(e) => e.key === 'Enter' && navigate(`/applications/${app.id}`)}
              tabIndex={0}
              aria-label={`Open ${app.applicationNo ?? app.studentEmail}`}
            >
              {onSelect && (
                <td onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    aria-label={`Select ${app.applicationNo ?? app.studentEmail}`}
                    checked={selected?.includes(app.id) ?? false}
                    onChange={(e) =>
                      onSelect(e.target.checked ? [...(selected ?? []), app.id] : (selected ?? []).filter((id) => id !== app.id))
                    }
                  />
                </td>
              )}
              {columns.map((c) => (
                <td key={c.header} className={c.className}>
                  {c.cell(app)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

type BulkAction = 'RETURN' | 'REJECT' | 'REMIND';
const BULK_COPY: Record<BulkAction, { title: string; label: string; button: string; danger?: boolean }> = {
  RETURN: { title: 'Return for correction', label: 'What the student must correct (they see this)', button: 'Return applications' },
  REJECT: { title: 'Reject as not eligible', label: 'Reason (recorded in the audit trail and shown to the student)', button: 'Reject applications', danger: true },
  REMIND: { title: 'Remind sponsors', label: 'Message to the referring employees', button: 'Send reminders' },
};

export const ApplicationsPage = () => {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const notice = useNotice();
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [bulk, setBulk] = useState<BulkAction | null>(null);
  const [reason, setReason] = useState('');

  const list = useApplications({ status, q: query });
  const rows = list.data?.applications ?? [];
  const isHr = can('screening:write');
  const seesAll = can('screening:read');

  const bulkMut = useMutation({
    mutationFn: (input: { action: BulkAction; ids: string[]; reason: string }) =>
      api<{ succeeded: number; failed: number }>('/api/staff/casework/applications/bulk', { method: 'POST', body: JSON.stringify(input) }),
    onSuccess: (result) => {
      notice(result.failed ? 'error' : 'success', `${result.succeeded} updated${result.failed ? `, ${result.failed} could not be changed at their current stage` : ''}.`);
      setBulk(null);
      setReason('');
      setSelected([]);
      queryClient.invalidateQueries({ queryKey: ['applications'] });
    },
    onError: (error: Error) => notice('error', error.message),
  });

  const exportParams = new URLSearchParams();
  if (status) exportParams.set('status', status);
  if (query) exportParams.set('q', query);

  return (
    <>
      <PageHeader
        title={seesAll ? 'All applications' : 'My applications'}
        description={
          seesAll
            ? 'Every application in the current intake. Open a row to see the full record and take the next step.'
            : 'Applications you are involved in. Open a row to see the record.'
        }
        actions={
          can('export:run') && (
            <a className="btn-secondary" href={`/api/staff/casework/export/csv?${exportParams}`} download="ada-applications.csv">
              Download as CSV
            </a>
          )
        }
      />

      <form
        className="mb-4 flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(search.trim());
        }}
      >
        <Field label="Status" htmlFor="filter-status" className="w-56">
          <select id="filter-status" className="field" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Search" htmlFor="filter-q" className="min-w-64 flex-1">
          <input
            id="filter-q"
            className="field"
            placeholder="Name, email, application number or topic"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </Field>
        <button type="submit" className="btn-secondary">
          Search
        </button>
        {(query || status) && (
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setSearch('');
              setQuery('');
              setStatus('');
            }}
          >
            Clear filters
          </button>
        )}
      </form>

      {isHr && selected.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-md border border-ada/30 bg-ada-tint px-4 py-2.5 text-sm">
          <span className="font-semibold">{selected.length} selected</span>
          <button type="button" className="btn-secondary btn-sm" onClick={() => setBulk('RETURN')}>
            Return for correction
          </button>
          <button type="button" className="btn-danger btn-sm" onClick={() => setBulk('REJECT')}>
            Reject as not eligible
          </button>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => {
              setReason('Please confirm this candidate and follow up on the application.');
              setBulk('REMIND');
            }}
          >
            Remind sponsors
          </button>
          <button type="button" className="btn-ghost btn-sm ml-auto" onClick={() => setSelected([])}>
            Clear selection
          </button>
        </div>
      )}

      <ErrorNote error={list.error} />
      <ApplicationTable
        rows={rows}
        loading={list.isLoading}
        empty={query || status ? 'No applications match these filters.' : 'No applications yet.'}
        columns={[COLUMNS.number, COLUMNS.candidate, COLUMNS.level, COLUMNS.topic, COLUMNS.letter, COLUMNS.submitted, COLUMNS.status]}
        selected={isHr ? selected : undefined}
        onSelect={isHr ? setSelected : undefined}
      />
      {rows.length > 0 && <p className="mt-2 text-xs text-muted">{rows.length} shown</p>}

      {bulk && (
        <Dialog
          title={`${BULK_COPY[bulk].title}: ${selected.length} application${selected.length === 1 ? '' : 's'}`}
          onClose={() => setBulk(null)}
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setBulk(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={BULK_COPY[bulk].danger ? 'btn-danger' : 'btn'}
                disabled={reason.trim().length < 5 || bulkMut.isPending}
                onClick={() => bulkMut.mutate({ action: bulk, ids: selected, reason: reason.trim() })}
              >
                {bulkMut.isPending ? 'Working…' : BULK_COPY[bulk].button}
              </button>
            </>
          }
        >
          <Field label={BULK_COPY[bulk].label} htmlFor="bulk-reason" hint="At least 5 characters.">
            <textarea id="bulk-reason" className="field" rows={4} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <p className="text-sm text-muted">Applications that are not at a stage where this applies are skipped and counted separately.</p>
        </Dialog>
      )}
    </>
  );
};

/** A work queue: one role's waiting cases, newest first. */
export const QueuePage = ({
  title,
  description,
  statuses,
  columns,
  empty,
}: {
  title: string;
  description: string;
  statuses: ApplicationStatus[];
  columns: Column[];
  empty: string;
}) => {
  const list = useApplications();
  const rows = (list.data?.applications ?? []).filter((a) => statuses.includes(a.status));
  return (
    <>
      <PageHeader title={title} description={description} />
      <ErrorNote error={list.error} />
      <ApplicationTable rows={rows} columns={columns} loading={list.isLoading} empty={empty} />
    </>
  );
};
