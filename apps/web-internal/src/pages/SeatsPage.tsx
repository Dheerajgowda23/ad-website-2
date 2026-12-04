import { useQuery } from '@tanstack/react-query';
import { api } from '../api.js';
import { EmptyRow, ErrorNote, PageHeader } from '../ui.js';

interface Ledger {
  summary: Record<'ug' | 'pg', { capacity: number; occupied: number; reserved: number; available: number }>;
  directorates: { code: string; name: string; ugCap: number; pgCap: number; ugUsed: number; pgUsed: number }[];
}

/** One stacked bar: occupied (solid) + reserved (hatched) against capacity. */
const SeatBar = ({ title, data }: { title: string; data: Ledger['summary']['ug'] }) => {
  const pct = (n: number) => (data.capacity ? Math.min(100, (n / data.capacity) * 100) : 0);
  return (
    <section className="card card-pad">
      <div className="flex items-baseline justify-between">
        <h2 className="section-title">{title}</h2>
        <span className="text-sm text-muted">
          <span className="num text-2xl font-semibold text-ink">{data.available}</span> of {data.capacity} available
        </span>
      </div>
      <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${data.occupied} occupied, ${data.reserved} reserved, ${data.available} available of ${data.capacity}`}>
        <span className="h-full bg-ada" style={{ width: `${pct(data.occupied)}%` }} />
        <span className="h-full bg-ada/35" style={{ width: `${pct(data.reserved)}%` }} />
      </div>
      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm bg-ada" aria-hidden="true" />
          <dt className="text-muted">Occupied</dt>
          <dd className="num font-semibold">{data.occupied}</dd>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm bg-ada/35" aria-hidden="true" />
          <dt className="text-muted">Reserved by offers</dt>
          <dd className="num font-semibold">{data.reserved}</dd>
        </div>
      </dl>
    </section>
  );
};

export const SeatsPage = () => {
  const ledger = useQuery<Ledger>({ queryKey: ['seatLedger'], queryFn: () => api('/api/staff/casework/seats/ledger') });
  return (
    <>
      <PageHeader
        title="Seat position"
        description="ADA can host at most 50 undergraduate and 25 postgraduate trainees at any time. Occupied seats are trainees who have accepted; reserved seats are offers not yet accepted."
      />
      <ErrorNote error={ledger.error} />
      {ledger.data && (
        <div className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            <SeatBar title="Undergraduate (UG)" data={ledger.data.summary.ug} />
            <SeatBar title="Postgraduate (PG)" data={ledger.data.summary.pg} />
          </div>
          <section className="card overflow-x-auto">
            <h2 className="section-title px-5 pt-4 pb-3">By directorate</h2>
            <table className="table">
              <thead>
                <tr>
                  <th>Directorate</th>
                  <th className="text-right">UG in use</th>
                  <th className="text-right">UG allotted</th>
                  <th className="text-right">PG in use</th>
                  <th className="text-right">PG allotted</th>
                </tr>
              </thead>
              <tbody>
                {ledger.data.directorates.length === 0 && (
                  <EmptyRow colSpan={5}>No directorates set up yet. Add them from Appendix ‘A’ of the guidelines.</EmptyRow>
                )}
                {ledger.data.directorates.map((d) => (
                  <tr key={d.code}>
                    <td>
                      {d.name} <span className="text-xs text-muted">({d.code})</span>
                    </td>
                    <td className={`num text-right ${d.ugUsed > d.ugCap ? 'font-semibold text-red-700' : ''}`}>{d.ugUsed}</td>
                    <td className="num text-right">{d.ugCap}</td>
                    <td className={`num text-right ${d.pgUsed > d.pgCap ? 'font-semibold text-red-700' : ''}`}>{d.pgUsed}</td>
                    <td className="num text-right">{d.pgCap}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </>
  );
};
