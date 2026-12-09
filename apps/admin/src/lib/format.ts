import type { JobStatus, ProviderStatus } from '@uxr/shared/types';

export function rupees(paise: number | null | undefined): string {
  if (paise == null) return '—';
  const r = paise / 100;
  return `₹${r.toLocaleString('en-IN', { maximumFractionDigits: r % 1 ? 2 : 0 })}`;
}

const IST: Intl.DateTimeFormatOptions = { timeZone: 'Asia/Kolkata' };

export function dateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', { ...IST, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

export function time(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-IN', { ...IST, hour: 'numeric', minute: '2-digit', second: '2-digit' });
}

export function seconds(n: number | null | undefined): string {
  if (n == null) return '—';
  if (n < 60) return `${n}s`;
  return `${Math.floor(n / 60)}m ${n % 60}s`;
}

type Tone = 'spark' | 'info' | 'warning' | 'success' | 'danger' | 'neutral';

export const JOB_STATUS: Record<JobStatus, { label: string; tone: Tone }> = {
  searching: { label: 'Searching', tone: 'spark' },
  no_provider: { label: 'No pro found', tone: 'warning' },
  assigned: { label: 'Assigned', tone: 'info' },
  en_route: { label: 'On the way', tone: 'info' },
  arrived: { label: 'Arrived', tone: 'info' },
  in_progress: { label: 'In progress', tone: 'warning' },
  quote_pending: { label: 'Quote pending', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
};

export const PROVIDER_STATUS: Record<ProviderStatus, { label: string; tone: Tone }> = {
  pending_kyc: { label: 'Pending KYC', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
  suspended: { label: 'Suspended', tone: 'neutral' },
};

export const OFFER_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: 'Open', tone: 'spark' },
  accepted: { label: 'Accepted', tone: 'success' },
  skipped: { label: 'Skipped', tone: 'neutral' },
  expired: { label: 'Expired', tone: 'neutral' },
  lost: { label: 'Lost race', tone: 'warning' },
};

export const EVENT_LABEL: Record<string, string> = {
  created: 'Booking created',
  wave_started: 'Offer round started',
  wave_empty: 'No pros in range',
  no_provider: 'No pro accepted',
  boosted: 'Customer added a boost',
  assigned: 'Pro accepted',
  en_route: 'Pro on the way',
  arrived: 'Pro arrived',
  started: 'Work started (start code verified)',
  quote_sent: 'Quote sent',
  quote_approved: 'Quote approved',
  quote_declined: 'Quote declined',
  completed: 'Completed (end code verified)',
  cancelled: 'Cancelled by customer',
};
