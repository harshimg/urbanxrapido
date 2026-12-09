import Link from 'next/link';
import { JOB_STATUS, dateTime, rupees } from '@/lib/format';
import type { AdminJob } from '@/lib/types';
import { Badge, Empty, TableWrap, td, th } from './ui';

export function JobsTable({ jobs, compact }: { jobs: AdminJob[]; compact?: boolean }) {
  if (!jobs.length) return <Empty title="No jobs here" body="Bookings from the customer app show up here." />;
  return (
    <TableWrap>
      <thead>
        <tr>
          <th className={th}>Service</th>
          <th className={th}>Status</th>
          {!compact && <th className={th}>Customer</th>}
          <th className={th}>Pro</th>
          {!compact && <th className={th}>Area</th>}
          <th className={`${th} text-right`}>Total</th>
          <th className={th}>Booked</th>
        </tr>
      </thead>
      <tbody>
        {jobs.map((j) => {
          const s = JOB_STATUS[j.status];
          return (
            <tr key={j.id} className="hover:bg-surface/60">
              <td className={td}>
                <Link href={`/jobs/${j.id}`} className="font-semibold hover:underline">
                  {j.service.name}
                </Link>
                <div className="text-xs text-ink-muted">
                  {j.mode === 'instant' ? 'Instant' : 'Scheduled'} · {j.category.name}
                </div>
              </td>
              <td className={td}>
                <Badge label={s.label} tone={s.tone} />
              </td>
              {!compact && <td className={td}>{j.customer.name ?? '—'}</td>}
              <td className={td}>{j.provider?.name ?? <span className="text-ink-faint">—</span>}</td>
              {!compact && <td className={td}>{j.area}</td>}
              <td className={`${td} tabular text-right font-semibold`}>{rupees(j.totalPaise)}</td>
              <td className={`${td} whitespace-nowrap text-ink-muted`}>{dateTime(j.createdAt)}</td>
            </tr>
          );
        })}
      </tbody>
    </TableWrap>
  );
}
