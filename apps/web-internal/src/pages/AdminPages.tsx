import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ROLE_LABELS, STAFF_ROLES, type Role } from '@ada/shared';
import { api } from '../api.js';
import { useSession } from '../session.js';
import { Badge, Dialog, EmptyRow, ErrorNote, Facts, Field, LoadingRow, PageHeader, formatDateTime, humanize, useNotice } from '../ui.js';

/* ---- Audit trail ---------------------------------------------------- */

interface AuditLog {
  id: string;
  at: string;
  actorRole: string;
  action: string;
  entity: string;
  entityId: string | null;
  reason: string | null;
  ip: string | null;
  zone: string;
  actor: { name: string; email: string } | null;
}

export const AuditPage = () => {
  const [filter, setFilter] = useState('');
  const logs = useQuery<{ logs: AuditLog[] }>({ queryKey: ['auditLogs'], queryFn: () => api('/api/staff/casework/audit') });
  const q = filter.trim().toLowerCase();
  const rows = (logs.data?.logs ?? []).filter(
    (l) => !q || [l.action, l.actorRole, l.actor?.name, l.actor?.email, l.entity, l.reason, l.ip].some((v) => v?.toLowerCase().includes(q)),
  );
  return (
    <>
      <PageHeader
        title="Audit trail"
        description="Every change of status, sign-in and administrative action, with who did it, when and from where. Shows the latest 100 events."
        actions={
          <Field label="Filter" htmlFor="audit-filter">
            <input id="audit-filter" className="field w-72" placeholder="Person, action, IP address…" value={filter} onChange={(e) => setFilter(e.target.value)} />
          </Field>
        }
      />
      <ErrorNote error={logs.error} />
      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>When</th>
              <th>Who</th>
              <th>Action</th>
              <th>Record</th>
              <th>From</th>
            </tr>
          </thead>
          <tbody>
            {logs.isLoading && <LoadingRow colSpan={5} />}
            {!logs.isLoading && rows.length === 0 && <EmptyRow colSpan={5}>No events match.</EmptyRow>}
            {rows.map((l) => (
              <tr key={l.id}>
                <td className="num whitespace-nowrap text-xs">{formatDateTime(l.at)}</td>
                <td>
                  {l.actor?.name ?? humanize(l.actorRole)}
                  <span className="block text-xs text-muted">{humanize(l.actorRole)}</span>
                </td>
                <td>
                  {humanize(l.action)}
                  {l.reason && <span className="block text-xs text-muted">“{l.reason}”</span>}
                </td>
                <td className="text-xs text-muted">{humanize(l.entity)}</td>
                <td className="mono text-xs text-muted">
                  {l.ip ?? '—'}
                  <span className="block">{l.zone === 'public' ? 'Public site' : 'Intranet'}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

/* ---- Staff accounts ------------------------------------------------- */

interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  employeeCode: string | null;
  directorateName: string | null;
  isActive: boolean;
  authenticatorEnrolled: boolean;
  lastLoginAt: string | null;
}

const EMPTY_STAFF = { name: '', email: '', role: 'GUIDE' as Role, employeeCode: '', directorateId: '', labId: '' };

export const StaffPage = () => {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const notice = useNotice();
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(EMPTY_STAFF);
  const [confirm, setConfirm] = useState<{ person: StaffUser; kind: 'toggle' | 'reset' } | null>(null);

  const staff = useQuery<{ users: StaffUser[] }>({ queryKey: ['staffUsers'], queryFn: () => api('/api/staff/users') });
  const labs = useQuery<{ labs: { id: string; code: string; name: string; type: string }[] }>({ queryKey: ['labs'], queryFn: () => api('/api/staff/casework/meta/labs') });
  const directorates = useQuery<{ directorates: { id: string; name: string; code: string }[] }>({
    queryKey: ['metaDirectorates'],
    queryFn: () => api('/api/staff/casework/meta/directorates'),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['staffUsers'] });
  const needsDirectorate = form.role === 'GUIDE' || form.role === 'DIRECTORATE_HEAD';

  const create = useMutation({
    mutationFn: () =>
      api('/api/staff/users', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          role: form.role,
          employeeCode: form.employeeCode.trim() || null,
          directorateId: needsDirectorate ? form.directorateId || null : null,
          labId: form.role === 'SPONSOR' ? form.labId || null : null,
        }),
      }),
    onSuccess: () => {
      notice('success', `Account created for ${form.email}. They set up their authenticator app at first sign-in.`);
      setForm(EMPTY_STAFF);
      setCreating(false);
      refresh();
    },
    onError: (error: Error) => notice('error', error.message),
  });

  const toggle = useMutation({
    mutationFn: (p: StaffUser) => api(`/api/staff/users/${p.id}`, { method: 'PATCH', body: JSON.stringify({ isActive: !p.isActive }) }),
    onSuccess: (_d, p) => {
      notice('success', p.isActive ? `${p.name} can no longer sign in.` : `${p.name} can sign in again.`);
      setConfirm(null);
      refresh();
    },
    onError: (error: Error) => notice('error', error.message),
  });

  const reset = useMutation({
    mutationFn: (p: StaffUser) => api<{ message: string }>(`/api/staff/users/${p.id}/reset-authenticator`, { method: 'POST' }),
    onSuccess: (data) => {
      notice('success', data.message);
      setConfirm(null);
      refresh();
    },
    onError: (error: Error) => notice('error', error.message),
  });

  const adaLab = labs.data?.labs.find((l) => l.code === 'ADA');

  return (
    <>
      <PageHeader
        title="Staff accounts"
        description="Who can sign in to the staff portal and what role they hold. Only @ada.gov.in addresses are accepted."
        actions={
          <button type="button" className="btn" onClick={() => { setForm({ ...EMPTY_STAFF, labId: adaLab?.id ?? '' }); setCreating(true); }}>
            Add staff member
          </button>
        }
      />
      <ErrorNote error={staff.error} />
      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Authenticator</th>
              <th>Last sign-in</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {staff.isLoading && <LoadingRow colSpan={5} />}
            {staff.data?.users.length === 0 && <EmptyRow colSpan={5}>No staff accounts.</EmptyRow>}
            {staff.data?.users.map((p) => (
              <tr key={p.id} className={p.isActive ? '' : 'text-muted'}>
                <td>
                  <span className="font-medium">{p.name}</span>
                  {!p.isActive && <Badge tone="neutral">Deactivated</Badge>}
                  <span className="block text-xs text-muted">
                    {p.email}
                    {p.employeeCode && ` · ${p.employeeCode}`}
                  </span>
                </td>
                <td>
                  {ROLE_LABELS[p.role] ?? p.role}
                  {p.directorateName && <span className="block text-xs text-muted">{p.directorateName}</span>}
                </td>
                <td>{p.authenticatorEnrolled ? <Badge tone="success">Set up</Badge> : <Badge tone="waiting">At first sign-in</Badge>}</td>
                <td className="num text-xs">{formatDateTime(p.lastLoginAt)}</td>
                <td className="text-right whitespace-nowrap">
                  {p.authenticatorEnrolled && p.id !== user.id && (
                    <button type="button" className="btn-ghost btn-sm" onClick={() => setConfirm({ person: p, kind: 'reset' })}>
                      Reset authenticator
                    </button>
                  )}
                  {p.id !== user.id && (
                    <button type="button" className={p.isActive ? 'btn-danger btn-sm ml-2' : 'btn-secondary btn-sm ml-2'} onClick={() => setConfirm({ person: p, kind: 'toggle' })}>
                      {p.isActive ? 'Deactivate' : 'Reactivate'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {creating && (
        <Dialog
          title="Add staff member"
          onClose={() => setCreating(false)}
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setCreating(false)}>
                Cancel
              </button>
              <button type="submit" form="staff-form" className="btn" disabled={create.isPending}>
                {create.isPending ? 'Creating…' : 'Create account'}
              </button>
            </>
          }
        >
          <form id="staff-form" className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
            <Field label="Full name" htmlFor="st-name" className="sm:col-span-2">
              <input id="st-name" className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} maxLength={120} />
            </Field>
            <Field label="Official email" htmlFor="st-email">
              <input id="st-email" type="email" className="field" placeholder="name@ada.gov.in" pattern=".+@ada\.gov\.in" title="Must be an @ada.gov.in address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            </Field>
            <Field label="Employee code" htmlFor="st-code">
              <input id="st-code" className="field" value={form.employeeCode} onChange={(e) => setForm({ ...form, employeeCode: e.target.value })} maxLength={40} />
            </Field>
            <Field label="Role" htmlFor="st-role" className="sm:col-span-2">
              <select id="st-role" className="field" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </Field>
            {needsDirectorate && (
              <Field label="Directorate" htmlFor="st-dir" className="sm:col-span-2" hint="Guides see unassigned trainees of their directorate; heads see their directorate.">
                <select id="st-dir" className="field" value={form.directorateId} onChange={(e) => setForm({ ...form, directorateId: e.target.value })} required={form.role === 'DIRECTORATE_HEAD'}>
                  <option value="">Not set</option>
                  {(directorates.data?.directorates ?? []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {form.role === 'SPONSOR' && (
              <Field label="Lab" htmlFor="st-lab" className="sm:col-span-2" hint="ADA employees: choose ADA.">
                <select id="st-lab" className="field" value={form.labId} onChange={(e) => setForm({ ...form, labId: e.target.value })} required>
                  <option value="">Choose a lab</option>
                  {(labs.data?.labs ?? []).map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.code}: {l.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </form>
        </Dialog>
      )}

      {confirm && (
        <Dialog
          title={confirm.kind === 'reset' ? 'Reset authenticator' : confirm.person.isActive ? 'Deactivate account' : 'Reactivate account'}
          onClose={() => setConfirm(null)}
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setConfirm(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={confirm.kind === 'toggle' && confirm.person.isActive ? 'btn-danger' : 'btn'}
                disabled={toggle.isPending || reset.isPending}
                onClick={() => (confirm.kind === 'reset' ? reset.mutate(confirm.person) : toggle.mutate(confirm.person))}
              >
                {confirm.kind === 'reset' ? 'Reset authenticator' : confirm.person.isActive ? 'Deactivate' : 'Reactivate'}
              </button>
            </>
          }
        >
          <p className="text-sm">
            {confirm.kind === 'reset'
              ? `${confirm.person.name} will set up their authenticator app again at their next sign-in. Use this when a phone is lost or replaced.`
              : confirm.person.isActive
                ? `${confirm.person.name} will be signed out and unable to sign in until reactivated. Their past actions stay in the audit trail.`
                : `${confirm.person.name} will be able to sign in again with their existing role.`}
          </p>
        </Dialog>
      )}
    </>
  );
};

/* ---- Sponsor verification ------------------------------------------ */

interface Sponsor {
  id: string;
  fullName: string;
  officialEmail: string;
  labCode: string;
  labName: string;
  quotaUsed: number;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
}

export const SponsorsPage = () => {
  const queryClient = useQueryClient();
  const notice = useNotice();
  const sponsors = useQuery<{ sponsors: Sponsor[] }>({ queryKey: ['sponsors'], queryFn: () => api('/api/staff/users/sponsors') });
  const verify = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'APPROVE' | 'REJECT' }) =>
      api(`/api/staff/users/sponsors/${id}/verify`, { method: 'POST', body: JSON.stringify({ decision }) }),
    onSuccess: (_d, v) => {
      notice('success', v.decision === 'APPROVE' ? 'Employee verified. Their codes now work.' : 'Employee rejected. Their codes will not work.');
      queryClient.invalidateQueries({ queryKey: ['sponsors'] });
    },
    onError: (error: Error) => notice('error', error.message),
  });
  return (
    <>
      <PageHeader
        title="Sponsor verification"
        description="Employees who can issue referral codes. ADA employees are verified when their account is created; an employee of another lab must be verified here before their codes work."
      />
      <ErrorNote error={sponsors.error} />
      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Lab</th>
              <th className="text-right">Codes this year</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {sponsors.isLoading && <LoadingRow colSpan={5} />}
            {sponsors.data?.sponsors.length === 0 && <EmptyRow colSpan={5}>No employees have issued codes yet.</EmptyRow>}
            {sponsors.data?.sponsors.map((s) => (
              <tr key={s.id}>
                <td>
                  {s.fullName}
                  <span className="block text-xs text-muted">{s.officialEmail}</span>
                </td>
                <td>
                  {s.labCode}
                  <span className="block text-xs text-muted">{s.labName}</span>
                </td>
                <td className="num text-right">{s.quotaUsed} / 3</td>
                <td>
                  <Badge tone={s.verificationStatus === 'VERIFIED' ? 'success' : s.verificationStatus === 'PENDING' ? 'waiting' : 'stopped'}>
                    {s.verificationStatus === 'VERIFIED' ? 'Verified' : s.verificationStatus === 'PENDING' ? 'Awaiting verification' : 'Rejected'}
                  </Badge>
                </td>
                <td className="text-right whitespace-nowrap">
                  {s.verificationStatus !== 'VERIFIED' && (
                    <button type="button" className="btn-secondary btn-sm" disabled={verify.isPending} onClick={() => verify.mutate({ id: s.id, decision: 'APPROVE' })}>
                      Verify
                    </button>
                  )}
                  {s.verificationStatus !== 'REJECTED' && (
                    <button type="button" className="btn-danger btn-sm ml-2" disabled={verify.isPending} onClick={() => verify.mutate({ id: s.id, decision: 'REJECT' })}>
                      Reject
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

/* ---- My account ----------------------------------------------------- */

const PERMISSION_WORDS: Partial<Record<string, string>> = {
  'screening:read': 'See all applications',
  'screening:write': 'Screen applications',
  'college_letter:verify': 'Verify college letters',
  'receipt:register': 'Keep the receipt register',
  'application:assign': 'Forward applications to the committee',
  'application:return': 'Return applications for correction',
  'application:reject': 'Reject applications as not eligible',
  'seat:read': 'See seat position',
  'export:run': 'Download reports',
  'reporting:read': 'See attendance reports',
  'certificate:issue': 'Issue certificates',
  'user:manage': 'Manage staff accounts',
  'audit:read': 'See the audit trail',
  'committee:score': 'Review applications as a committee member',
  'decision:approve': 'Approve or reject applications',
  'capacity:override': 'Approve beyond the seat limit',
  'pass:issue': 'Issue security passes',
  'document:verify': 'Verify reporting documents',
  'attendance:write': 'Record attendance',
  'clearance:write': 'Give guide clearance',
  'referral:create': 'Issue referral codes',
};

export const AccountPage = () => {
  const { user, role, permissions } = useSession();
  const abilities = permissions.map((p) => PERMISSION_WORDS[p]).filter(Boolean) as string[];
  return (
    <>
      <PageHeader title="My account" description="Your details and what your role lets you do. Ask Admin & HR to change your role." />
      <div className="grid max-w-4xl gap-5 md:grid-cols-2">
        <section className="card card-pad">
          <h2 className="section-title mb-4">Details</h2>
          <Facts
            items={[
              ['Name', user.name],
              ['Email', user.email],
              ['Role', ROLE_LABELS[role]],
              ['Employee code', user.employeeCode],
            ]}
          />
        </section>
        <section className="card card-pad">
          <h2 className="section-title mb-4">You can</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {abilities.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
};
