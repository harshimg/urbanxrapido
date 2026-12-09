import { Router } from 'express';
import { z } from 'zod';
import { ServerEvents } from '@uxr/shared/types';
import { me, requireAuth } from '../auth/jwt';
import { pool } from '../db/pool';
import { HttpError } from '../lib/http';
import { notify } from '../realtime/bus';
import { acceptOffer, ACTIVE_JOB_STATUSES, skipOffer } from '../dispatch/engine';
import { getJobRow, listJobs, providerActions, toJobView } from '../jobs/service';

export const providerRouter = Router();
providerRouter.use(requireAuth('provider'));

const id = z.string().uuid();
const lat = z.number().min(-90).max(90);
const lng = z.number().min(-180).max(180);

/** Register or update the provider profile. New profiles wait for admin KYC approval. */
providerRouter.post('/profile', async (req, res) => {
  const body = z
    .object({
      name: z.string().trim().min(2).max(60),
      categoryIds: z.array(id).min(1).max(10),
      idDocNumber: z.string().trim().min(4).max(30),
    })
    .parse(req.body);
  const pid = me(req).id;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('UPDATE users SET name = $2 WHERE id = $1', [pid, body.name]);
    await client.query(
      `INSERT INTO providers (user_id, id_doc_number) VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE SET id_doc_number = EXCLUDED.id_doc_number`,
      [pid, body.idDocNumber],
    );
    await client.query('DELETE FROM provider_skills WHERE provider_id = $1', [pid]);
    await client.query(
      `INSERT INTO provider_skills (provider_id, category_id) SELECT $1, id FROM categories WHERE id = ANY($2::uuid[])`,
      [pid, body.categoryIds],
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  res.json(await profile(pid));
});

async function profile(pid: string) {
  const { rows } = await pool.query(
    `SELECT u.id, u.name, u.phone, p.status, p.is_online AS "isOnline", p.rating_sum, p.rating_count,
            p.subscription_until AS "subscriptionUntil",
            COALESCE((SELECT json_agg(json_build_object('id', c.id, 'name', c.name, 'slug', c.slug))
                      FROM provider_skills s JOIN categories c ON c.id = s.category_id
                      WHERE s.provider_id = u.id), '[]') AS skills
     FROM users u JOIN providers p ON p.user_id = u.id WHERE u.id = $1`,
    [pid],
  );
  const r = rows[0];
  if (!r) return null;
  const { rating_sum, rating_count, ...rest } = r;
  return { ...rest, rating: rating_count ? Math.round((rating_sum / rating_count) * 10) / 10 : null, ratingCount: rating_count };
}

providerRouter.get('/me', async (req, res) => {
  const p = await profile(me(req).id);
  if (!p) throw new HttpError(404, 'profile_missing', 'Complete your profile first');
  const { rows } = await pool.query(
    `SELECT count(*)::int AS jobs,
            COALESCE(sum(base_price_paise + boost_paise +
              CASE WHEN quote_decision = 'approved' THEN COALESCE(quote_total_paise, 0) ELSE 0 END), 0)::int AS "earningsPaise"
     FROM jobs WHERE provider_id = $1 AND status = 'completed' AND completed_at >= date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata'`,
    [me(req).id],
  );
  res.json({ ...p, today: rows[0] });
});

providerRouter.post('/online', async (req, res) => {
  const body = z.object({ online: z.boolean(), lat: lat.optional(), lng: lng.optional() }).parse(req.body);
  const pid = me(req).id;
  const { rows } = await pool.query('SELECT status FROM providers WHERE user_id = $1', [pid]);
  if (!rows[0]) throw new HttpError(404, 'profile_missing', 'Complete your profile first');
  if (body.online && rows[0].status !== 'approved') {
    throw new HttpError(403, 'not_approved', 'Your profile is awaiting verification');
  }
  if (body.online && (body.lat === undefined || body.lng === undefined)) {
    throw new HttpError(400, 'location_required', 'Share your location to go online');
  }
  await pool.query(
    `UPDATE providers SET is_online = $2,
       location = COALESCE(ST_SetSRID(ST_MakePoint($4::float8, $3::float8), 4326)::geography, location),
       location_updated_at = CASE WHEN $3::float8 IS NULL THEN location_updated_at ELSE now() END
     WHERE user_id = $1`,
    [pid, body.online, body.lat ?? null, body.lng ?? null],
  );
  res.json({ online: body.online });
});

/** Location ping (also available over the socket). Forwarded live to the customer of the active job. */
export async function updateProviderLocation(pid: string, latV: number, lngV: number) {
  await pool.query(
    `UPDATE providers SET location = ST_SetSRID(ST_MakePoint($3, $2), 4326)::geography, location_updated_at = now()
     WHERE user_id = $1`,
    [pid, latV, lngV],
  );
  const { rows } = await pool.query<{ id: string; customer_id: string }>(
    'SELECT id, customer_id FROM jobs WHERE provider_id = $1 AND status = ANY($2::text[])',
    [pid, ACTIVE_JOB_STATUSES],
  );
  for (const j of rows) notify(j.customer_id, ServerEvents.ProviderLocation, { jobId: j.id, lat: latV, lng: lngV });
}

providerRouter.post('/location', async (req, res) => {
  const body = z.object({ lat, lng }).parse(req.body);
  await updateProviderLocation(me(req).id, body.lat, body.lng);
  res.json({ ok: true });
});

// ---- offers ----

providerRouter.get('/offers', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT o.id AS "offerId", o.job_id AS "jobId", s.name AS "serviceName", s.pricing_model AS "pricingModel",
            (j.base_price_paise + j.boost_paise) AS "earningsPaise", round(o.distance_m / 100.0) / 10 AS "distanceKm",
            j.area AS "areaHint", o.expires_at AS "expiresAt"
     FROM job_offers o JOIN jobs j ON j.id = o.job_id JOIN services s ON s.id = j.service_id
     WHERE o.provider_id = $1 AND o.status = 'pending' AND o.expires_at > now()
     ORDER BY o.created_at DESC`,
    [me(req).id],
  );
  res.json(rows.map((r) => ({ ...r, distanceKm: Number(r.distanceKm) })));
});

providerRouter.post('/offers/:id/accept', async (req, res) => {
  const { jobId } = await acceptOffer(id.parse(req.params.id), me(req).id);
  res.json(toJobView(await getJobRow(jobId), 'provider'));
});

providerRouter.post('/offers/:id/skip', async (req, res) => {
  await skipOffer(id.parse(req.params.id), me(req).id);
  res.json({ ok: true });
});

// ---- jobs ----

providerRouter.get('/jobs', async (req, res) => {
  const rows = await listJobs('provider', me(req).id);
  res.json(rows.map((r) => toJobView(r, 'provider')));
});

providerRouter.get('/jobs/:id', async (req, res) => {
  const row = await getJobRow(id.parse(req.params.id));
  if (!row || row.provider_id !== me(req).id) throw new HttpError(404, 'job_not_found');
  res.json(toJobView(row, 'provider'));
});

const otp = z.object({ otp: z.string().regex(/^\d{4}$/) });

providerRouter.post('/jobs/:id/en-route', async (req, res) => {
  res.json({ status: await providerActions.enRoute(id.parse(req.params.id), me(req).id) });
});
providerRouter.post('/jobs/:id/arrived', async (req, res) => {
  res.json({ status: await providerActions.arrived(id.parse(req.params.id), me(req).id) });
});
providerRouter.post('/jobs/:id/start', async (req, res) => {
  const body = otp.parse(req.body);
  res.json({ status: await providerActions.start(id.parse(req.params.id), me(req).id, body.otp) });
});
providerRouter.post('/jobs/:id/quote', async (req, res) => {
  const body = z
    .object({
      items: z
        .array(z.object({ label: z.string().trim().min(2).max(80), amountPaise: z.number().int().min(100).max(10_000_000) }))
        .min(1)
        .max(20),
    })
    .parse(req.body);
  res.json({ status: await providerActions.quote(id.parse(req.params.id), me(req).id, body.items) });
});
providerRouter.post('/jobs/:id/complete', async (req, res) => {
  const body = otp.parse(req.body);
  res.json({ status: await providerActions.complete(id.parse(req.params.id), me(req).id, body.otp) });
});
