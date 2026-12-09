import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth/jwt';
import { pool } from '../db/pool';
import { HttpError } from '../lib/http';
import { getJobEvents, getJobRow, toJobView } from '../jobs/service';

export const adminRouter = Router();
adminRouter.use(requireAuth('admin'));

adminRouter.get('/stats', async (_req, res) => {
  const { rows } = await pool.query(`
    SELECT
      (SELECT count(*) FROM jobs WHERE status = ANY('{searching,assigned,en_route,arrived,in_progress,quote_pending}'))::int AS "liveJobs",
      (SELECT count(*) FROM jobs WHERE created_at >= date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')::int AS "jobsToday",
      (SELECT count(*) FROM providers WHERE is_online AND status = 'approved')::int AS "onlineProviders",
      (SELECT count(*) FROM providers WHERE status = 'pending_kyc')::int AS "pendingKyc",
      (SELECT round(avg(EXTRACT(EPOCH FROM (assigned_at - created_at))))::int
         FROM jobs WHERE assigned_at IS NOT NULL AND created_at >= now() - interval '7 days') AS "avgMatchSec",
      (SELECT round(100.0 * count(*) FILTER (WHERE status = 'accepted') / NULLIF(count(*) FILTER (WHERE status <> 'pending'), 0))::int
         FROM job_offers WHERE created_at >= now() - interval '7 days') AS "acceptRatePct",
      (SELECT round(100.0 * count(*) FILTER (WHERE status = 'no_provider') / NULLIF(count(*), 0))::int
         FROM jobs WHERE created_at >= now() - interval '7 days') AS "noProviderPct"
  `);
  res.json(rows[0]);
});

adminRouter.get('/providers', async (req, res) => {
  const status = z.enum(['pending_kyc', 'approved', 'rejected', 'suspended']).optional().parse(req.query.status);
  const { rows } = await pool.query(
    `SELECT u.id, u.name, u.phone, p.status, p.id_doc_number AS "idDocNumber", p.is_online AS "isOnline",
            p.rating_sum, p.rating_count, p.created_at AS "createdAt",
            COALESCE((SELECT array_agg(c.name ORDER BY c.sort_order) FROM provider_skills s
                      JOIN categories c ON c.id = s.category_id WHERE s.provider_id = u.id), '{}') AS skills
     FROM providers p JOIN users u ON u.id = p.user_id
     WHERE ($1::text IS NULL OR p.status = $1)
     ORDER BY p.created_at DESC LIMIT 200`,
    [status ?? null],
  );
  res.json(
    rows.map(({ rating_sum, rating_count, ...r }) => ({
      ...r,
      rating: rating_count ? Math.round((rating_sum / rating_count) * 10) / 10 : null,
    })),
  );
});

for (const [action, status] of [
  ['approve', 'approved'],
  ['reject', 'rejected'],
  ['suspend', 'suspended'],
] as const) {
  adminRouter.post(`/providers/:id/${action}`, async (req, res) => {
    const pid = z.string().uuid().parse(req.params.id);
    const { rowCount } = await pool.query(
      `UPDATE providers SET status = $2, is_online = CASE WHEN $2 = 'approved' THEN is_online ELSE false END
       WHERE user_id = $1`,
      [pid, status],
    );
    if (!rowCount) throw new HttpError(404, 'provider_not_found');
    res.json({ ok: true, status });
  });
}

adminRouter.get('/jobs', async (req, res) => {
  const status = z.string().max(30).optional().parse(req.query.status);
  const { rows } = await pool.query(
    `SELECT j.id FROM jobs j WHERE ($1::text IS NULL OR j.status = $1) ORDER BY j.created_at DESC LIMIT 100`,
    [status ?? null],
  );
  const jobs = await Promise.all(rows.map(async (r) => toJobView(await getJobRow(r.id), 'admin')));
  res.json(jobs);
});

adminRouter.get('/jobs/:id', async (req, res) => {
  const row = await getJobRow(z.string().uuid().parse(req.params.id));
  if (!row) throw new HttpError(404, 'job_not_found');
  const { rows: offers } = await pool.query(
    `SELECT o.id, o.search_round AS "round", o.wave, o.status, o.distance_m AS "distanceM", o.score,
            o.created_at AS "createdAt", o.responded_at AS "respondedAt", u.name AS "providerName"
     FROM job_offers o JOIN users u ON u.id = o.provider_id WHERE o.job_id = $1 ORDER BY o.search_round, o.wave, o.score DESC`,
    [row.id],
  );
  res.json({ ...toJobView(row, 'admin'), offers, events: await getJobEvents(row.id) });
});
