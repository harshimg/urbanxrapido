import type { BookingMode, JobStatus, PricingModel, QuoteItem } from '@uxr/shared/types';

export interface User {
  id: string;
  phone: string;
  role: 'customer';
  name: string | null;
}

export interface CategoryDto {
  id: string;
  slug: string;
  name: string;
  icon: string;
  sortOrder: number;
}

export interface ServiceDto {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  pricingModel: PricingModel;
  basePricePaise: number;
  durationMin: number;
  instantAvailable: boolean;
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface JobView {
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
  wave: number;
  createdAt: string;
  assignedAt: string | null;
  completedAt: string | null;
  provider: { id: string; name: string | null; rating: number | null; location: LatLng | null } | null;
  startOtp: string | null;
  endOtp: string | null;
  events?: { type: string; payload: Record<string, unknown>; created_at: string }[];
}
