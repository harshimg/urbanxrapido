import type { BookingMode, JobStatus, PricingModel, ProviderStatus, QuoteItem } from '@uxr/shared/types';
import type { LatLng } from '@uxr/mobile-ui';

export type { JobOffer } from '@uxr/shared/types';

export interface ProviderMe {
  id: string;
  name: string | null;
  phone: string;
  status: ProviderStatus;
  isOnline: boolean;
  rating: number | null;
  ratingCount: number;
  subscriptionUntil: string | null;
  skills: { id: string; name: string; slug: string }[];
  today: { jobs: number; earningsPaise: number };
}

export interface CategoryDto {
  id: string;
  slug: string;
  name: string;
  icon: string;
}

/** Job as the provider sees it: customer first name + address only after accepting, never the OTPs. */
export interface ProviderJob {
  id: string;
  status: JobStatus;
  mode: BookingMode;
  service: { id: string; name: string; pricingModel: PricingModel; durationMin: number };
  category: { name: string; icon: string };
  area: string;
  address: string;
  location: LatLng;
  scheduledAt: string | null;
  basePricePaise: number;
  boostPaise: number;
  quote: { items: QuoteItem[]; totalPaise: number; decision: 'approved' | 'declined' | null } | null;
  totalPaise: number;
  createdAt: string;
  assignedAt: string | null;
  completedAt: string | null;
  customer: { name: string | null };
}

export const ACTIVE_STATUSES: JobStatus[] = ['assigned', 'en_route', 'arrived', 'in_progress', 'quote_pending'];
