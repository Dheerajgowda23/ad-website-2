import type { ReactNode } from 'react';

const SIGN_IN_STEPS = ['Your ADA email address', 'The code sent to that mailbox', 'The code from your authenticator app'];

export const BrandPanel = () => (
  <div className="relative hidden flex-col justify-between overflow-hidden bg-ink px-12 py-12 text-white lg:flex">
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 opacity-[0.07]"
      style={{
        backgroundImage:
          'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
        backgroundSize: '36px 36px',
      }}
    />
    <div className="relative">
      <div className="flex items-center gap-3">
        <img src="/brand/ada-logo.png" alt="Aeronautical Development Agency" className="h-14 w-14 rounded-full bg-white object-contain p-1" />
        <img src="/brand/drdo-logo.png" alt="DRDO" className="h-14 w-14 rounded-full bg-white object-contain p-1.5" />
      </div>
      <p className="mt-6 text-sm text-slate-400">Aeronautical Development Agency, Bengaluru</p>
      <h1 className="mt-2 max-w-md text-3xl leading-tight font-semibold">Internship and project work: staff portal</h1>
      <p className="mt-4 max-w-md text-[15px] leading-relaxed text-slate-300">
        Screening, committee review, the Director’s decision, reporting, attendance and certificates, with one record for each student.
      </p>
    </div>
    <div className="relative max-w-md border-t border-white/10 pt-6">
      <p className="text-sm font-semibold text-slate-200">Signing in takes three things</p>
      <ol className="mt-3 space-y-2 text-sm text-slate-300">
        {SIGN_IN_STEPS.map((text, index) => (
          <li key={text} className="flex gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/30 text-xs">{index + 1}</span>
            {text}
          </li>
        ))}
      </ol>
      <p className="mt-6 text-xs text-slate-500">For ADA staff on the intranet only. All activity is recorded.</p>
    </div>
  </div>
);

export const AuthShell = ({ children }: { children: ReactNode }) => (
  <div className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <BrandPanel />
    <div className="flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-3 lg:hidden">
          <img src="/brand/ada-logo.png" alt="" className="h-10 w-10 object-contain" />
          <p className="text-sm font-semibold">ADA staff portal</p>
        </div>
        {children}
      </div>
    </div>
  </div>
);

export const ZoneBadge = () => <span className="badge badge-neutral">Intranet</span>;

/** Progress through sign-in. Enrolment (step 4) is the first-time variant of step 3. */
export const StepDots = ({ step }: { step: number }) => {
  const shown = Math.min(step, 3);
  return (
    <p className="text-sm text-muted" aria-live="polite">
      Step {shown} of 3
    </p>
  );
};
