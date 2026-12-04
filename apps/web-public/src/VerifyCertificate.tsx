import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from './api.js';
import { ErrorNote, Facts, Field, PublicShell, formatDate } from './ui.js';

interface CertificateResult {
  valid: boolean;
  serialNo: string;
  issuedAt: string;
  traineeName: string;
  degree: string | null;
  discipline: string | null;
  topic: string | null;
  lab: string;
  startDate: string | null;
  endDate: string | null;
}

/** For colleges and employers: is this ADA training certificate genuine? */
export const VerifyCertificatePage = () => {
  const [params] = useSearchParams();
  const initial = params.get('serial')?.trim() ?? '';
  const [serial, setSerial] = useState(initial);
  const [search, setSearch] = useState(initial);

  const cert = useQuery<CertificateResult>({
    queryKey: ['verifyCertificate', search],
    queryFn: () => api(`/api/public/info/certificates/verify/${encodeURIComponent(search)}`),
    enabled: Boolean(search),
    retry: false,
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (serial.trim()) setSearch(serial.trim().toUpperCase());
  };

  const notFound = cert.error instanceof ApiError && cert.error.status === 404;

  return (
    <PublicShell width="max-w-2xl">
      <h1 className="text-3xl font-bold tracking-tight">Verify a certificate</h1>
      <p className="mt-2 text-[15px] text-ink-soft">
        Enter the serial number printed on an ADA training certificate, or scan its QR code, to confirm it was issued by ADA.
      </p>

      <form onSubmit={submit} className="card card-pad mt-6 flex flex-wrap items-end gap-4">
        <Field label="Certificate serial number" htmlFor="serial" hint="For example ADA/CERT/2026/0001" className="min-w-64 flex-1">
          <input id="serial" className="field mono" value={serial} onChange={(e) => setSerial(e.target.value.toUpperCase())} required autoComplete="off" spellCheck={false} />
        </Field>
        <button type="submit" className="btn mb-5" disabled={cert.isFetching}>
          {cert.isFetching ? 'Checking…' : 'Verify'}
        </button>
      </form>

      <div className="mt-6" aria-live="polite">
        {cert.isError && (
          <ErrorNote>
            {notFound
              ? 'No valid ADA certificate has this serial number. Check it against the certificate; if it is correct, the certificate is not genuine or has been withdrawn.'
              : (cert.error as Error).message}
          </ErrorNote>
        )}
        {cert.data && (
          <section className="rounded-lg border border-emerald-300 bg-white">
            <div className="flex items-center gap-3 border-b border-emerald-200 bg-emerald-50 px-6 py-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white" aria-hidden="true">
                ✓
              </span>
              <div>
                <h2 className="font-semibold text-emerald-900">Genuine ADA certificate</h2>
                <p className="mono text-sm text-emerald-800">{cert.data.serialNo}</p>
              </div>
            </div>
            <div className="p-6">
              <Facts
                items={[
                  ['Awarded to', cert.data.traineeName],
                  ['Course', [cert.data.degree, cert.data.discipline].filter(Boolean).join(', ')],
                  ['Project', cert.data.topic],
                  ['Period', cert.data.startDate ? `${formatDate(cert.data.startDate)} to ${formatDate(cert.data.endDate)}` : null],
                  ['Issued', formatDate(cert.data.issuedAt)],
                  ['Issued by', 'Aeronautical Development Agency, Bengaluru'],
                ]}
              />
            </div>
          </section>
        )}
      </div>
    </PublicShell>
  );
};
