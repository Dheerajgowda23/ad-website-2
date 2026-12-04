import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import type { Level } from '@ada/shared';
import { api } from '../api.js';
import { Badge, Dialog, EmptyRow, ErrorNote, Field, LoadingRow, PageHeader, StatusBadge, formatDate, todayIso, useNotice } from '../ui.js';
import { CODE_STATE } from './ReferralsPage.js';

/**
 * Admin & HR receipt register (Annexure IV, item 1): college recommendation
 * letters received by post for students with no ADA employee referrer.
 */

interface ReceiptRow {
  id: string;
  receiptNo: string;
  receivedOn: string;
  collegeName: string;
  letterRefNo: string;
  letterDate: string | null;
  studentName: string;
  studentEmail: string;
  level: Level;
  remarks: string | null;
  codeId: string;
  codeState: string;
  expiresAt: string;
  application: { id: string; applicationNo: string | null; status: string } | null;
}

const emptyForm = () => ({
  receivedOn: todayIso(),
  collegeName: '',
  letterRefNo: '',
  letterDate: '',
  studentName: '',
  studentEmail: '',
  level: 'UG' as Level,
  remarks: '',
});

export const ReceiptRegisterPage = () => {
  const queryClient = useQueryClient();
  const notice = useNotice();
  const [form, setForm] = useState(emptyForm);
  const [open, setOpen] = useState(false);
  const [issued, setIssued] = useState<{ code: string; receiptNo: string; expiresAt: string } | null>(null);
  const [revoking, setRevoking] = useState<ReceiptRow | null>(null);

  const receipts = useQuery<{ receipts: ReceiptRow[] }>({ queryKey: ['receipts'], queryFn: () => api('/api/staff/referrals/receipts') });

  const create = useMutation({
    mutationFn: () =>
      api<{ code: string; receiptNo: string; expiresAt: string }>('/api/staff/referrals/receipts', {
        method: 'POST',
        body: JSON.stringify({ ...form, letterDate: form.letterDate || null, remarks: form.remarks.trim() || null }),
      }),
    onSuccess: (data) => {
      setIssued(data);
      setForm(emptyForm());
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
    },
    onError: (error: Error) => notice('error', error.message),
  });

  const revoke = useMutation({
    mutationFn: (codeId: string) =>
      api(`/api/staff/referrals/receipts/${codeId}/revoke`, { method: 'POST', body: JSON.stringify({ reason: 'Revoked from receipt register' }) }),
    onSuccess: () => {
      notice('success', 'Code revoked. The student can no longer apply with it.');
      setRevoking(null);
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
    },
    onError: (error: Error) => notice('error', error.message),
  });

  const set = (key: keyof ReturnType<typeof emptyForm>) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const close = () => {
    setOpen(false);
    setIssued(null);
  };

  return (
    <>
      <PageHeader
        title="Receipt register"
        description="Record each college recommendation letter received by post for a student with no ADA employee referrer. The student is emailed a single-use code (valid 45 days) to complete the online form; their application number starts ADA/INT/P/."
        actions={
          <button type="button" className="btn" onClick={() => setOpen(true)}>
            Record a received letter
          </button>
        }
      />
      <ErrorNote error={receipts.error} />
      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Receipt</th>
              <th>College and letter</th>
              <th>Student</th>
              <th>Code</th>
              <th>Application</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {receipts.isLoading && <LoadingRow colSpan={6} />}
            {receipts.data?.receipts.length === 0 && <EmptyRow colSpan={6}>No letters recorded yet.</EmptyRow>}
            {receipts.data?.receipts.map((r) => (
              <tr key={r.id}>
                <td>
                  <span className="mono font-semibold">{r.receiptNo}</span>
                  <span className="block text-xs text-muted">Received {formatDate(r.receivedOn.slice(0, 10))}</span>
                </td>
                <td>
                  {r.collegeName}
                  <span className="block text-xs text-muted">
                    Ref. {r.letterRefNo}
                    {r.letterDate && `, dated ${formatDate(r.letterDate.slice(0, 10))}`}
                  </span>
                </td>
                <td>
                  {r.studentName} <span className="text-xs text-muted">({r.level})</span>
                  <span className="block text-xs text-muted">{r.studentEmail}</span>
                </td>
                <td>
                  <Badge tone={CODE_STATE[r.codeState]?.tone ?? 'neutral'}>{CODE_STATE[r.codeState]?.label ?? r.codeState}</Badge>
                  {(r.codeState === 'ACTIVE' || r.codeState === 'BOUND') && (
                    <span className="block text-xs text-muted">until {formatDate(r.expiresAt)}</span>
                  )}
                </td>
                <td>
                  {r.application ? (
                    <Link to={`/applications/${r.application.id}`} className="hover:underline">
                      <StatusBadge status={r.application.status} />
                      <span className="mono block text-xs text-muted">{r.application.applicationNo ?? 'Form not submitted'}</span>
                    </Link>
                  ) : (
                    <span className="text-muted">Not started</span>
                  )}
                </td>
                <td className="text-right">
                  {(r.codeState === 'ACTIVE' || r.codeState === 'BOUND') && (
                    <button type="button" className="btn-danger btn-sm" onClick={() => setRevoking(r)}>
                      Revoke code
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {open && (
        <Dialog
          title={issued ? `Recorded as ${issued.receiptNo}` : 'Record a received letter'}
          onClose={close}
          wide
          footer={
            issued ? (
              <button type="button" className="btn" onClick={close}>
                Done
              </button>
            ) : (
              <>
                <button type="button" className="btn-secondary" onClick={close}>
                  Cancel
                </button>
                <button type="submit" form="receipt-form" className="btn" disabled={create.isPending}>
                  {create.isPending ? 'Recording…' : 'Record and issue code'}
                </button>
              </>
            )
          }
        >
          {issued ? (
            <div className="space-y-3 text-sm">
              <p>The code has been queued to the student's email. Keep a note of it on the letter's file; it is shown only now.</p>
              <p className="mono rounded-md border border-ada/30 bg-ada-tint px-4 py-3 text-center text-xl font-semibold tracking-wider select-all">{issued.code}</p>
              <p className="text-muted">Valid until {formatDate(issued.expiresAt)}.</p>
            </div>
          ) : (
            <form id="receipt-form" className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
              <Field label="Received on" htmlFor="rr-received">
                <input id="rr-received" type="date" className="field" required max={todayIso()} value={form.receivedOn} onChange={set('receivedOn')} />
              </Field>
              <Field label="Level" htmlFor="rr-level">
                <select id="rr-level" className="field" value={form.level} onChange={set('level')}>
                  <option value="UG">Undergraduate (B.E./B.Tech)</option>
                  <option value="PG">Postgraduate (M.E./M.Tech)</option>
                </select>
              </Field>
              <Field label="College or institution" htmlFor="rr-college" className="sm:col-span-2">
                <input id="rr-college" className="field" required minLength={2} maxLength={200} value={form.collegeName} onChange={set('collegeName')} />
              </Field>
              <Field label="Letter reference number" htmlFor="rr-ref">
                <input id="rr-ref" className="field" required maxLength={100} value={form.letterRefNo} onChange={set('letterRefNo')} />
              </Field>
              <Field label="Letter date" htmlFor="rr-ldate">
                <input id="rr-ldate" type="date" className="field" max={todayIso()} value={form.letterDate} onChange={set('letterDate')} />
              </Field>
              <Field label="Student's full name" htmlFor="rr-name">
                <input id="rr-name" className="field" required minLength={2} maxLength={100} value={form.studentName} onChange={set('studentName')} />
              </Field>
              <Field label="Student's email" htmlFor="rr-email" hint="The code is sent here.">
                <input id="rr-email" type="email" className="field" required value={form.studentEmail} onChange={set('studentEmail')} />
              </Field>
              <Field label="Remarks" htmlFor="rr-remarks" className="sm:col-span-2">
                <textarea id="rr-remarks" className="field" rows={2} maxLength={500} value={form.remarks} onChange={set('remarks')} />
              </Field>
            </form>
          )}
        </Dialog>
      )}

      {revoking && (
        <Dialog
          title="Revoke code"
          onClose={() => setRevoking(null)}
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setRevoking(null)}>
                Keep code
              </button>
              <button type="button" className="btn-danger" disabled={revoke.isPending} onClick={() => revoke.mutate(revoking.codeId)}>
                Revoke code
              </button>
            </>
          }
        >
          <p className="text-sm">
            {revoking.studentName} will no longer be able to apply with the code issued for receipt <span className="mono">{revoking.receiptNo}</span>. This cannot be undone.
          </p>
        </Dialog>
      )}
    </>
  );
};
