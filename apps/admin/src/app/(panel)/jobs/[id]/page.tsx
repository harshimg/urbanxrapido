import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Badge, Card, ErrorNote, Skeleton, TableWrap, td, th } from '@/components/ui';
import { ApiError, load } from '@/lib/api';
import { EVENT_LABEL, JOB_STATUS, OFFER_STATUS, dateTime, rupees, time } from '@/lib/format';
import type { JobDetail } from '@/lib/types';

export const metadata: Metadata = { title: 'Job' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function JobPage({ params }: PageProps<'/jobs/[id]'>) {
  return (
    <>
      <Link href="/jobs" className="mb-4 inline-block text-sm font-semibold text-ink-muted hover:text-ink">
        ← All jobs
      </Link>
      <Suspense fallback={<Skeleton rows={6} />}>
        <JobView params={params} />
      </Suspense>
    </>
  );
}

async function JobView({ params }: { params: PageProps<'/jobs/[id]'>['params'] }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const r = await load<JobDetail>(`/admin/jobs/${id}`);
  if (!r.ok) {
    if (r.error instanceof ApiError && r.error.status === 404) notFound();
    return <ErrorNote error={r.error} />;
  }
  const job = r.data;

  const s = JOB_STATUS[job.status];
  const rounds = [...new Set(job.offers.map((o) => o.round))];
  const matchSec = job.assignedAt ? Math.round((Date.parse(job.assignedAt) - Date.parse(job.createdAt)) / 1000) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge label={s.label} tone={s.tone} />
            <Badge label={job.mode === 'instant' ? 'Instant' : 'Scheduled'} tone={job.mode === 'instant' ? 'spark' : 'neutral'} />
          </div>
          <h1 className="text-2xl font-bold">{job.service.name}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {job.category.name} · {job.area} · booked {dateTime(job.createdAt)}
          </p>
        </div>
        <div className="text-right">
          <div className="tabular text-3xl font-extrabold">{rupees(job.totalPaise)}</div>
          <div className="text-xs text-ink-muted">{matchSec != null ? `matched in ${matchSec}s` : 'not matched yet'}</div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Customer</div>
          <div className="mt-1 font-semibold">{job.customer.name ?? '—'}</div>
          <div className="mt-1 text-sm text-ink-muted">{job.address}</div>
        </Card>
        <Card>
          <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Pro</div>
          <div className="mt-1 font-semibold">{job.provider?.name ?? 'Not assigned'}</div>
          {job.provider?.rating && <div className="mt-1 text-sm text-ink-muted">{job.provider.rating} ★</div>}
        </Card>
        <Card>
          <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Price</div>
          <dl className="mt-1 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
            <dt className="text-ink-muted">{job.service.pricingModel === 'fixed' ? 'Fixed price' : 'Visit fee'}</dt>
            <dd className="tabular text-right">{rupees(job.basePricePaise)}</dd>
            {job.boostPaise > 0 && (
              <>
                <dt className="text-ink-muted">Boost</dt>
                <dd className="tabular text-right">{rupees(job.boostPaise)}</dd>
              </>
            )}
            {job.quote && (
              <>
                <dt className="text-ink-muted">Quote ({job.quote.decision ?? 'pending'})</dt>
                <dd className={`tabular text-right ${job.quote.decision === 'declined' ? 'line-through text-ink-faint' : ''}`}>
                  {rupees(job.quote.totalPaise)}
                </dd>
              </>
            )}
          </dl>
          {job.cancelReason && <p className="mt-2 text-sm text-danger">Cancelled: {job.cancelReason}</p>}
        </Card>
      </div>

      <section>
        <h2 className="mb-1 text-lg font-bold">Dispatch</h2>
        <p className="mb-3 text-sm text-ink-muted">
          Every pro this job was offered to, round by round. Score = 50% distance, 25% rating, 25% time since last job.
        </p>
        {job.offers.length === 0 ? (
          <Card>
            <p className="text-sm text-ink-muted">No offers were sent: no qualified pro was online within range.</p>
          </Card>
        ) : (
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Round · wave</th>
                <th className={th}>Pro</th>
                <th className={`${th} text-right`}>Distance</th>
                <th className={`${th} text-right`}>Score</th>
                <th className={th}>Result</th>
                <th className={th}>Offered</th>
                <th className={`${th} text-right`}>Answered in</th>
              </tr>
            </thead>
            <tbody>
              {job.offers.map((o) => {
                const os = OFFER_STATUS[o.status] ?? { label: o.status, tone: 'neutral' as const };
                const answered = o.respondedAt ? Math.round((Date.parse(o.respondedAt) - Date.parse(o.createdAt)) / 100) / 10 : null;
                return (
                  <tr key={o.id}>
                    <td className={`${td} tabular`}>
                      {rounds.length > 1 ? `R${o.round} · ` : ''}Wave {o.wave}
                    </td>
                    <td className={`${td} font-semibold`}>{o.providerName ?? '—'}</td>
                    <td className={`${td} tabular text-right`}>{(o.distanceM / 1000).toFixed(1)} km</td>
                    <td className={`${td} tabular text-right`}>{o.score.toFixed(2)}</td>
                    <td className={td}>
                      <Badge label={os.label} tone={os.tone} />
                    </td>
                    <td className={`${td} tabular whitespace-nowrap text-ink-muted`}>{time(o.createdAt)}</td>
                    <td className={`${td} tabular text-right text-ink-muted`}>{answered != null ? `${answered}s` : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        )}
      </section>

      {job.quote && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Quote</h2>
          <Card>
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
              {job.quote.items.map((i) => (
                <div key={i.label} className="contents">
                  <dt>{i.label}</dt>
                  <dd className="tabular text-right">{rupees(i.amountPaise)}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-lg font-bold">Timeline</h2>
        <ol className="relative ml-2 border-l border-line">
          {job.events.map((e, i) => (
            <li key={i} className="mb-4 ml-5">
              <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-ink" aria-hidden />
              <div className="text-sm font-semibold">{EVENT_LABEL[e.type] ?? e.type}</div>
              <div className="tabular text-xs text-ink-muted">
                {time(e.created_at)}
                {e.type === 'wave_started' && ` · wave ${e.payload.wave}, ${e.payload.radiusKm} km, ${e.payload.offered} pro(s)`}
                {e.type === 'wave_empty' && ` · wave ${e.payload.wave}, ${e.payload.radiusKm} km`}
                {e.type === 'boosted' && ` · +${rupees(Number(e.payload.amountPaise))}`}
                {e.type === 'quote_sent' && ` · ${rupees(Number(e.payload.totalPaise))}`}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
