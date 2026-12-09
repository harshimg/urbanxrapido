// Rapido-style dispatch for home services.
//
//   job created ──► wave 1: offer to the top N qualified providers within R1 km (T seconds)
//                     │  a provider accepts ──► first valid accept wins (row lock + conditional
//                     │                        UPDATE), every other open offer is revoked
//                     │  all skip / timer fires
//                     ▼
//                   wave 2: wider radius, more providers ... ──► all waves exhausted ──► no_provider
//                                                                customer may boost price ──► new search round
//
// Lock order is always provider → job → offers, so concurrent accept / timeout / cancel can't deadlock.

import crypto from 'node:crypto';
import type { PoolClient } from 'pg';
import { ServerEvents, type BookingMode, type JobOffer, type PricingModel } from '@uxr/shared/types';
import { pool, tx } from '../db/pool';
import { notify } from '../realtime/bus';
import { HttpError } from '../lib/http';
import { rankCandidates } from './scoring';

export interface WaveConfig {
  radiusKm: number;
  maxProviders: number;
  timeoutMs: number;
}

export const dispatchSettings: { waves: Record<BookingMode, WaveConfig[]>; locationFreshMin: number } = {
  waves: {
    instant: [
      { radiusKm: 3, maxProviders: 5, timeoutMs: 30_000 },
      { radiusKm: 6, maxProviders: 10, timeoutMs: 30_000 },
    ],
    // Scheduled jobs aren't urgent: wider net, providers get minutes to decide.
    scheduled: [
      { radiusKm: 8, maxProviders: 15, timeoutMs: 10 * 60_000 },
      { radiusKm: 15, maxProviders: 30, timeoutMs: 20 * 60_000 },
    ],
  },
  locationFreshMin: 10,
};

export const ACTIVE_JOB_STATUSES = ['assigned', 'en_route', 'arrived', 'in_progress', 'quote_pending'];
const CANCELLABLE = ['searching', 'no_provider', 'assigned', 'en_route'];

// ---- wave timers (one per searching job) ----

const timers = new Map<string, NodeJS.Timeout>();

function setTimer(jobId: string, ms: number, fn: () => Promise<void>) {
  clearTimer(jobId);
  const t = setTimeout(() => {
    timers.delete(jobId);
    fn().catch((err) => console.error('[dispatch] timer failed', jobId, err));
  }, ms);
  timers.set(jobId, t);
}

export function clearTimer(jobId: string) {
  const t = timers.get(jobId);
  if (t) clearTimeout(t);
  timers.delete(jobId);
}

export function clearAllTimers() {
  for (const t of timers.values()) clearTimeout(t);
  timers.clear();
}

// ---- helpers ----

interface LockedJob {
  id: string;
  customer_id: string;
  provider_id: string | null;
  mode: BookingMode;
  status: string;
  search_round: number;
  wave: number;
  area: string;
  base_price_paise: number;
  boost_paise: number;
  category_id: string;
  service_name: string;
  pricing_model: PricingModel;
}

async function lockJob(c: PoolClient, jobId: string): Promise<LockedJob | undefined> {
  const { rows } = await c.query<LockedJob>(
    `SELECT j.id, j.customer_id, j.provider_id, j.mode, j.status, j.search_round, j.wave, j.area,
            j.base_price_paise, j.boost_paise, s.category_id, s.name AS service_name, s.pricing_model
     FROM jobs j JOIN services s ON s.id = j.service_id
     WHERE j.id = $1
     FOR UPDATE OF j`,
    [jobId],
  );
  return rows[0];
}

export async function logEvent(c: PoolClient, jobId: string, type: string, actorId: string | null, payload: object = {}) {
  await c.query('INSERT INTO job_events (job_id, type, actor_id, payload) VALUES ($1, $2, $3, $4)', [
    jobId,
    type,
    actorId,
    JSON.stringify(payload),
  ]);
}

const CANDIDATES_SQL = `
  SELECT p.user_id AS provider_id,
         ST_Distance(p.location, j.location)::int AS distance_m,
         p.rating_sum, p.rating_count,
         EXTRACT(EPOCH FROM (now() - p.last_job_completed_at)) / 60 AS idle_min
  FROM jobs j
  JOIN provider_skills ps ON ps.category_id = $2
  JOIN providers p ON p.user_id = ps.provider_id
  WHERE j.id = $1
    AND p.status = 'approved'
    AND p.is_online
    AND p.location_updated_at > now() - make_interval(mins => $5::int)
    AND ST_DWithin(p.location, j.location, $3::float8)
    -- never offer the same job twice in one search round
    AND NOT EXISTS (SELECT 1 FROM job_offers o
                    WHERE o.job_id = j.id AND o.provider_id = p.user_id AND o.search_round = j.search_round)
    -- instant jobs only go to providers who are free right now
    AND ($4::text = 'scheduled' OR NOT EXISTS (SELECT 1 FROM jobs a
                    WHERE a.provider_id = p.user_id AND a.status = ANY($6::text[])))
    -- don't dispatch a customer's job to their own provider account
    AND NOT EXISTS (SELECT 1 FROM users pu JOIN users cu ON cu.phone = pu.phone
                    WHERE pu.id = p.user_id AND cu.id = j.customer_id)
  ORDER BY distance_m
  LIMIT 100`;

function toOfferDto(job: LockedJob, o: { id: string; distance_m: number; expires_at: Date }): JobOffer {
  return {
    offerId: o.id,
    jobId: job.id,
    serviceName: job.service_name,
    pricingModel: job.pricing_model,
    earningsPaise: job.base_price_paise + job.boost_paise,
    distanceKm: Math.round(o.distance_m / 100) / 10,
    areaHint: job.area,
    expiresAt: o.expires_at.toISOString(),
  };
}

// ---- waves ----

/** Starts (or continues) the search: runs the next wave that finds at least one candidate. */
export async function runWave(jobId: string): Promise<void> {
  const out = await tx(async (c) => {
    const job = await lockJob(c, jobId);
    if (!job || job.status !== 'searching') return null;

    const waves = dispatchSettings.waves[job.mode];
    let wave = job.wave;
    while (wave < waves.length) {
      wave++;
      const cfg = waves[wave - 1];
      const radiusM = cfg.radiusKm * 1000;
      const { rows } = await c.query(CANDIDATES_SQL, [
        job.id,
        job.category_id,
        radiusM,
        job.mode,
        dispatchSettings.locationFreshMin,
        ACTIVE_JOB_STATUSES,
      ]);
      const ranked = rankCandidates(
        rows.map((r) => ({
          providerId: r.provider_id,
          distanceM: r.distance_m,
          ratingSum: r.rating_sum,
          ratingCount: r.rating_count,
          idleMin: r.idle_min === null ? null : Number(r.idle_min),
        })),
        radiusM,
        cfg.maxProviders,
      );
      if (ranked.length === 0) {
        // Nobody in range: don't make the customer wait out an empty wave.
        await logEvent(c, job.id, 'wave_empty', null, { wave, radiusKm: cfg.radiusKm });
        continue;
      }
      const offers: { id: string; provider_id: string; distance_m: number; expires_at: Date }[] = [];
      for (const r of ranked) {
        const { rows: ins } = await c.query(
          `INSERT INTO job_offers (job_id, provider_id, search_round, wave, distance_m, score, expires_at)
           VALUES ($1, $2, $3, $4, $5, $6, now() + make_interval(secs => $7::float8))
           RETURNING id, provider_id, distance_m, expires_at`,
          [job.id, r.providerId, job.search_round, wave, r.distanceM, r.score, cfg.timeoutMs / 1000],
        );
        offers.push(ins[0]);
      }
      await c.query('UPDATE jobs SET wave = $2 WHERE id = $1', [job.id, wave]);
      await logEvent(c, job.id, 'wave_started', null, { wave, radiusKm: cfg.radiusKm, offered: offers.length });
      return { kind: 'offered' as const, job, wave, cfg, offers, totalWaves: waves.length };
    }

    await c.query(`UPDATE jobs SET status = 'no_provider', wave = $2 WHERE id = $1`, [job.id, wave]);
    await logEvent(c, job.id, 'no_provider', null);
    return { kind: 'exhausted' as const, job };
  });

  if (!out) return;
  if (out.kind === 'exhausted') {
    notify(out.job.customer_id, ServerEvents.JobUpdated, { jobId, status: 'no_provider' });
    return;
  }
  const { job, wave, cfg, offers, totalWaves } = out;
  for (const o of offers) notify(o.provider_id, ServerEvents.OfferNew, toOfferDto(job, o));
  notify(job.customer_id, ServerEvents.JobSearchProgress, {
    jobId,
    wave,
    totalWaves,
    radiusKm: cfg.radiusKm,
    offered: offers.length,
  });
  setTimer(jobId, cfg.timeoutMs, () => onWaveTimeout(jobId, job.search_round, wave));
}

/** Wave timer fired: expire that wave's unanswered offers and move on. */
export async function onWaveTimeout(jobId: string, round: number, wave: number): Promise<void> {
  const res = await tx(async (c) => {
    const job = await lockJob(c, jobId);
    if (!job || job.status !== 'searching' || job.search_round !== round || job.wave !== wave) return null;
    const { rows } = await c.query<{ id: string; provider_id: string }>(
      `UPDATE job_offers SET status = 'expired', responded_at = now()
       WHERE job_id = $1 AND search_round = $2 AND wave = $3 AND status = 'pending'
       RETURNING id, provider_id`,
      [jobId, round, wave],
    );
    return rows;
  });
  if (!res) return;
  for (const o of res) notify(o.provider_id, ServerEvents.OfferRevoked, { offerId: o.id, jobId, reason: 'expired' });
  await runWave(jobId);
}

// ---- provider actions on offers ----

function otp4() {
  return crypto.randomInt(1000, 10_000).toString();
}

export async function acceptOffer(offerId: string, providerId: string): Promise<{ jobId: string }> {
  const res = await tx(async (c) => {
    // 1. Serialise all accepts by the same provider (they can't win two instant jobs at once).
    await c.query('SELECT 1 FROM providers WHERE user_id = $1 FOR UPDATE', [providerId]);

    const { rows: ref } = await c.query<{ job_id: string }>(
      'SELECT job_id FROM job_offers WHERE id = $1 AND provider_id = $2',
      [offerId, providerId],
    );
    if (!ref[0]) throw new HttpError(404, 'offer_not_found');

    // 2. Lock the job: concurrent accepts for the same job queue up here.
    const job = await lockJob(c, ref[0].job_id);
    if (!job) throw new HttpError(404, 'offer_not_found');

    const { rows: offerRows } = await c.query<{ status: string; search_round: number; expired: boolean }>(
      'SELECT status, search_round, expires_at < now() AS expired FROM job_offers WHERE id = $1 FOR UPDATE',
      [offerId],
    );
    const offer = offerRows[0];
    if (offer.status !== 'pending') return { kind: 'closed' as const };
    if (offer.expired) {
      await c.query(`UPDATE job_offers SET status = 'expired', responded_at = now() WHERE id = $1`, [offerId]);
      return { kind: 'expired' as const };
    }

    if (job.mode === 'instant') {
      const busy = await c.query('SELECT 1 FROM jobs WHERE provider_id = $1 AND status = ANY($2::text[])', [
        providerId,
        ACTIVE_JOB_STATUSES,
      ]);
      if (busy.rowCount) return { kind: 'busy' as const };
    }

    // 3. The conditional UPDATE is the "first accept wins" rule: it only succeeds while the
    //    job is still searching in the same round this offer belongs to.
    const won = await c.query(
      `UPDATE jobs SET status = 'assigned', provider_id = $2, assigned_at = now(), start_otp = $3, end_otp = $4
       WHERE id = $1 AND status = 'searching' AND search_round = $5`,
      [job.id, providerId, otp4(), otp4(), offer.search_round],
    );
    if (!won.rowCount) {
      await c.query(`UPDATE job_offers SET status = 'lost', responded_at = now() WHERE id = $1`, [offerId]);
      return { kind: 'taken' as const };
    }

    await c.query(`UPDATE job_offers SET status = 'accepted', responded_at = now() WHERE id = $1`, [offerId]);
    const { rows: losers } = await c.query<{ id: string; provider_id: string }>(
      `UPDATE job_offers SET status = 'lost', responded_at = now()
       WHERE job_id = $1 AND status = 'pending' RETURNING id, provider_id`,
      [job.id],
    );
    await logEvent(c, job.id, 'assigned', providerId);
    return { kind: 'accepted' as const, job, losers };
  });

  switch (res.kind) {
    case 'closed':
      throw new HttpError(409, 'offer_closed', 'This offer is no longer open');
    case 'expired':
      throw new HttpError(409, 'offer_expired', 'This offer has expired');
    case 'busy':
      throw new HttpError(409, 'provider_busy', 'Finish your current job first');
    case 'taken':
      throw new HttpError(409, 'already_taken', 'Another pro accepted this job first');
  }

  clearTimer(res.job.id);
  for (const l of res.losers) {
    notify(l.provider_id, ServerEvents.OfferRevoked, { offerId: l.id, jobId: res.job.id, reason: 'taken' });
  }
  notify(res.job.customer_id, ServerEvents.JobUpdated, { jobId: res.job.id, status: 'assigned' });
  return { jobId: res.job.id };
}

/** Provider declines an offer. No penalty. If everyone in the wave declined, move on immediately. */
export async function skipOffer(offerId: string, providerId: string): Promise<void> {
  const res = await tx(async (c) => {
    const { rows: ref } = await c.query<{ job_id: string }>(
      'SELECT job_id FROM job_offers WHERE id = $1 AND provider_id = $2',
      [offerId, providerId],
    );
    if (!ref[0]) throw new HttpError(404, 'offer_not_found');
    const job = await lockJob(c, ref[0].job_id);
    if (!job) throw new HttpError(404, 'offer_not_found');
    const upd = await c.query(
      `UPDATE job_offers SET status = 'skipped', responded_at = now() WHERE id = $1 AND status = 'pending'`,
      [offerId],
    );
    if (!upd.rowCount) return null;
    const { rows } = await c.query<{ pending: number }>(
      `SELECT count(*)::int AS pending FROM job_offers
       WHERE job_id = $1 AND search_round = $2 AND wave = $3 AND status = 'pending'`,
      [job.id, job.search_round, job.wave],
    );
    return { jobId: job.id, advance: job.status === 'searching' && rows[0].pending === 0 };
  });
  if (res?.advance) {
    clearTimer(res.jobId);
    await runWave(res.jobId);
  }
}

// ---- customer actions that touch the search ----

export async function cancelJob(jobId: string, customerId: string, reason: string | undefined) {
  const res = await tx(async (c) => {
    const job = await lockJob(c, jobId);
    if (!job || job.customer_id !== customerId) throw new HttpError(404, 'job_not_found');
    if (!CANCELLABLE.includes(job.status)) throw new HttpError(409, 'cannot_cancel', `Can't cancel a job that is ${job.status}`);
    await c.query(`UPDATE jobs SET status = 'cancelled', cancel_reason = $2 WHERE id = $1`, [jobId, reason ?? null]);
    const { rows: revoked } = await c.query<{ id: string; provider_id: string }>(
      `UPDATE job_offers SET status = 'expired', responded_at = now()
       WHERE job_id = $1 AND status = 'pending' RETURNING id, provider_id`,
      [jobId],
    );
    await logEvent(c, jobId, 'cancelled', customerId, { reason });
    return { job, revoked };
  });
  clearTimer(jobId);
  for (const o of res.revoked) notify(o.provider_id, ServerEvents.OfferRevoked, { offerId: o.id, jobId, reason: 'cancelled' });
  if (res.job.provider_id) notify(res.job.provider_id, ServerEvents.JobUpdated, { jobId, status: 'cancelled' });
}

/** After "no pro found", the customer raises the price and we search again from wave 1 (Rapido-style tip/boost). */
export async function boostAndRetry(jobId: string, customerId: string, amountPaise: number) {
  await tx(async (c) => {
    const job = await lockJob(c, jobId);
    if (!job || job.customer_id !== customerId) throw new HttpError(404, 'job_not_found');
    if (job.status !== 'no_provider') throw new HttpError(409, 'not_retryable', 'You can boost only after no pro was found');
    await c.query(
      `UPDATE jobs SET boost_paise = boost_paise + $2, search_round = search_round + 1, wave = 0, status = 'searching'
       WHERE id = $1`,
      [jobId, amountPaise],
    );
    await logEvent(c, jobId, 'boosted', customerId, { amountPaise });
  });
  notify(customerId, ServerEvents.JobUpdated, { jobId, status: 'searching' });
  await runWave(jobId);
}

/** On server start: resume timers for searches that were in flight when the process stopped. */
export async function recoverSearches(): Promise<number> {
  const { rows } = await pool.query<{ id: string; search_round: number; wave: number; next_expiry: Date | null }>(
    `SELECT j.id, j.search_round, j.wave,
            max(o.expires_at) FILTER (WHERE o.status = 'pending') AS next_expiry
     FROM jobs j
     LEFT JOIN job_offers o ON o.job_id = j.id AND o.search_round = j.search_round AND o.wave = j.wave
     WHERE j.status = 'searching'
     GROUP BY j.id`,
  );
  for (const r of rows) {
    const ms = r.next_expiry ? Math.max(0, r.next_expiry.getTime() - Date.now()) : 0;
    setTimer(r.id, ms, () => onWaveTimeout(r.id, r.search_round, r.wave));
  }
  return rows.length;
}
