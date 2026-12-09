import { Suspense } from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { AutoRefresh } from '@/components/auto-refresh';
import { JobsTable } from '@/components/jobs-table';
import { Card, ErrorNote, PageHeader, Skeleton, Stat } from '@/components/ui';
import { load } from '@/lib/api';
import { seconds } from '@/lib/format';
import type { AdminJob, ProviderRow, Stats } from '@/lib/types';

export const metadata: Metadata = { title: 'Dashboard' };

export default function Dashboard() {
  return (
    <>
      <PageHeader title="Dashboard" subtitle="How the marketplace is doing right now." right={<AutoRefresh seconds={10} />} />
      <Suspense fallback={<Skeleton rows={2} />}>
        <StatsGrid />
      </Suspense>
      <div className="mt-8 grid gap-8 lg:grid-cols-[2fr_1fr]">
        <div className="min-w-0">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold">Latest jobs</h2>
            <Link href="/jobs" className="text-sm font-semibold text-ink-muted hover:text-ink">
              All jobs →
            </Link>
          </div>
          <Suspense fallback={<Skeleton />}>
            <LatestJobs />
          </Suspense>
        </div>
        <div className="min-w-0">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold">Waiting for verification</h2>
            <Link href="/providers?status=pending_kyc" className="text-sm font-semibold text-ink-muted hover:text-ink">
              Review →
            </Link>
          </div>
          <Suspense fallback={<Skeleton rows={3} />}>
            <PendingKyc />
          </Suspense>
        </div>
      </div>
    </>
  );
}

async function StatsGrid() {
  const r = await load<Stats>('/admin/stats');
  if (!r.ok) return <ErrorNote error={r.error} />;
  const s = r.data;
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Stat label="Live jobs" value={String(s.liveJobs)} hint="searching or in progress" tone={s.liveJobs ? 'spark' : undefined} />
      <Stat label="Pros online" value={String(s.onlineProviders)} hint="approved and available" />
      <Stat label="Jobs today" value={String(s.jobsToday)} hint="since midnight IST" />
      <Stat label="Pending KYC" value={String(s.pendingKyc)} hint="new pros to verify" tone={s.pendingKyc ? 'warning' : undefined} />
      <Stat label="Avg. time to match" value={seconds(s.avgMatchSec)} hint="booking → pro accepts, 7 days" />
      <Stat label="Offer acceptance" value={s.acceptRatePct == null ? '—' : `${s.acceptRatePct}%`} hint="answered offers accepted, 7 days" />
      <Stat
        label="No pro found"
        value={s.noProviderPct == null ? '—' : `${s.noProviderPct}%`}
        hint="bookings that ran out of rounds, 7 days"
        tone={s.noProviderPct && s.noProviderPct > 20 ? 'warning' : undefined}
      />
    </div>
  );
}

async function LatestJobs() {
  const r = await load<AdminJob[]>('/admin/jobs');
  if (!r.ok) return <ErrorNote error={r.error} />;
  return <JobsTable jobs={r.data.slice(0, 8)} compact />;
}

async function PendingKyc() {
  const r = await load<ProviderRow[]>('/admin/providers?status=pending_kyc');
  if (!r.ok) return <ErrorNote error={r.error} />;
  const pros = r.data;
  if (!pros.length) {
    return (
      <Card>
        <p className="text-sm text-ink-muted">Nobody waiting. New pro sign-ups appear here.</p>
      </Card>
    );
  }
  return (
    <Card className="flex flex-col gap-3">
      {pros.slice(0, 5).map((p) => (
        <Link key={p.id} href="/providers?status=pending_kyc" className="flex items-center justify-between gap-3 rounded-xl bg-paper px-4 py-3 hover:opacity-90">
          <div className="min-w-0">
            <div className="truncate font-semibold">{p.name ?? p.phone}</div>
            <div className="truncate text-xs text-ink-muted">{p.skills.join(', ')}</div>
          </div>
          <span className="text-sm font-semibold">Review</span>
        </Link>
      ))}
    </Card>
  );
}
