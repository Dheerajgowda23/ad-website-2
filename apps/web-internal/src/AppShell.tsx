import { useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ROLE_LABELS, type Permission } from '@ada/shared';
import { api, ApiError } from './api.js';
import { SessionProvider, useSession, useSignOut, type Me } from './session.js';

interface NavItem {
  to: string;
  label: string;
  show: (can: (p: Permission) => boolean) => boolean;
}

/** Grouped by the job people come to do. Each item appears only for roles that can use it. */
const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: 'Applications',
    items: [
      { to: '/applications', label: 'All applications', show: (can) => can('screening:read') },
      { to: '/applications', label: 'My applications', show: (can) => !can('screening:read') && (can('trainee:read') || can('directorate:read')) },
      { to: '/committee', label: 'Committee reviews', show: (can) => can('committee:score') },
      { to: '/decisions', label: 'Director decisions', show: (can) => can('decision:approve') },
      { to: '/reporting', label: 'Reporting desk', show: (can) => can('pass:issue') },
      { to: '/trainees', label: 'My trainees', show: (can) => can('attendance:write') },
    ],
  },
  {
    group: 'Intake',
    items: [
      { to: '/referrals', label: 'Referral codes', show: (can) => can('referral:create') },
      { to: '/receipts', label: 'Receipt register', show: (can) => can('receipt:register') },
    ],
  },
  {
    group: 'Training',
    items: [
      { to: '/seats', label: 'Seat position', show: (can) => can('seat:read') },
      { to: '/attendance', label: 'Attendance', show: (can) => can('reporting:read') || can('attendance:write') },
    ],
  },
  {
    group: 'Administration',
    items: [
      { to: '/staff', label: 'Staff accounts', show: (can) => can('user:manage') },
      { to: '/sponsors', label: 'Sponsor verification', show: (can) => can('user:manage') },
      { to: '/audit', label: 'Audit trail', show: (can) => can('audit:read') },
    ],
  },
];

/** The first screen a role lands on after sign-in: its own work queue first. */
export const homeFor = (can: (p: Permission) => boolean): string => {
  if (can('decision:approve')) return '/decisions';
  if (can('committee:score')) return '/committee';
  if (can('pass:issue')) return '/reporting';
  if (can('attendance:write')) return '/trainees';
  if (can('referral:create')) return '/referrals';
  for (const group of NAV) for (const item of group.items) if (item.show(can)) return item.to;
  return '/account';
};

const Sidebar = ({ onNavigate }: { onNavigate?: () => void }) => {
  const { can } = useSession();
  return (
    <nav aria-label="Main" className="flex flex-col gap-5 px-3 py-4">
      {NAV.map(({ group, items }) => {
        const visible = items.filter((item) => item.show(can));
        if (visible.length === 0) return null;
        return (
          <div key={group}>
            <p className="px-3 pb-1 text-xs font-semibold text-slate-400">{group}</p>
            <ul className="space-y-0.5">
              {visible.map((item) => (
                <li key={item.label}>
                  <NavLink
                    to={item.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `block rounded-md px-3 py-1.5 text-sm transition-colors ${
                        isActive ? 'bg-white/10 font-semibold text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );
};

const Frame = () => {
  const { user, role } = useSession();
  const signOut = useSignOut();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>

      <aside className={`${menuOpen ? 'block' : 'hidden'} bg-ink lg:sticky lg:top-0 lg:block lg:h-screen lg:overflow-y-auto`}>
        <div className="hidden items-center gap-3 border-b border-white/10 px-5 py-4 lg:flex">
          <img src="/brand/ada-logo.png" alt="" className="h-9 w-9 rounded-full bg-white object-contain p-0.5" />
          <div className="leading-tight">
            <p className="text-sm font-semibold text-white">ADA Internship Portal</p>
            <p className="text-xs text-slate-400">Staff · Intranet</p>
          </div>
        </div>
        <Sidebar onNavigate={() => setMenuOpen(false)} />
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-rule bg-white px-4 py-2.5 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="btn-secondary btn-sm lg:hidden"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              Menu
            </button>
            <img src="/brand/ada-logo.png" alt="" className="h-8 w-8 object-contain lg:hidden" />
            <p className="hidden text-sm text-muted sm:block">Aeronautical Development Agency, Bengaluru</p>
          </div>
          <div className="flex items-center gap-3">
            <NavLink to="/account" className="text-right leading-tight hover:underline">
              <span className="block text-sm font-semibold text-ink">{user.name}</span>
              <span className="block text-xs text-muted">{ROLE_LABELS[role]}</span>
            </NavLink>
            <button type="button" className="btn-secondary btn-sm" onClick={() => signOut.mutate()} disabled={signOut.isPending}>
              Sign out
            </button>
          </div>
        </header>

        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

/** Guards every staff screen: no session, back to sign-in. */
export const AppShell = () => {
  const location = useLocation();
  const me = useQuery<Me>({ queryKey: ['me'], queryFn: () => api<Me>('/api/staff/me') });

  if (me.isLoading) return <p className="p-10 text-sm text-muted">Loading…</p>;
  if (me.error instanceof ApiError && (me.error.status === 401 || me.error.status === 404)) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (!me.data) {
    return (
      <p role="alert" className="p-10 text-sm text-red-700">
        The portal could not load your account. Refresh the page; if it keeps happening, sign in again.
      </p>
    );
  }
  return (
    <SessionProvider me={me.data}>
      <Frame />
    </SessionProvider>
  );
};
