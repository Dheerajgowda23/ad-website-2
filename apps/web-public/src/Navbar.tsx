import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

const MENU_LINKS = [
  { no: '01', to: '/', label: 'Overview', desc: 'Agency profile & training programme' },
  { no: '02', to: '/login', label: 'Applicant Portal', desc: 'Redeem invitation code & submit dossier' },
  { no: '03', to: '/status-check', label: 'Application Status', desc: 'Query progress by reference number & DOB' },
  { no: '04', to: '/guidelines', label: 'Training Guidelines', desc: 'Eligibility criteria & policy directive' },
  { no: '05', to: '/downloads', label: 'Official Enclosures', desc: 'Proformas, formats & undertaking' },
  { no: '06', to: '/verify', label: 'Certificate Registry', desc: 'Authenticate serial number or QR code' },
  { no: '07', to: '/faq', label: 'Information Desk', desc: 'Frequently asked questions' },
];

export const MenuDrawer = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const { pathname } = useLocation();
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex justify-end" role="dialog" aria-modal="true" aria-label="Portal navigation">
      <button
        type="button"
        aria-label="Close menu"
        onClick={onClose}
        className="absolute inset-0 bg-black/65 backdrop-blur-[3px] cursor-pointer"
      />
      <nav className="relative z-10 flex h-full w-full max-w-sm flex-col border-l border-white/10 bg-[#111214] text-[#f4f3ef] shadow-2xl">
        <div className="flex h-20 items-center justify-between border-b border-white/10 px-6">
          <div className="flex items-center gap-2.5">
            <img src="/brand/ada-logo.png" alt="ADA" className="h-9 w-9 rounded-full bg-white p-0.5 object-contain" />
            <img src="/brand/drdo-logo.png" alt="DRDO" className="h-9 w-9 rounded-full bg-white p-0.5 object-contain" />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 rounded-full border border-white/25 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#f4f3ef] transition hover:border-white hover:bg-white hover:text-[#111214] cursor-pointer"
          >
            Close &times;
          </button>
        </div>

        <div className="px-6 pt-5 pb-2">
          <p className="mono text-[10px] uppercase tracking-[0.26em] text-[#c8a874]">
            Directory
          </p>
        </div>

        <ul className="flex-1 divide-y divide-white/8 overflow-y-auto px-6 pb-4">
          {MENU_LINKS.map((item) => {
            const active = pathname === item.to;
            return (
              <li key={item.to}>
                <Link
                  to={item.to}
                  onClick={onClose}
                  className="group flex items-baseline gap-4 py-3.5 transition"
                >
                  <span
                    className={`mono text-[11px] transition ${
                      active ? 'text-[#c8a874]' : 'text-neutral-500 group-hover:text-neutral-300'
                    }`}
                  >
                    {item.no}
                  </span>
                  <span>
                    <span
                      className={`block text-[15px] font-medium tracking-tight transition ${
                        active ? 'text-[#c8a874]' : 'text-[#f4f3ef] group-hover:text-[#e6cfa8]'
                      }`}
                    >
                      {item.label}
                    </span>
                    <span className="mt-0.5 block text-xs text-neutral-400">{item.desc}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="border-t border-white/10 px-6 py-5 text-[11px] leading-relaxed text-neutral-400">
          <p className="font-semibold text-[#f4f3ef]">Aeronautical Development Agency</p>
          <p className="mt-0.5">Ministry of Defence, Govt. of India · Bengaluru 560017</p>
        </div>
      </nav>
    </div>
  );
};

export const Navbar = () => {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-rule bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5 lg:px-10">
          <Link to="/" className="flex shrink-0 items-center gap-3">
            <div className="flex items-center gap-2">
              <img
                src="/brand/ada-logo.png"
                alt="Aeronautical Development Agency"
                className="h-10 w-10 object-contain"
              />
              <span className="h-7 w-px bg-rule" aria-hidden="true" />
              <img
                src="/brand/drdo-logo.png"
                alt="DRDO"
                className="h-10 w-10 object-contain"
              />
            </div>
            <div className="hidden sm:block leading-tight">
              <div className="text-sm font-bold tracking-tight text-ink lg:text-base">
                Aeronautical Development Agency
              </div>
              <span className="block text-[11px] font-medium text-muted">
                Ministry of Defence · Bengaluru
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              to="/login"
              className="inline-flex items-center justify-center rounded bg-ada px-4 py-2 text-xs font-semibold text-white transition hover:bg-ada-dark"
            >
              Redeem &amp; Apply
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              className="inline-flex items-center gap-2 rounded border border-rule bg-white px-3 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-ink transition hover:border-slate-400 hover:bg-slate-50 cursor-pointer"
            >
              <span className="hidden sm:inline">Menu</span>
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
        </div>
      </header>
      <MenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
};
