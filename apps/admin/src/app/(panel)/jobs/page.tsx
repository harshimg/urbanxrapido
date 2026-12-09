import { Suspense } from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import type { JobStatus } from '@uxr/shared/types';
import { AutoRefresh } from '@/components/auto-refresh';
import { JobsTable } from '@/components/jobs-table';
import { ErrorNote, PageHeader, Skeleton } from '@/components/ui';
import { load } from '@/lib/api';
import type { AdminJob } from '@/lib/types';

export const metadata: Metadata = { title: 'Jobs' };

const TABS: { status: JobStatus | 'all'; label: string }[] = [
  { status: 'all', label: 'All' },
  { status: 'searching', label: 'Searching' },
  { status: 'no_provider', label: 'No pro found' },
  { status: 'assigned', label: 'Assigned' },
  { status: 'in_progress', label: 'In progress' },
  { status: 'completed', label: 'Completed' },
  { status: 'cancelled', label: 'Cancelled' },
];

export default function JobsPage({ searchParams }: PageProps<'/jobs'>) {
  return (
    <>
      <PageHeader title="Jobs" subtitle="Latest 100 bookings. Open one to see how dispatch played out." right={<AutoRefresh seconds={10} />} />
      <Suspense fallback={<Skeleton rows={6} />}>
        <JobsView searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function JobsView({ searchParams }: { searchParams: PageProps<'/jobs'>['searchParams'] }) {
  const raw = (await searchParams).status;
  const current = TABS.find((t) => t.status === raw)?.status ?? 'all';
  const r = await load<AdminJob[]>(current === 'all' ? '/admin/jobs' : `/admin/jobs?status=${current}`);
  if (!r.ok) return <ErrorNote error={r.error} />;
  const jobs = r.data;
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2" role="tablist">
        {TABS.map((t) => (
          <Link
            key={t.status}
            href={t.status === 'all' ? '/jobs' : `/jobs?status=${t.status}`}
            role="tab"
            aria-selected={t.status === current}
            className={`rounded-full border px-4 py-2 text-sm font-semibold ${
              t.status === current ? 'border-ink bg-ink text-on-ink' : 'border-line text-ink-muted hover:text-ink'
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>
      <JobsTable jobs={jobs} />
    </>
  );
}
