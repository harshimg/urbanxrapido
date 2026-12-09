CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- One row per (phone, role): the same phone can be both a customer and a provider.
CREATE TABLE users (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone       text NOT NULL,
  role        text NOT NULL CHECK (role IN ('customer', 'provider', 'admin')),
  name        text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (phone, role)
);

CREATE TABLE otp_codes (
  phone       text NOT NULL,
  role        text NOT NULL,
  code_hash   text NOT NULL,
  expires_at  timestamptz NOT NULL,
  attempts    int NOT NULL DEFAULT 0,
  PRIMARY KEY (phone, role)
);

CREATE TABLE categories (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text NOT NULL UNIQUE,
  name        text NOT NULL,
  icon        text NOT NULL,
  sort_order  int NOT NULL DEFAULT 0
);

CREATE TABLE services (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id        uuid NOT NULL REFERENCES categories(id),
  name               text NOT NULL,
  description        text NOT NULL DEFAULT '',
  pricing_model      text NOT NULL CHECK (pricing_model IN ('fixed', 'visit_quote')),
  base_price_paise   int NOT NULL CHECK (base_price_paise >= 0),
  duration_min       int NOT NULL,
  instant_available  boolean NOT NULL DEFAULT true,
  active             boolean NOT NULL DEFAULT true
);

CREATE TABLE providers (
  user_id                uuid PRIMARY KEY REFERENCES users(id),
  status                 text NOT NULL DEFAULT 'pending_kyc'
                         CHECK (status IN ('pending_kyc', 'approved', 'rejected', 'suspended')),
  id_doc_number          text,
  is_online              boolean NOT NULL DEFAULT false,
  location               geography(Point, 4326),
  location_updated_at    timestamptz,
  rating_sum             int NOT NULL DEFAULT 0,
  rating_count           int NOT NULL DEFAULT 0,
  last_job_completed_at  timestamptz,
  subscription_until     timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX providers_location_gix ON providers USING GIST (location);
CREATE INDEX providers_dispatchable_idx ON providers (status, is_online);

CREATE TABLE provider_skills (
  provider_id  uuid NOT NULL REFERENCES providers(user_id) ON DELETE CASCADE,
  category_id  uuid NOT NULL REFERENCES categories(id),
  PRIMARY KEY (provider_id, category_id)
);

CREATE TABLE jobs (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id        uuid NOT NULL REFERENCES users(id),
  provider_id        uuid REFERENCES users(id),
  service_id         uuid NOT NULL REFERENCES services(id),
  mode               text NOT NULL CHECK (mode IN ('instant', 'scheduled')),
  status             text NOT NULL CHECK (status IN (
                       'searching', 'no_provider', 'assigned', 'en_route', 'arrived',
                       'in_progress', 'quote_pending', 'completed', 'cancelled')),
  address            text NOT NULL,
  area               text NOT NULL,
  location           geography(Point, 4326) NOT NULL,
  scheduled_at       timestamptz,
  base_price_paise   int NOT NULL,
  boost_paise        int NOT NULL DEFAULT 0,
  quote_items        jsonb,
  quote_total_paise  int,
  quote_decision     text CHECK (quote_decision IN ('approved', 'declined')),
  search_round       int NOT NULL DEFAULT 1,
  wave               int NOT NULL DEFAULT 0,
  start_otp          text,
  end_otp            text,
  cancel_reason      text,
  created_at         timestamptz NOT NULL DEFAULT now(),
  assigned_at        timestamptz,
  started_at         timestamptz,
  completed_at       timestamptz
);
CREATE INDEX jobs_customer_idx ON jobs (customer_id, created_at DESC);
CREATE INDEX jobs_provider_idx ON jobs (provider_id, status);
CREATE INDEX jobs_status_idx ON jobs (status);

-- Each offer = one job shown to one provider in one wave.
CREATE TABLE job_offers (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id        uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  provider_id   uuid NOT NULL REFERENCES users(id),
  search_round  int NOT NULL,
  wave          int NOT NULL,
  status        text NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'accepted', 'skipped', 'expired', 'lost')),
  distance_m    int NOT NULL,
  score         real NOT NULL,
  expires_at    timestamptz NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  responded_at  timestamptz,
  UNIQUE (job_id, provider_id, search_round)
);
CREATE INDEX job_offers_provider_idx ON job_offers (provider_id, status);

-- Audit trail: every state change, shown as the job timeline.
CREATE TABLE job_events (
  id          bigserial PRIMARY KEY,
  job_id      uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  type        text NOT NULL,
  actor_id    uuid,
  payload     jsonb NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX job_events_job_idx ON job_events (job_id, id);

CREATE TABLE ratings (
  job_id      uuid NOT NULL REFERENCES jobs(id),
  from_user   uuid NOT NULL REFERENCES users(id),
  to_user     uuid NOT NULL REFERENCES users(id),
  stars       int NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment     text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (job_id, from_user)
);
