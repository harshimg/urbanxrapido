import type { PoolClient } from 'pg';
import { ServerEvents, type BookingMode, type QuoteItem, type Role } from '@uxr/shared/types';
import { pool, tx } from '../db/pool';
import { HttpError } from '../lib/http';
import { notify } from '../realtime/bus';
import { logEvent, runWave } from '../dispatch/engine';

// ---------- create ----------

export interface CreateJobInput {
  serviceId: string;
  mode: BookingMode;
  address: string;
  area: string;
  lat: number;
  lng: number;
  scheduledAt?: string;
}

export async function createJob(customerId: string, input: CreateJobInput): Promise<string> {
  const { rows } = await pool.query<{ base_price_paise: number; instant_available: boolean; active: boolean }>(
    'SELECT base_price_paise, instant_available, active FROM services WHERE id = $1',
    [input.serviceId],
  );
  const svc = rows[0];
  if (!svc || !svc.active) throw new HttpError(404, 'service_not_found');
  if (input.mode === 'instant' && !svc.instant_available) {
    throw new HttpError(400, 'instant_unavailable', 'This service can only be scheduled');
  }
  if (input.mode === 'scheduled') {
    const at = input.scheduledAt ? Date.parse(input.scheduledAt) : NaN;
    if (Number.isNaN(at) || at < Date.now() + 60 * 60_000) {
      throw new HttpError(400, 'bad_schedule', 'Pick a time at least 1 hour from now');
    }
  }

  const jobId = await tx(async (c) => {
    const { rows: ins } = await c.query<{ id: string }>(
      `INSERT INTO jobs (customer_id, service_id, mode, status, address, area, location, scheduled_at, base_price_paise)
       VALUES ($1, $2, $3, 'searching', $4, $5, ST_SetSRID(ST_MakePoint($6, $7), 4326)::geography, $8, $9)
       RETURNING id`,
      [
        customerId,
        input.serviceId,
        input.mode,
        input.address,
        input.area,
        input.lng,
        input.lat,
        input.mode === 'scheduled' ? input.scheduledAt : null,
        svc.base_price_paise,
      ],
    );
    await logEvent(c, ins[0].id, 'created', customerId, { mode: input.mode });
    return ins[0].id;
  });

  await runWave(jobId);
  return jobId;
}

// ---------- read ----------

const JOB_SELECT = `
  SELECT j.*, ST_Y(j.location::geometry) AS lat, ST_X(j.location::geometry) AS lng,
         s.name AS service_name, s.pricing_model, s.duration_min, c.name AS category_name, c.icon AS category_icon,
         cu.name AS customer_name, pu.name AS provider_name,
         p.rating_sum, p.rating_count,
         ST_Y(p.location::geometry) AS provider_lat, ST_X(p.location::geometry) AS provider_lng
  FROM jobs j
  JOIN services s ON s.id = j.service_id
  JOIN categories c ON c.id = s.category_id
  JOIN users cu ON cu.id = j.customer_id
  LEFT JOIN users pu ON pu.id = j.provider_id
  LEFT JOIN providers p ON p.user_id = j.provider_id`;

export function totalPaise(j: { base_price_paise: number; boost_paise: number; quote_decision: string | null; quote_total_paise: number | null }) {
  return j.base_price_paise + j.boost_paise + (j.quote_decision === 'approved' ? (j.quote_total_paise ?? 0) : 0);
}

/** Shapes a job row for a given viewer. Customers see their OTPs; providers never do and see the address only once assigned. */
export function toJobView(r: any, viewer: Role) {
  const view: Record<string, unknown> = {
    id: r.id,
    status: r.status,
    mode: r.mode,
    service: { id: r.service_id, name: r.service_name, pricingModel: r.pricing_model, durationMin: r.duration_min },
    category: { name: r.category_name, icon: r.category_icon },
    area: r.area,
    scheduledAt: r.scheduled_at,
    basePricePaise: r.base_price_paise,
    boostPaise: r.boost_paise,
    quote: r.quote_items ? { items: r.quote_items, totalPaise: r.quote_total_paise, decision: r.quote_decision } : null,
    totalPaise: totalPaise(r),
    wave: r.wave,
    createdAt: r.created_at,
    assignedAt: r.assigned_at,
    completedAt: r.completed_at,
  };
  if (viewer === 'customer' || viewer === 'admin') {
    view.address = r.address;
    view.location = { lat: Number(r.lat), lng: Number(r.lng) };
    view.provider = r.provider_id
      ? {
          id: r.provider_id,
          name: r.provider_name,
          rating: r.rating_count ? Math.round((r.rating_sum / r.rating_count) * 10) / 10 : null,
          location: r.provider_lat != null ? { lat: Number(r.provider_lat), lng: Number(r.provider_lng) } : null,
        }
      : null;
  }
  if (viewer === 'customer') {
    // Customer reads the start code to the pro on arrival, the end code when work is done.
    view.startOtp = ['assigned', 'en_route', 'arrived'].includes(r.status) ? r.start_otp : null;
    view.endOtp = ['in_progress', 'quote_pending'].includes(r.status) ? r.end_otp : null;
  }
  if (viewer === 'provider') {
    view.customer = { name: r.customer_name };
    view.address = r.address;
    view.location = { lat: Number(r.lat), lng: Number(r.lng) };
  }
  if (viewer === 'admin') {
    view.customer = { id: r.customer_id, name: r.customer_name };
    view.cancelReason = r.cancel_reason;
  }
  return view;
}

export async function getJobRow(jobId: string) {
  const { rows } = await pool.query(`${JOB_SELECT} WHERE j.id = $1`, [jobId]);
  return rows[0];
}

export async function getJobEvents(jobId: string) {
  const { rows } = await pool.query(
    'SELECT type, payload, created_at FROM job_events WHERE job_id = $1 ORDER BY id',
    [jobId],
  );
  return rows;
}

export async function listJobs(where: 'customer' | 'provider', userId: string, limit = 50) {
  const col = where === 'customer' ? 'j.customer_id' : 'j.provider_id';
  const { rows } = await pool.query(`${JOB_SELECT} WHERE ${col} = $1 ORDER BY j.created_at DESC LIMIT $2`, [userId, limit]);
  return rows;
}

// ---------- lifecycle (provider) ----------

async function lockOwnJob(c: PoolClient, jobId: string, providerId: string) {
  const { rows } = await c.query(
    `SELECT j.*, s.pricing_model FROM jobs j JOIN services s ON s.id = j.service_id
     WHERE j.id = $1 FOR UPDATE OF j`,
    [jobId],
  );
  const job = rows[0];
  if (!job || job.provider_id !== providerId) throw new HttpError(404, 'job_not_found');
  return job;
}

function expect(job: { status: string }, allowed: string[], action: string) {
  if (!allowed.includes(job.status)) {
    throw new HttpError(409, 'bad_state', `Can't ${action} while job is ${job.status}`);
  }
}

async function transition(jobId: string, providerId: string, fn: (c: PoolClient, job: any) => Promise<string>) {
  const { customerId, status } = await tx(async (c) => {
    const job = await lockOwnJob(c, jobId, providerId);
    const status = await fn(c, job);
    return { customerId: job.customer_id as string, status };
  });
  notify(customerId, ServerEvents.JobUpdated, { jobId, status });
  return status;
}

export const providerActions = {
  enRoute: (jobId: string, pid: string) =>
    transition(jobId, pid, async (c, job) => {
      expect(job, ['assigned'], 'start travelling');
      await c.query(`UPDATE jobs SET status = 'en_route' WHERE id = $1`, [jobId]);
      await logEvent(c, jobId, 'en_route', pid);
      return 'en_route';
    }),

  arrived: (jobId: string, pid: string) =>
    transition(jobId, pid, async (c, job) => {
      expect(job, ['assigned', 'en_route'], 'mark arrived');
      await c.query(`UPDATE jobs SET status = 'arrived' WHERE id = $1`, [jobId]);
      await logEvent(c, jobId, 'arrived', pid);
      return 'arrived';
    }),

  start: (jobId: string, pid: string, otp: string) =>
    transition(jobId, pid, async (c, job) => {
      expect(job, ['arrived'], 'start the job');
      if (otp !== job.start_otp) throw new HttpError(400, 'otp_invalid', 'Wrong start code');
      await c.query(`UPDATE jobs SET status = 'in_progress', started_at = now() WHERE id = $1`, [jobId]);
      await logEvent(c, jobId, 'started', pid);
      return 'in_progress';
    }),

  quote: (jobId: string, pid: string, items: QuoteItem[]) =>
    transition(jobId, pid, async (c, job) => {
      expect(job, ['in_progress'], 'send a quote');
      if (job.pricing_model !== 'visit_quote') throw new HttpError(400, 'fixed_price', 'Fixed-price jobs have no quote');
      if (job.quote_decision) throw new HttpError(409, 'quote_done', 'The customer already decided on a quote');
      const total = items.reduce((s, i) => s + i.amountPaise, 0);
      await c.query(
        `UPDATE jobs SET status = 'quote_pending', quote_items = $2, quote_total_paise = $3 WHERE id = $1`,
        [jobId, JSON.stringify(items), total],
      );
      await logEvent(c, jobId, 'quote_sent', pid, { totalPaise: total });
      return 'quote_pending';
    }),

  complete: (jobId: string, pid: string, otp: string) =>
    transition(jobId, pid, async (c, job) => {
      expect(job, ['in_progress'], 'complete the job');
      if (job.pricing_model === 'visit_quote' && !job.quote_decision) {
        throw new HttpError(409, 'quote_required', 'Send a quote (or have it declined) before completing');
      }
      if (otp !== job.end_otp) throw new HttpError(400, 'otp_invalid', 'Wrong completion code');
      await c.query(`UPDATE jobs SET status = 'completed', completed_at = now() WHERE id = $1`, [jobId]);
      await c.query('UPDATE providers SET last_job_completed_at = now() WHERE user_id = $1', [pid]);
      await logEvent(c, jobId, 'completed', pid);
      return 'completed';
    }),
};

// ---------- lifecycle (customer) ----------

export async function decideQuote(jobId: string, customerId: string, decision: 'approved' | 'declined') {
  const providerId = await tx(async (c) => {
    const { rows } = await c.query('SELECT * FROM jobs WHERE id = $1 FOR UPDATE', [jobId]);
    const job = rows[0];
    if (!job || job.customer_id !== customerId) throw new HttpError(404, 'job_not_found');
    expect(job, ['quote_pending'], 'decide on the quote');
    // Either way the pro finishes the visit: approved → does the work; declined → customer pays only the visit fee.
    await c.query(`UPDATE jobs SET status = 'in_progress', quote_decision = $2 WHERE id = $1`, [jobId, decision]);
    await logEvent(c, jobId, `quote_${decision}`, customerId);
    return job.provider_id as string;
  });
  notify(providerId, ServerEvents.JobUpdated, { jobId, status: 'in_progress', quoteDecision: decision });
}

export async function rateJob(jobId: string, customerId: string, stars: number, comment?: string) {
  await tx(async (c) => {
    const { rows } = await c.query('SELECT * FROM jobs WHERE id = $1 FOR UPDATE', [jobId]);
    const job = rows[0];
    if (!job || job.customer_id !== customerId) throw new HttpError(404, 'job_not_found');
    expect(job, ['completed'], 'rate');
    const ins = await c.query(
      `INSERT INTO ratings (job_id, from_user, to_user, stars, comment) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT DO NOTHING`,
      [jobId, customerId, job.provider_id, stars, comment ?? null],
    );
    if (!ins.rowCount) throw new HttpError(409, 'already_rated');
    await c.query('UPDATE providers SET rating_sum = rating_sum + $2, rating_count = rating_count + 1 WHERE user_id = $1', [
      job.provider_id,
      stars,
    ]);
  });
}
