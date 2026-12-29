import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import type { Level } from '@ada/shared';
import { api, ApiError } from './api.js';
import { ErrorNote, Field, PublicShell } from './ui.js';

interface ReferralPreview {
  sponsorName: string;
  labName: string;
  labCode: string;
  level: Level;
  intakeYear: number;
  expiresAt: string;
}

const errorText = (error: unknown): string => (error instanceof ApiError ? error.message : 'Something went wrong. Please try again.');

const STEPS = ['Your code', 'Confirm email'];

/**
 * There is no open registration. A student enters with the code they were
 * given (by an ADA employee, or by Admin & HR after the college letter arrived),
 * proves their email, and lands on their application. Returning students use
 * the same code and email.
 */
export const LoginPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<1 | 2>(1);
  const [code, setCode] = useState(() => new URLSearchParams(window.location.search).get('code')?.trim().toUpperCase() ?? '');
  const [referral, setReferral] = useState<ReferralPreview | null>(null);
  const [referralToken, setReferralToken] = useState('');
  const [email, setEmail] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const redeem = useMutation({
    mutationFn: () => api<{ referral: ReferralPreview; referralToken: string }>('/api/public/auth/redeem', { method: 'POST', body: JSON.stringify({ code }) }),
    onSuccess: (data) => {
      setReferral(data.referral);
      setReferralToken(data.referralToken);
      setError(null);
      setStep(2);
    },
    onError: (e) => setError(errorText(e)),
  });

  const requestOtp = useMutation({
    mutationFn: () =>
      api<{ challengeId: string; devCode?: string }>('/api/public/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ referralToken, email: email.trim().toLowerCase() }),
      }),
    onSuccess: (data) => {
      setChallengeId(data.challengeId);
      setDevOtp(data.devCode ?? null);
      setOtp('');
      setError(null);
    },
    onError: (e) => setError(errorText(e)),
  });

  const verifyOtp = useMutation({
    mutationFn: () => api('/api/public/auth/otp/verify', { method: 'POST', body: JSON.stringify({ challengeId, code: otp }) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['application'] });
      navigate('/application');
    },
    onError: (e) => setError(errorText(e)),
  });

  return (
    <PublicShell width="max-w-6xl">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section>
          <h1 className="text-3xl font-bold tracking-tight">Open your application</h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-ink-soft">
            Enter the code you were given, then confirm your email address. Use the same code and email to come back later, to track your application, accept an offer or download your certificate.
          </p>

          <div className="card card-pad mt-8 max-w-xl">
            <ol className="mb-6 flex gap-6 border-b border-rule-soft pb-4 text-sm" aria-label="Steps">
              {STEPS.map((label, i) => (
                <li key={label} className={`flex items-center gap-2 ${i + 1 === step ? 'font-semibold text-ink' : i + 1 < step ? 'text-ink-soft' : 'text-muted'}`} aria-current={i + 1 === step ? 'step' : undefined}>
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${i + 1 <= step ? 'bg-ada text-white' : 'bg-slate-100 text-muted'}`}>{i + 1 < step ? '✓' : i + 1}</span>
                  {label}
                </li>
              ))}
            </ol>

            {step === 1 && (
              <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); redeem.mutate(); }}>
                <Field label="Your code" htmlFor="code" hint="Printed on your invitation, for example ADA-26-ABCD-EFGH. Upper or lower case both work.">
                  <input id="code" className="field mono tracking-wider" placeholder="ADA-26-XXXX-XXXX" autoComplete="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required />
                </Field>
                <button className="btn btn-block" type="submit" disabled={redeem.isPending || !code.trim()}>
                  {redeem.isPending ? 'Checking code…' : 'Continue'}
                </button>
              </form>
            )}

            {step === 2 && referral && (
              <div className="space-y-5">
                <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm">
                  <p className="font-semibold text-emerald-900">Code accepted</p>
                  <p className="mt-1 text-ink-soft">
                    {referral.level === 'UG' ? 'Undergraduate' : 'Postgraduate'} internship, {referral.intakeYear} · {referral.labName}
                    <br />
                    {referral.sponsorName}
                  </p>
                </div>

                {!challengeId ? (
                  <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); requestOtp.mutate(); }}>
                    <Field label="Your email address" htmlFor="email" hint="We send a six-digit code here. The first email confirmed becomes the only one that can use this code.">
                      <input id="email" className="field" type="email" autoComplete="email" placeholder="name@college.edu.in" value={email} onChange={(e) => setEmail(e.target.value)} required />
                    </Field>
                    <button className="btn btn-block" type="submit" disabled={requestOtp.isPending}>
                      {requestOtp.isPending ? 'Sending code…' : 'Send me a code'}
                    </button>
                  </form>
                ) : (
                  <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); verifyOtp.mutate(); }}>
                    <Field label={`Code sent to ${email}`} htmlFor="otp" hint="It is valid for 10 minutes. Check your spam folder if it has not arrived.">
                      <input id="otp" className="field mono text-center text-xl tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} required autoFocus />
                    </Field>
                    <button className="btn btn-block" type="submit" disabled={verifyOtp.isPending || otp.length !== 6}>
                      {verifyOtp.isPending ? 'Verifying…' : 'Open my application'}
                    </button>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="btn-ghost btn-sm" onClick={() => requestOtp.mutate()} disabled={requestOtp.isPending}>
                        {requestOtp.isPending ? 'Sending…' : 'Send a new code'}
                      </button>
                      <button type="button" className="btn-ghost btn-sm" onClick={() => { setChallengeId(''); setDevOtp(null); setOtp(''); setError(null); }}>
                        Use a different email
                      </button>
                    </div>
                    {devOtp && (
                      <div className="flex items-center justify-between rounded-md border border-dashed border-amber-400 bg-amber-50 px-3 py-2 text-xs">
                        <span>
                          Test system only. Code: <strong className="mono">{devOtp}</strong>
                        </span>
                        <button type="button" className="btn-ghost btn-sm" onClick={() => setOtp(devOtp)}>
                          Fill in
                        </button>
                      </div>
                    )}
                  </form>
                )}

                <button type="button" className="btn-ghost btn-sm" onClick={() => { setStep(1); setReferral(null); setChallengeId(''); setDevOtp(null); setError(null); }}>
                  Use a different code
                </button>
              </div>
            )}

            {error && (
              <div className="mt-5">
                <ErrorNote>{error}</ErrorNote>
              </div>
            )}
          </div>
        </section>

        <aside className="space-y-5 self-start">
          <div className="card card-pad">
            <h2 className="section-title">Don’t have a code?</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Ask your college Principal or Head of Department to send a recommendation letter to the Director (Admin &amp; HR), ADA, P.B. No. 1718, Vimanapura Post, Bengaluru 560017, at least a month before the start date. When it is received, ADA emails you a code. An ADA employee may also refer you directly.
            </p>
            <Link to="/guidelines" className="btn-ghost btn-sm mt-3 -ml-2">
              Read the guidelines
            </Link>
          </div>
          <div className="card card-pad">
            <h2 className="section-title">Before you start</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-ink-soft">
              <li>Undergraduate: 12–20 weeks. Postgraduate: 6–12 months.</li>
              <li>Indian citizens only. No stipend is paid.</li>
              <li>Keep scans ready: college recommendation letter (PDF), marksheet (PDF), Aadhaar card copy (PDF), college ID card (PDF), and passport photo (JPG).</li>
              <li>Only the first two and last four digits of your Aadhaar are collected and stored.</li>
            </ul>
          </div>
        </aside>
      </div>
    </PublicShell>
  );
};
