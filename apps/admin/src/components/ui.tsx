import type { ReactNode } from 'react';

type Tone = 'spark' | 'info' | 'warning' | 'success' | 'danger' | 'neutral';

const TONE: Record<Tone, string> = {
  spark: 'bg-spark-soft text-spark border-spark-soft',
  info: 'text-info border-info/40',
  warning: 'text-warning border-warning/40',
  success: 'text-success border-success/40',
  danger: 'text-danger border-danger/40',
  neutral: 'text-ink-muted border-line',
};

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${TONE[tone]}`}>
      {label}
    </span>
  );
}

export function PageHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl bg-surface p-5 ${className}`}>{children}</section>;
}

export function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: 'spark' | 'warning' }) {
  return (
    <div className="rounded-2xl bg-surface p-5">
      <div className="text-sm text-ink-muted">{label}</div>
      <div className={`tabular mt-1 text-3xl font-extrabold ${tone === 'spark' ? 'text-spark' : tone === 'warning' ? 'text-warning' : ''}`}>
        {value}
      </div>
      {hint && <div className="mt-1 text-xs text-ink-faint">{hint}</div>}
    </div>
  );
}

/** Horizontal scroll container so wide tables never push the page sideways. */
export function TableWrap({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line">
      <table className="w-full min-w-[720px] border-collapse text-left text-sm">{children}</table>
    </div>
  );
}

export const th = 'sticky top-0 bg-surface px-4 py-3 text-xs font-semibold uppercase tracking-wide text-ink-muted';
export const td = 'border-t border-line px-4 py-3 align-middle';

export function Empty({ title, body }: { title: string; body?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      <div className="font-semibold">{title}</div>
      {body && <div className="mt-1 text-sm text-ink-muted">{body}</div>}
    </div>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  return (
    <div role="alert" className="rounded-2xl bg-surface px-5 py-4 text-sm text-danger">
      {error instanceof Error ? error.message : 'Something went wrong'}
    </div>
  );
}

export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-xl bg-surface" />
      ))}
    </div>
  );
}
