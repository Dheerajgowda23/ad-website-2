import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import type { Level } from '@ada/shared';
import { api } from '../api.js';
import { Badge, Dialog, EmptyRow, ErrorNote, Field, LoadingRow, PageHeader, StatusBadge, formatDate, useNotice } from '../ui.js';

interface ReferralItem {
  id: string;
  codePrefix: string;
  level: Level;
  expiresAt: string;
  boundStudentEmail: string | null;
  state: 'ACTIVE' | 'BOUND' | 'USED' | 'REVOKED' | 'EXPIRED';
  isRevocable: boolean;
  application: { id: string; applicationNo: string | null; status: string; studentName: string | null } | null;
  createdAt: string;
}

export const CODE_STATE: Record<string, { label: string; tone: 'neutral' | 'action' | 'waiting' | 'success' | 'stopped' }> = {
  ACTIVE: { label: 'Not used yet', tone: 'action' },
  BOUND: { label: 'Claimed by student', tone: 'waiting' },
  USED: { label: 'Application started', tone: 'success' },
  REVOKED: { label: 'Revoked', tone: 'stopped' },
  EXPIRED: { label: 'Expired', tone: 'neutral' },
};

export const ReferralsPage = () => {
  const queryClient = useQueryClient();
  const notice = useNotice();
  const [open, setOpen] = useState(false);
  const [issued, setIssued] = useState<{ code: string; expiresAt: string } | null>(null);
  const [form, setForm] = useState({ level: 'UG' as Level, studentName: '', studentEmail: '' });
  const [revoking, setRevoking] = useState<ReferralItem | null>(null);

  const list = useQuery<{ referrals: ReferralItem[]; quotaUsed: number; quotaLimit: number }>({
    queryKey: ['myReferrals'],
    queryFn: () => api('/api/staff/referrals/my'),
  });
  const used = list.data?.quotaUsed ?? 0;
  const limit = list.data?.quotaLimit ?? 3;

  const create = useMutation({
    mutationFn: () => api<{ code: string; expiresAt: string }>('/api/staff/referrals', { method: 'POST', body: JSON.stringify(form) }),
    onSuccess: (data) => {
      setIssued(data);
      setForm({ level: 'UG', studentName: '', studentEmail: '' });
      queryClient.invalidateQueries({ queryKey: ['myReferrals'] });
    },
    onError: (error: Error) => notice('error', error.message),
  });

  const revoke = useMutation({
    mutationFn: (codeId: string) => api(`/api/staff/referrals/${codeId}/revoke`, { method: 'POST', body: JSON.stringify({ reason: 'Revoked by the issuing employee' }) }),
    onSuccess: () => {
      notice('success', 'Code revoked. It can no longer be used, and your yearly allowance is restored.');
      setRevoking(null);
      queryClient.invalidateQueries({ queryKey: ['myReferrals'] });
    },
    onError: (error: Error) => notice('error', error.message),
  });

  const closeIssue = () => {
    setOpen(false);
    setIssued(null);
  };

  return (
    <>
      <PageHeader
        title="Referral codes"
        description={`Refer a student for an internship. Each code is single-use, valid for 45 days, and you can issue ${limit} per calendar year.`}
        actions={
          <>
            <span className="text-sm text-muted">
              <span className="num font-semibold text-ink">{limit - used}</span> of {limit} left this year
            </span>
            <button type="button" className="btn" onClick={() => setOpen(true)} disabled={used >= limit}>
              Refer a student
            </button>
          </>
        }
      />
      <ErrorNote error={list.error} />
      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Level</th>
              <th>Issued</th>
              <th>Valid until</th>
              <th>State</th>
              <th>Application</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.isLoading && <LoadingRow colSpan={7} />}
            {list.data?.referrals.length === 0 && <EmptyRow colSpan={7}>You have not referred anyone yet.</EmptyRow>}
            {list.data?.referrals.map((r) => (
              <tr key={r.id}>
                <td className="mono whitespace-nowrap">{r.codePrefix}-····-····</td>
                <td>{r.level}</td>
                <td className="num whitespace-nowrap">{formatDate(r.createdAt)}</td>
                <td className="num whitespace-nowrap">{formatDate(r.expiresAt)}</td>
                <td>
                  <Badge tone={CODE_STATE[r.state]?.tone ?? 'neutral'}>{CODE_STATE[r.state]?.label ?? r.state}</Badge>
                  {r.boundStudentEmail && <span className="block text-xs text-muted">{r.boundStudentEmail}</span>}
                </td>
                <td>
                  {r.application ? (
                    <Link to={`/applications/${r.application.id}`} className="hover:underline">
                      <StatusBadge status={r.application.status} />
                      <span className="mono block text-xs text-muted">{r.application.applicationNo ?? 'Form not submitted'}</span>
                    </Link>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td className="text-right">
                  {r.isRevocable && (r.state === 'ACTIVE' || r.state === 'BOUND') && (
                    <button type="button" className="btn-danger btn-sm" onClick={() => setRevoking(r)}>
                      Revoke
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hint mt-2">The full code is shown only once, when it is issued. If it is lost, revoke it and issue a new one.</p>

      {open && (
        <Dialog
          title={issued ? 'Code issued' : 'Refer a student'}
          onClose={closeIssue}
          footer={
            issued ? (
              <button type="button" className="btn" onClick={closeIssue}>
                Done
              </button>
            ) : (
              <>
                <button type="button" className="btn-secondary" onClick={closeIssue}>
                  Cancel
                </button>
                <button type="submit" form="referral-form" className="btn" disabled={create.isPending}>
                  {create.isPending ? 'Issuing…' : 'Issue code'}
                </button>
              </>
            )
          }
        >
          {issued ? (
            <div className="space-y-3 text-sm">
              <p>Give this code to the student. It is shown only now.</p>
              <p className="mono rounded-md border border-ada/30 bg-ada-tint px-4 py-3 text-center text-xl font-semibold tracking-wider select-all">{issued.code}</p>
              <p className="text-muted">
                The student enters it on the ADA internship website under “Redeem &amp; Apply”. It expires on {formatDate(issued.expiresAt)}.
              </p>
            </div>
          ) : (
            <form id="referral-form" className="space-y-4" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
              <Field label="Level" htmlFor="ref-level">
                <select id="ref-level" className="field" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value as Level })}>
                  <option value="UG">Undergraduate (B.E./B.Tech), 12–20 weeks</option>
                  <option value="PG">Postgraduate (M.E./M.Tech), 6–12 months</option>
                </select>
              </Field>
              <Field label="Student's full name" htmlFor="ref-name">
                <input id="ref-name" className="field" value={form.studentName} onChange={(e) => setForm({ ...form, studentName: e.target.value })} required minLength={2} maxLength={100} />
              </Field>
              <Field label="Student's email" htmlFor="ref-email" hint="For your records. The code works for whichever email the student verifies first.">
                <input id="ref-email" type="email" className="field" value={form.studentEmail} onChange={(e) => setForm({ ...form, studentEmail: e.target.value })} required />
              </Field>
            </form>
          )}
        </Dialog>
      )}

      {revoking && (
        <Dialog
          title="Revoke referral code"
          onClose={() => setRevoking(null)}
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setRevoking(null)}>
                Keep code
              </button>
              <button type="button" className="btn-danger" disabled={revoke.isPending} onClick={() => revoke.mutate(revoking.id)}>
                Revoke code
              </button>
            </>
          }
        >
          <p className="text-sm">
            Code <span className="mono">{revoking.codePrefix}-····-····</span> will stop working immediately. This cannot be undone.
          </p>
        </Dialog>
      )}
    </>
  );
};
