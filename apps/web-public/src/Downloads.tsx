import { Link } from 'react-router-dom';
import { PublicShell } from './ui.js';

const ITEMS: { title: string; detail: string; href: string; action: string; internal?: boolean }[] = [
  {
    title: 'Guidelines',
    detail: 'Eligibility, duration, conditions of training and certificates (Ref. ADA/ADM/EST/0267/4/S.Trg: 2025).',
    href: '/guidelines',
    action: 'Read',
    internal: true,
  },
  {
    title: 'College recommendation letter: blank format',
    detail: 'For the Principal/HOD to print on college letterhead, sign and seal.',
    href: '/api/public/info/guidelines/annexure-blank',
    action: 'Download PDF',
  },
  {
    title: 'Recommendation letter filled in with your details',
    detail: 'Available in your application, under Documents, once you have signed in.',
    href: '/login',
    action: 'Sign in',
    internal: true,
  },
  {
    title: 'Your application, offer letter and certificate',
    detail: 'Download them from your application page when they are issued.',
    href: '/login',
    action: 'Sign in',
    internal: true,
  },
];

export const DownloadsPage = () => (
  <PublicShell width="max-w-3xl">
    <h1 className="text-3xl font-bold tracking-tight">Forms and documents</h1>
    <p className="mt-2 text-[15px] text-ink-soft">Formats issued by ADA for students and colleges.</p>
    <ul className="card mt-8 divide-y divide-rule-soft">
      {ITEMS.map((item) => (
        <li key={item.title} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">{item.title}</p>
            <p className="mt-0.5 text-sm text-ink-soft">{item.detail}</p>
          </div>
          {item.internal ? (
            <Link to={item.href} className="btn-secondary btn-sm shrink-0 self-start sm:self-auto">
              {item.action}
            </Link>
          ) : (
            <a href={item.href} className="btn-secondary btn-sm shrink-0 self-start sm:self-auto">
              {item.action}
            </a>
          )}
        </li>
      ))}
    </ul>
  </PublicShell>
);
