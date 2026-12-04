import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Level } from '@ada/shared';
import { api } from './api.js';

/**
 * Admin & HR receipt register (Annexure IV, item 1).
 * A college recommendation letter received for a student with no ADA employee
 * referrer is entered here; the server issues a POSTAL code for that student.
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
  codePrefix: string;
  codeState: string;
  expiresAt: string;
  application: { id: string; applicationNo: string | null; status: string } | null;
}

interface IssuedReceipt {
  code: string;
  receiptNo: string;
  expiresAt: string;
}

const today = () => new Date().toISOString().slice(0, 10);

const emptyForm = {
  receivedOn: today(),
  collegeName: '',
  letterRefNo: '',
  letterDate: '',
  studentName: '',
  studentEmail: '',
  level: 'UG' as Level,
  remarks: '',
};

export const ReceiptRegister = () => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [issued, setIssued] = useState<IssuedReceipt | null>(null);
  const [error, setError] = useState('');

  const receipts = useQuery<{ receipts: ReceiptRow[] }>({
    queryKey: ['receipts'],
    queryFn: () => api('/api/staff/referrals/receipts'),
  });

  const create = useMutation({
    mutationFn: () =>
      api<IssuedReceipt>('/api/staff/referrals/receipts', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          letterDate: form.letterDate || null,
          remarks: form.remarks || null,
        }),
      }),
    onSuccess: (data) => {
      setIssued(data);
      setForm(emptyForm);
      setError('');
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
    },
    onError: (err: Error) => setError(err.message),
  });

  const revoke = useMutation({
    mutationFn: (codeId: string) =>
      api(`/api/staff/referrals/receipts/${codeId}/revoke`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Revoked from receipt register' }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['receipts'] }),
    onError: (err: Error) => setError(err.message),
  });

  const set = (key: keyof typeof emptyForm) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  const closeDialog = () => {
    setShowForm(false);
    setIssued(null);
    setError('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-navy-950">Receipt Register</h2>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Enter each college recommendation letter received by post for a student who has no ADA employee referrer.
            The portal issues that student a single-use code (valid 45 days) and queues it to their email. Their
            application number will start with ADA/INT/P/.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="rounded-md bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-500"
        >
          Record Received Letter
        </button>
      </div>

      {error && !showForm && (
        <p role="alert" className="rounded border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
          {error}
        </p>
      )}

      <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-100 text-slate-700 uppercase font-semibold border-b border-slate-200">
            <tr>
              <th className="p-3">Receipt No</th>
              <th className="p-3">Received</th>
              <th className="p-3">College / Letter Ref</th>
              <th className="p-3">Student</th>
              <th className="p-3">Level</th>
              <th className="p-3">Code</th>
              <th className="p-3">Application</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(receipts.data?.receipts ?? []).map((r) => (
              <tr key={r.id}>
                <td className="p-3 font-mono font-bold text-navy-950">{r.receiptNo}</td>
                <td className="p-3">{r.receivedOn.slice(0, 10)}</td>
                <td className="p-3">
                  <div className="font-semibold">{r.collegeName}</div>
                  <div className="text-slate-500">Ref {r.letterRefNo}{r.letterDate ? ` dated ${r.letterDate.slice(0, 10)}` : ''}</div>
                </td>
                <td className="p-3">
                  <div className="font-semibold">{r.studentName}</div>
                  <div className="text-slate-500">{r.studentEmail}</div>
                </td>
                <td className="p-3 font-semibold">{r.level}</td>
                <td className="p-3">
                  <span className="chip border-slate-200 bg-slate-50 font-bold">{r.codeState}</span>
                </td>
                <td className="p-3">
                  {r.application ? (
                    <span className="font-medium text-teal-800">
                      {r.application.status}
                      {r.application.applicationNo ? ` (${r.application.applicationNo})` : ''}
                    </span>
                  ) : (
                    <span className="text-slate-400">Not started</span>
                  )}
                </td>
                <td className="p-3 text-right">
                  {(r.codeState === 'ACTIVE' || r.codeState === 'BOUND') && (
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Revoke the code for ${r.studentName}? The student will no longer be able to apply with it.`)) {
                          revoke.mutate(r.codeId);
                        }
                      }}
                      className="text-xs text-rose-600 hover:text-rose-800 underline font-semibold"
                    >
                      Revoke Code
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {receipts.isLoading && (
              <tr><td colSpan={8} className="p-6 text-center text-slate-400">Loading…</td></tr>
            )}
            {receipts.data?.receipts.length === 0 && (
              <tr><td colSpan={8} className="p-6 text-center text-slate-400">No letters recorded yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="receipt-dialog-title">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 id="receipt-dialog-title" className="text-base font-bold text-navy-950">Record Received College Letter</h3>

            {issued ? (
              <div className="space-y-4">
                <div className="rounded-lg border-2 border-teal-500 bg-teal-50 p-4 text-center">
                  <p className="text-xs font-semibold text-teal-800 uppercase">Receipt {issued.receiptNo}</p>
                  <p className="text-xs text-teal-800 mt-2">Student code (shown once)</p>
                  <p className="text-xl font-mono font-bold text-navy-950 mt-1 select-all">{issued.code}</p>
                  <p className="text-[11px] text-teal-700 mt-2">
                    The code has been queued to the student's email. Expires {issued.expiresAt.slice(0, 10)}.
                  </p>
                </div>
                <button type="button" onClick={closeDialog} className="btn">Done</button>
              </div>
            ) : (
              <form onSubmit={submit} className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="label" htmlFor="rr-received">Received on</label>
                  <input id="rr-received" type="date" required max={today()} value={form.receivedOn} onChange={set('receivedOn')} className="field field-normal" />
                </div>
                <div>
                  <label className="label" htmlFor="rr-level">Level</label>
                  <select id="rr-level" value={form.level} onChange={set('level')} className="field field-normal">
                    <option value="UG">UG (BE/B.Tech, 12–20 weeks)</option>
                    <option value="PG">PG (ME/M.Tech, 6–12 months)</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="label" htmlFor="rr-college">College / institution</label>
                  <input id="rr-college" required minLength={2} maxLength={200} value={form.collegeName} onChange={set('collegeName')} className="field field-normal" />
                </div>
                <div>
                  <label className="label" htmlFor="rr-ref">Letter ref no</label>
                  <input id="rr-ref" required maxLength={100} value={form.letterRefNo} onChange={set('letterRefNo')} className="field field-normal" />
                </div>
                <div>
                  <label className="label" htmlFor="rr-ldate">Letter date</label>
                  <input id="rr-ldate" type="date" value={form.letterDate} onChange={set('letterDate')} className="field field-normal" />
                </div>
                <div>
                  <label className="label" htmlFor="rr-name">Student name</label>
                  <input id="rr-name" required minLength={2} maxLength={100} value={form.studentName} onChange={set('studentName')} className="field field-normal" />
                </div>
                <div>
                  <label className="label" htmlFor="rr-email">Student email</label>
                  <input id="rr-email" type="email" required value={form.studentEmail} onChange={set('studentEmail')} className="field field-normal" />
                </div>
                <div className="col-span-2">
                  <label className="label" htmlFor="rr-remarks">Remarks (optional)</label>
                  <textarea id="rr-remarks" maxLength={500} rows={2} value={form.remarks} onChange={set('remarks')} className="field field-normal" />
                </div>
                {error && (
                  <p role="alert" className="col-span-2 rounded border border-rose-200 bg-rose-50 p-2 text-rose-700">{error}</p>
                )}
                <div className="col-span-2 flex justify-end gap-2 pt-2">
                  <button type="button" onClick={closeDialog} className="rounded border border-slate-300 px-3 py-1.5 font-semibold text-slate-700">
                    Cancel
                  </button>
                  <button type="submit" disabled={create.isPending} className="rounded bg-teal-600 px-4 py-1.5 font-bold text-white hover:bg-teal-500 disabled:opacity-50">
                    {create.isPending ? 'Recording…' : 'Record & Issue Code'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
