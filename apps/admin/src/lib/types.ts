import type { BookingMode, JobStatus, PricingModel, ProviderStatus, QuoteItem } from '@uxr/shared/types';

export interface Stats {
  liveJobs: number;
  jobsToday: number;
  onlineProviders: number;
  pendingKyc: number;
  avgMatchSec: number | null;
  acceptRatePct: number | null;
  noProviderPct: number | null;
}

export interface ProviderRow {
  id: string;
  name: string | null;
  phone: string;
  status: ProviderStatus;
  idDocNumber: string | null;
  isOnline: boolean;
  createdAt: string;
  skills: string[];
  rating: number | null;
}

export interface AdminJob {
  id: string;
  status: JobStatus;
  mode: BookingMode;
  service: { id: string; name: string; pricingModel: PricingModel; durationMin: number };
  category: { name: string; icon: string };
  area: string;
  address: string;
  scheduledAt: string | null;
  basePricePaise: number;
  boostPaise: number;
  quote: { items: QuoteItem[]; totalPaise: number; decision: 'approved' | 'declined' | null } | null;
  totalPaise: number;
  wave: number;
  createdAt: string;
  assignedAt: string | null;
  completedAt: string | null;
  provider: { id: string; name: string | null; rating: number | null } | null;
  customer: { id: string; name: string | null };
  cancelReason: string | null;
}

export interface DispatchOffer {
  id: string;
  round: number;
  wave: number;
  status: string;
  distanceM: number;
  score: number;
  createdAt: string;
  respondedAt: string | null;
  providerName: string | null;
}

export interface JobDetail extends AdminJob {
  offers: DispatchOffer[];
  events: { type: string; payload: Record<string, unknown>; created_at: string }[];
}
