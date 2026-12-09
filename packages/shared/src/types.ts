// Domain types shared by the API and all three apps.

export type Role = 'customer' | 'provider' | 'admin';

/** How a service is priced. */
export type PricingModel =
  | 'fixed' // rate-card price, e.g. AC wash
  | 'visit_quote'; // visit fee now, itemised quote after inspection

export type BookingMode = 'instant' | 'scheduled';

export type JobStatus =
  | 'searching' // being offered to providers in waves
  | 'no_provider' // all waves exhausted; customer may boost and retry
  | 'assigned' // a provider accepted
  | 'en_route'
  | 'arrived'
  | 'in_progress' // start OTP verified
  | 'quote_pending' // provider sent a quote, waiting for customer
  | 'completed' // end OTP verified
  | 'cancelled';

export type OfferStatus = 'pending' | 'accepted' | 'skipped' | 'expired' | 'lost';

export type ProviderStatus = 'pending_kyc' | 'approved' | 'rejected' | 'suspended';

export interface Category {
  id: string;
  slug: string;
  name: string;
  icon: string;
  sortOrder: number;
}

export interface Service {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  pricingModel: PricingModel;
  /** Fixed price (fixed) or visit fee (visit_quote), in paise. */
  basePricePaise: number;
  durationMin: number;
  instantAvailable: boolean;
}

export interface QuoteItem {
  label: string;
  amountPaise: number;
}

export interface Job {
  id: string;
  customerId: string;
  providerId: string | null;
  serviceId: string;
  mode: BookingMode;
  status: JobStatus;
  address: string;
  lat: number;
  lng: number;
  scheduledAt: string | null;
  basePricePaise: number;
  boostPaise: number;
  quoteItems: QuoteItem[] | null;
  quoteTotalPaise: number | null;
  wave: number;
  createdAt: string;
}

/** What a provider sees on the OfferCard — no exact address until accepted. */
export interface JobOffer {
  offerId: string;
  jobId: string;
  serviceName: string;
  pricingModel: PricingModel;
  earningsPaise: number;
  distanceKm: number;
  areaHint: string;
  expiresAt: string;
}

/** Socket.io event names (server → client). */
export const ServerEvents = {
  OfferNew: 'offer:new',
  OfferRevoked: 'offer:revoked', // someone else took it, or it expired
  JobUpdated: 'job:updated',
  JobSearchProgress: 'job:search_progress',
  ProviderLocation: 'provider:location',
} as const;

/** Socket.io event names (client → server). */
export const ClientEvents = {
  ProviderLocation: 'provider:location',
} as const;
