import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import type { ApplicationStatus } from '@ada/shared';
import { api, ApiError } from './api.js';
import { DateField, ErrorNote, Facts, Field, PublicShell, RouteBar, StatusBadge, formatDate, todayIso } from './ui.js';

interface StatusResult {
  applicationNo: string;
  candidateName: string;
  lab: string;
  level: string;
  status: ApplicationStatus;
  submittedAt: string | null;
}

/** Anyone with the application number and date of birth can see where it stands. */
export const StatusCheckPage = () => {
  const [appNo, setAppNo] = useState('');
  const [dob, setDob] = useState('');
  const [dobError, setDobError] = useState<string | null>(null);
  const [query, setQuery] = useState<{ appNo: string; dob: string } | null>(null);

  const result = useQuery<StatusResult>({
    queryKey: ['statusCheck', query],
    queryFn: () => api(`/api/public/info/status-check?applicationNo=${encodeURIComponent(query!.appNo)}&dob=${encodeURIComponent(query!.dob)}`),
    enabled: Boolean(query),
    retry: false,
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!dob) {
      setDobError('Enter the date of birth as DD / MM / YYYY, or pick it from the calendar.');
      return;
    }
    if (appNo.trim()) setQuery({ appNo: appNo.trim().toUpperCase(), dob });
  };

  const notFound = result.error instanceof ApiError && result.error.code === 'APPLICATION_NOT_FOUND';

  return (
    <PublicShell width="max-w-2xl">
      <h1 className="text-3xl font-bold tracking-tight">Track an application</h1>
      <p className="mt-2 text-[15px] text-ink-soft">Enter the application number you received on submission and the date of birth given in the form.</p>

      <form onSubmit={submit} className="card card-pad mt-6 grid gap-5 sm:grid-cols-[1fr_17rem]">
        <Field label="Application number" htmlFor="appNo" hint="For example ADA/INT/R/2026/0001">
          <input id="appNo" className="field mono" value={appNo} onChange={(e) => setAppNo(e.target.value.toUpperCase())} required autoComplete="off" spellCheck={false} />
        </Field>
        <Field label="Date of birth" htmlFor="dob" hint="DD / MM / YYYY">
          <DateField id="dob" value={dob} max={todayIso()} invalid={Boolean(dobError)} onChange={(v) => { setDob(v); setDobError(null); }} />
        </Field>
        {dobError && <p role="alert" className="text-xs text-red-700">{dobError}</p>}
        <div className="sm:col-span-2">
          <button type="submit" className="btn" disabled={result.isFetching}>
            {result.isFetching ? 'Looking up…' : 'Check status'}
          </button>
        </div>
      </form>

      <div className="mt-6">
        {result.isError && (
          <ErrorNote>
            {notFound
              ? 'No application matches that number and date of birth. Check the number exactly as it appears on your confirmation, and the date of birth you entered in the form.'
              : (result.error as Error).message}
          </ErrorNote>
        )}
        {notFound && (
          <p className="mt-3 text-sm text-muted">
            Not submitted yet? <Link to="/login" className="text-ada underline">Open your application</Link> with your code and email.
          </p>
        )}
        {result.data && (
          <section className="card card-pad space-y-6" aria-live="polite">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="mono text-sm text-muted">{result.data.applicationNo}</p>
                <h2 className="mt-0.5 text-xl font-semibold">{result.data.candidateName}</h2>
              </div>
              <StatusBadge status={result.data.status} />
            </div>
            <RouteBar status={result.data.status} />
            <Facts
              items={[
                ['Level', result.data.level === 'UG' ? 'Undergraduate' : 'Postgraduate'],
                ['Submitted', formatDate(result.data.submittedAt)],
              ]}
            />
            <p className="text-sm text-muted">
              For details, documents or to respond to an offer, <Link to="/login" className="text-ada underline">sign in to your application</Link>.
            </p>
          </section>
        )}
      </div>
    </PublicShell>
  );
};
