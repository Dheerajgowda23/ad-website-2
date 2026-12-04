import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api.js';
import { useSession } from '../session.js';
import { EmptyRow, ErrorNote, Field, LoadingRow, PageHeader, currentMonth, useNotice } from '../ui.js';

interface Report {
  month: string;
  summary: { trainees: number; presentDays: number; totalDays: number; belowFullAttendance: number };
  entries: { applicationId: string; applicationNo: string | null; studentName: string | null; level: string; labCode: string; presentDays: number; totalDays: number; percent: number }[];
}

interface ImportResult {
  imported: number;
  failed: number;
  errors: { row: number; applicationNo: string; error: string }[];
}

export const AttendancePage = () => {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const notice = useNotice();
  const [month, setMonth] = useState(currentMonth());
  const [csv, setCsv] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const canRead = can('reporting:read');

  const report = useQuery<Report>({
    queryKey: ['attendanceReport', month],
    queryFn: () => api(`/api/staff/casework/attendance/report?month=${month}`),
    enabled: canRead && Boolean(month),
  });

  const importMut = useMutation({
    mutationFn: () => api<ImportResult>('/api/staff/casework/attendance/import', { method: 'POST', body: JSON.stringify({ csv }) }),
    onSuccess: (data) => {
      setResult(data);
      if (data.failed === 0) setCsv('');
      notice(data.failed ? 'error' : 'success', `${data.imported} row${data.imported === 1 ? '' : 's'} saved${data.failed ? `, ${data.failed} not saved` : ''}.`);
      queryClient.invalidateQueries({ queryKey: ['attendanceReport'] });
      queryClient.invalidateQueries({ queryKey: ['application'] });
    },
    onError: (error: Error) => notice('error', error.message),
  });

  return (
    <>
      <PageHeader
        title={canRead ? 'Attendance register' : 'Attendance upload'}
        description="Departments report attendance every month. The guidelines require 100% attendance for the completion certificate."
        actions={
          canRead && (
            <>
              <Field label="Month" htmlFor="att-month">
                <input id="att-month" type="month" className="field" value={month} onChange={(e) => setMonth(e.target.value)} />
              </Field>
              <a className="btn-secondary self-end" href={`/api/staff/casework/attendance/export.csv?month=${month}`}>
                Download as CSV
              </a>
            </>
          )
        }
      />

      {canRead && (
        <>
          <ErrorNote error={report.error} />
          {report.data && (
            <dl className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(
                [
                  ['Trainees reported', report.data.summary.trainees],
                  ['Days present', report.data.summary.presentDays],
                  ['Working days', report.data.summary.totalDays],
                  ['Below 100%', report.data.summary.belowFullAttendance],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="card px-4 py-3">
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className={`num mt-0.5 text-xl font-semibold ${label === 'Below 100%' && value > 0 ? 'text-amber-700' : ''}`}>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="card mb-6 overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Application</th>
                  <th>Trainee</th>
                  <th>Level</th>
                  <th className="text-right">Present</th>
                  <th className="text-right">Working days</th>
                  <th className="text-right">Attendance</th>
                </tr>
              </thead>
              <tbody>
                {report.isLoading && <LoadingRow colSpan={6} />}
                {report.data?.entries.length === 0 && <EmptyRow colSpan={6}>No attendance reported for this month yet.</EmptyRow>}
                {report.data?.entries.map((e) => (
                  <tr key={e.applicationId}>
                    <td className="mono">{e.applicationNo ?? '—'}</td>
                    <td>{e.studentName ?? '—'}</td>
                    <td>{e.level}</td>
                    <td className="num text-right">{e.presentDays}</td>
                    <td className="num text-right">{e.totalDays}</td>
                    <td className={`num text-right font-semibold ${e.percent < 100 ? 'text-amber-700' : 'text-emerald-700'}`}>{e.percent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {can('attendance:write') && (
        <section className="card card-pad max-w-3xl">
          <h2 className="section-title">Upload several trainees at once</h2>
          <p className="mt-1 text-sm text-muted">
            One line per trainee: application number, month, days present, working days. A heading line is ignored. To record one trainee, open their application instead.
          </p>
          <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); importMut.mutate(); }}>
            <Field label="Attendance lines" htmlFor="att-csv">
              <textarea
                id="att-csv"
                className="field mono"
                rows={6}
                value={csv}
                onChange={(e) => setCsv(e.target.value)}
                placeholder={`ADA/INT/R/2026/0015,${currentMonth()},22,22`}
              />
            </Field>
            <button type="submit" className="btn" disabled={!csv.trim() || importMut.isPending}>
              {importMut.isPending ? 'Saving…' : 'Save attendance'}
            </button>
          </form>
          {result && result.errors.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-semibold text-red-700">Lines not saved</p>
              <ul className="mt-1 space-y-1 text-sm">
                {result.errors.map((err) => (
                  <li key={err.row}>
                    Line {err.row}
                    {err.applicationNo && <span className="mono"> ({err.applicationNo})</span>}: {err.error}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </>
  );
};
