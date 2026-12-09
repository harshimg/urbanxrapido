import { Router } from 'express';
import { z } from 'zod';
import { me, requireAuth } from '../auth/jwt';
import { HttpError } from '../lib/http';
import { boostAndRetry, cancelJob } from '../dispatch/engine';
import { createJob, decideQuote, getJobEvents, getJobRow, listJobs, rateJob, toJobView } from '../jobs/service';

export const customerRouter = Router();
customerRouter.use(requireAuth('customer'));

const id = z.string().uuid();

customerRouter.post('/', async (req, res) => {
  const body = z
    .object({
      serviceId: id,
      mode: z.enum(['instant', 'scheduled']),
      address: z.string().trim().min(5).max(300),
      area: z.string().trim().min(2).max(80),
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      scheduledAt: z.string().datetime().optional(),
    })
    .parse(req.body);
  const jobId = await createJob(me(req).id, body);
  res.status(201).json(toJobView(await getJobRow(jobId), 'customer'));
});

customerRouter.get('/', async (req, res) => {
  const rows = await listJobs('customer', me(req).id);
  res.json(rows.map((r) => toJobView(r, 'customer')));
});

customerRouter.get('/:id', async (req, res) => {
  const row = await getJobRow(id.parse(req.params.id));
  if (!row || row.customer_id !== me(req).id) throw new HttpError(404, 'job_not_found');
  res.json({ ...toJobView(row, 'customer'), events: await getJobEvents(row.id) });
});

customerRouter.post('/:id/cancel', async (req, res) => {
  const body = z.object({ reason: z.string().max(200).optional() }).parse(req.body ?? {});
  await cancelJob(id.parse(req.params.id), me(req).id, body.reason);
  res.json({ ok: true });
});

customerRouter.post('/:id/boost', async (req, res) => {
  // ₹10–₹500, in whole rupees
  const body = z.object({ amountPaise: z.number().int().min(1000).max(50_000).multipleOf(100) }).parse(req.body);
  await boostAndRetry(id.parse(req.params.id), me(req).id, body.amountPaise);
  res.json(toJobView(await getJobRow(req.params.id), 'customer'));
});

customerRouter.post('/:id/quote/approve', async (req, res) => {
  await decideQuote(id.parse(req.params.id), me(req).id, 'approved');
  res.json({ ok: true });
});

customerRouter.post('/:id/quote/decline', async (req, res) => {
  await decideQuote(id.parse(req.params.id), me(req).id, 'declined');
  res.json({ ok: true });
});

customerRouter.post('/:id/rate', async (req, res) => {
  const body = z.object({ stars: z.number().int().min(1).max(5), comment: z.string().max(500).optional() }).parse(req.body);
  await rateJob(id.parse(req.params.id), me(req).id, body.stars, body.comment);
  res.json({ ok: true });
});
