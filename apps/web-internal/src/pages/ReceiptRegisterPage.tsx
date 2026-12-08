import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import type { Level } from '@ada/shared';
import { api } from '../api.js';
import { Badge, DateField, Dialog, EmptyRow, ErrorNote, Field, LoadingRow, PageHeader, StatusBadge, formatDate, todayIso, useNotice } from '../ui.js';
import { CODE_STATE } from './ReferralsPage.js';

/**
 * Admin & HR receipt register (Annexure IV, item 1): college recommendation
 * letters received by post, and employee nominations for staff of other DRDO
 * labs who have no portal login (they ask HR to issue the code).
 */

interface ReceiptRow {
  id: string;
  receiptNo: string;
  kind: 'POSTAL_LETTER' | 'NOMINATION';
  receivedOn: string;
  collegeName: string | null;
  letterRefNo: string | null;
  letterDate: string | null;
  studentName: string;
  studentEmail: string;
  level: Level;
  remarks: string | null;
  sponsor: { id: string; fullName: string; officialEmail: string; employeeRef: string | null; lab: { code: string; name: string } } | null;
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

const emptyNomination = () => ({
  receivedOn: todayIso(),
  employeeName: '',
  employeeEmail: '',
  employeeRef: '',
  labId: '',
  studentName: '',
  studentEmail: '',
  level: 'UG' as Level,
  remarks: '',
  waiveQuota: false,
  waiverReason: '',
});

export const ReceiptRegisterPage = () => {
  const queryClient = useQueryClient();
  const notice = useNotice();
  const [mode, setMode] = useState<'POSTAL_LETTER' | 'NOMINATION'>('POSTAL_LETTER');
  const [form, setForm] = useState(emptyForm);
  const [nomination, setNomination] = useState(emptyNomination);
  const [open, setOpen] = useState(false);
  const [issued, setIssued] = useState<{ code: string; receiptNo: string; expiresAt: string } | null>(null);
  const [revoking, setRevoking] = useState<ReceiptRow | null>(null);

  const receipts = useQuery<{ receipts: ReceiptRow[] }>({ queryKey: ['receipts'], queryFn: () => api('/api/staff/referrals/receipts') });
  const labs = useQuery<{ labs: { id: string; code: string; name: string; type: string }[] }>({
    queryKey: ['labs'],
    queryFn: () => api('/api/staff/casework/meta/labs'),
  });

  const onIssued = (data: { code: string; receiptNo: string; expiresAt: string }) => {
    setIssued(data);
    setForm(emptyForm());
    setNomination(emptyNomination());
    queryClient.invalidateQueries({ queryKey: ['receipts'] });
  };

  const create = useMutation({
    mutationFn: () =>
      api<{ code: string; receiptNo: string; expiresAt: string }>('/api/staff/referrals/receipts', {
        method: 'POST',
        body: JSON.stringify({ ...form, letterDate: form.letterDate || null, remarks: form.remarks.trim() || null }),
      }),
    onSuccess: onIssued,
    onError: (error: Error) => notice('error', error.message),
  });

  const nominate = useMutation({
    mutationFn: () =>
      api<{ code: string; receiptNo: string; expiresAt: string }>('/api/staff/referrals/nominations', {
        method: 'POST',
        body: JSON.stringify({
          ...nomination,
          employeeRef: nomination.employeeRef.trim() || null,
          remarks: nomination.remarks.trim() || null,
          waiverReason: nomination.waiveQuota ? nomination.waiverReason.trim() : null,
        }),
      }),
    onSuccess: (data) => {
      onIssued(data);
      notice('success', 'Nomination recorded. The employee holds the referral; no login is needed.');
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
  const setNom = (key: keyof ReturnType<typeof emptyNomination>) => (e: { target: { value: string } }) =>
    setNomination((n) => ({ ...n, [key]: e.target.value }));

  const close = () => {
    setOpen(false);
    setIssued(null);
    setMode('POSTAL_LETTER');
  };

  const start = (next: 'POSTAL_LETTER' | 'NOMINATION') => {
    setMode(next);
    setOpen(true);
  };

  const pending = mode === 'NOMINATION' ? nominate.isPending : create.isPending;

  return (
    <>
      <PageHeader
        title="Receipt register"
        description="Two ways to issue a code without the student finding a sponsor themselves: a college letter received by post, or an employee nomination recorded for a DRDO employee who has no portal login. The student is emailed a code (valid 45 days); their application number starts ADA/INT/P/ for a letter and ADA/INT/R/ for a nomination."
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" onClick={() => start('POSTAL_LETTER')}>
              Record a received letter
            </button>
            <button type="button" className="btn" onClick={() => start('NOMINATION')}>
              Record an employee nomination
            </button>
          </div>
        }
      />
      <ErrorNote error={receipts.error} />
      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Receipt</th>
              <th>Referrer or letter</th>
              <th>Student</th>
              <th>Code</th>
              <th>Application</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {receipts.isLoading && <LoadingRow colSpan={6} />}
            {receipts.data?.receipts.length === 0 && <EmptyRow colSpan={6}>Nothing recorded yet.</EmptyRow>}
            {receipts.data?.receipts.map((r) => (
              <tr key={r.id}>
                <td>
                  <span className="mono font-semibold">{r.receiptNo}</span>
                  <span className="block text-xs text-muted">
                    {r.kind === 'NOMINATION' ? 'Nomination' : 'Letter'} · {formatDate(r.receivedOn.slice(0, 10))}
                  </span>
                </td>
                <td>
                  {r.kind === 'NOMINATION' && r.sponsor ? (
                    <>
                      {r.sponsor.fullName}
                      <span className="block text-xs text-muted">
                        {r.sponsor.lab.code} · {r.sponsor.officialEmail}
                        {r.sponsor.employeeRef && ` · ${r.sponsor.employeeRef}`}
                      </span>
                    </>
                  ) : (
                    <>
                      {r.collegeName}
                      <span className="block text-xs text-muted">
                        Ref. {r.letterRefNo}
                        {r.letterDate && `, dated ${formatDate(r.letterDate.slice(0, 10))}`}
                      </span>
                    </>
                  )}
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
          title={issued ? `Recorded as ${issued.receiptNo}` : mode === 'NOMINATION' ? 'Record an employee nomination' : 'Record a received letter'}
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
                <button type="submit" form={mode === 'NOMINATION' ? 'nomination-form' : 'receipt-form'} className="btn" disabled={pending}>
                  {pending ? 'Recording…' : 'Record and issue code'}
                </button>
              </>
            )
          }
        >
          {issued ? (
            <div className="space-y-3 text-sm">
              <p>
                The code has been queued to the student's email
                {mode === 'NOMINATION' ? ', and a copy goes to the employee.' : '.'} It is shown only now, so keep a note on the file.
              </p>
              <p className="mono rounded-md border border-ada/30 bg-ada-tint px-4 py-3 text-center text-xl font-semibold tracking-wider select-all">{issued.code}</p>
              <p className="text-muted">Valid until {formatDate(issued.expiresAt)}.</p>
            </div>
          ) : mode === 'NOMINATION' ? (
            <form id="nomination-form" className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); nominate.mutate(); }}>
              <Field label="Recorded on" htmlFor="nm-received">
                <DateField id="nm-received" max={todayIso()} value={nomination.receivedOn} onChange={(v) => setNomination((n) => ({ ...n, receivedOn: v }))} />
              </Field>
              <Field label="Level" htmlFor="nm-level">
                <select id="nm-level" className="field" value={nomination.level} onChange={setNom('level')}>
                  <option value="UG">Undergraduate (B.E./B.Tech)</option>
                  <option value="PG">Postgraduate (M.E./M.Tech)</option>
                </select>
              </Field>

              <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted sm:col-span-2">The employee who is referring</p>
              <Field label="Employee's full name" htmlFor="nm-emp-name">
                <input id="nm-emp-name" className="field" required minLength={2} maxLength={100} value={nomination.employeeName} onChange={setNom('employeeName')} />
              </Field>
              <Field label="Official email" htmlFor="nm-emp-email" hint="The code is copied here as well.">
                <input id="nm-emp-email" type="email" className="field" required value={nomination.employeeEmail} onChange={setNom('employeeEmail')} />
              </Field>
              <Field label="Employee number" htmlFor="nm-emp-ref" hint="Match it against the DRDO directory before you submit.">
                <input id="nm-emp-ref" className="field" maxLength={60} value={nomination.employeeRef} onChange={setNom('employeeRef')} />
              </Field>
              <Field label="Lab" htmlFor="nm-lab">
                <select id="nm-lab" className="field" required value={nomination.labId} onChange={setNom('labId')}>
                  <option value="">Choose a lab</option>
                  {(labs.data?.labs ?? []).map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.code} — {l.name}
                    </option>
                  ))}
                </select>
              </Field>

              <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted sm:col-span-2">The student</p>
              <Field label="Student's full name" htmlFor="nm-student">
                <input id="nm-student" className="field" required minLength={2} maxLength={100} value={nomination.studentName} onChange={setNom('studentName')} />
              </Field>
              <Field label="Student's email" htmlFor="nm-student-email" hint="The code is sent here.">
                <input id="nm-student-email" type="email" className="field" required value={nomination.studentEmail} onChange={setNom('studentEmail')} />
              </Field>
              <Field label="Remarks" htmlFor="nm-remarks" className="sm:col-span-2">
                <textarea id="nm-remarks" className="field" rows={2} maxLength={500} value={nomination.remarks} onChange={setNom('remarks')} />
              </Field>

              <div className="sm:col-span-2 rounded-md border border-line p-3">
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={nomination.waiveQuota}
                    onChange={(e) => setNomination((n) => ({ ...n, waiveQuota: e.target.checked }))}
                  />
                  <span>
                    Waive this employee's annual quota (3 codes)
                    <span className="block text-xs text-muted">Only for an exceptional case the Director has approved. Recorded in the audit log.</span>
                  </span>
                </label>
                {nomination.waiveQuota && (
                  <Field label="Reason for the waiver" htmlFor="nm-waiver" className="mt-3">
                    <input id="nm-waiver" className="field" required minLength={5} maxLength={300} value={nomination.waiverReason} onChange={setNom('waiverReason')} />
                  </Field>
                )}
              </div>
            </form>
          ) : (
            <form id="receipt-form" className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
              <Field label="Received on" htmlFor="rr-received">
                <DateField id="rr-received" max={todayIso()} value={form.receivedOn} onChange={(v) => setForm((f) => ({ ...f, receivedOn: v }))} />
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
                <DateField id="rr-ldate" max={todayIso()} value={form.letterDate} onChange={(v) => setForm((f) => ({ ...f, letterDate: v }))} />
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
            {revoking.studentName} will no longer be able to apply with the code issued for receipt{' '}
            <span className="mono">{revoking.receiptNo}</span>. This cannot be undone.
          </p>
        </Dialog>
      )}
    </>
  );
};
