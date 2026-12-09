import { Suspense } from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import type { ProviderStatus } from '@uxr/shared/types';
import { Badge, Empty, ErrorNote, PageHeader, Skeleton, TableWrap, td, th } from '@/components/ui';
import { load } from '@/lib/api';
import { PROVIDER_STATUS, dateTime } from '@/lib/format';
import type { ProviderRow } from '@/lib/types';
import { setProviderStatus } from '../actions';

export const metadata: Metadata = { title: 'Providers' };

const TABS: { status: ProviderStatus | 'all'; label: string }[] = [
  { status: 'pending_kyc', label: 'Pending KYC' },
  { status: 'approved', label: 'Approved' },
  { status: 'rejected', label: 'Rejected' },
  { status: 'suspended', label: 'Suspended' },
  { status: 'all', label: 'All' },
];

export default function ProvidersPage({ searchParams }: PageProps<'/providers'>) {
  return (
    <>
      <PageHeader title="Providers" subtitle="Verify new pros before they can go online, and manage existing ones." />
      <Suspense fallback={<Skeleton />}>
        <ProvidersView searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ProvidersView({ searchParams }: { searchParams: PageProps<'/providers'>['searchParams'] }) {
  const raw = (await searchParams).status;
  const current = TABS.find((t) => t.status === raw)?.status ?? 'pending_kyc';

  const r = await load<ProviderRow[]>(current === 'all' ? '/admin/providers' : `/admin/providers?status=${current}`);
  if (!r.ok) return <ErrorNote error={r.error} />;
  const rows = r.data;

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2" role="tablist">
        {TABS.map((t) => (
          <Link
            key={t.status}
            href={`/providers?status=${t.status}`}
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

      {rows.length === 0 ? (
        <Empty
          title={current === 'pending_kyc' ? 'No one waiting for verification' : 'No providers here'}
          body={current === 'pending_kyc' ? 'Pros who sign up in the provider app appear here.' : undefined}
        />
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Pro</th>
              <th className={th}>Services</th>
              <th className={th}>ID number</th>
              <th className={th}>Status</th>
              <th className={th}>Rating</th>
              <th className={th}>Joined</th>
              <th className={`${th} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const s = PROVIDER_STATUS[p.status];
              return (
                <tr key={p.id}>
                  <td className={td}>
                    <div className="font-semibold">{p.name ?? 'No name'}</div>
                    <div className="tabular text-xs text-ink-muted">{p.phone}</div>
                  </td>
                  <td className={`${td} max-w-[220px]`}>
                    <div className="text-sm">{p.skills.join(', ') || '—'}</div>
                  </td>
                  <td className={`${td} tabular`}>{p.idDocNumber ?? '—'}</td>
                  <td className={td}>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge label={s.label} tone={s.tone} />
                      {p.isOnline && <Badge label="Online" tone="success" />}
                    </div>
                  </td>
                  <td className={`${td} tabular`}>{p.rating ? `${p.rating} ★` : '—'}</td>
                  <td className={`${td} whitespace-nowrap text-ink-muted`}>{dateTime(p.createdAt)}</td>
                  <td className={`${td} text-right`}>
                    <Actions provider={p} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      )}
    </>
  );
}

function Actions({ provider }: { provider: ProviderRow }) {
  const btn = 'rounded-full px-4 py-1.5 text-sm font-semibold cursor-pointer';
  const options: { action: 'approve' | 'reject' | 'suspend'; label: string; cls: string }[] = [];
  if (provider.status !== 'approved') options.push({ action: 'approve', label: 'Approve', cls: `${btn} bg-ink text-on-ink` });
  if (provider.status === 'pending_kyc') options.push({ action: 'reject', label: 'Reject', cls: `${btn} border border-danger text-danger` });
  if (provider.status === 'approved') options.push({ action: 'suspend', label: 'Suspend', cls: `${btn} border border-line text-ink-muted` });
  return (
    <div className="flex justify-end gap-2">
      {options.map((o) => (
        <form key={o.action} action={setProviderStatus}>
          <input type="hidden" name="id" value={provider.id} />
          <input type="hidden" name="action" value={o.action} />
          <button className={o.cls} aria-label={`${o.label} ${provider.name ?? provider.phone}`}>
            {o.label}
          </button>
        </form>
      ))}
    </div>
  );
}
