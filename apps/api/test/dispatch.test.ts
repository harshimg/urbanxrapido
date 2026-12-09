import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ServerEvents } from '@uxr/shared/types';
import { pool } from '../src/db/pool';
import { clearAllTimers, recoverSearches } from '../src/dispatch/engine';
import {
  api,
  auth,
  bookInstant,
  captureNotifications,
  HOME,
  jobStatus,
  login,
  north,
  offersFor,
  onlineProvider,
  resetDb,
  useFastWaves,
  waitFor,
  WAVE_MS,
} from './helpers';

let notes: ReturnType<typeof captureNotifications>;

beforeEach(async () => {
  useFastWaves();
  await resetDb();
  notes = captureNotifications();
});
afterEach(() => notes.off());
afterAll(async () => {
  clearAllTimers();
  await pool.end();
});

describe('wave 1 targeting', () => {
  it('offers only to approved, online, skilled providers inside the radius', async () => {
    const near = await onlineProvider(['electrician'], north(0.5), 'Near');
    const wrongSkill = await onlineProvider(['cleaning'], north(0.6), 'Cleaner');
    const tooFar = await onlineProvider(['electrician'], north(4.5), 'Far');
    const offline = await onlineProvider(['electrician'], north(1), 'Offline');
    await api().post('/provider/online').set(auth(offline.token)).send({ online: false }).expect(200);

    const customer = await login('customer');
    const job = await bookInstant(customer.token, 'Fan installation');
    expect(job.status).toBe('searching');

    expect(await offersFor(near.token)).toHaveLength(1);
    expect(await offersFor(wrongSkill.token)).toHaveLength(0);
    expect(await offersFor(tooFar.token)).toHaveLength(0); // only reached in wave 2
    expect(await offersFor(offline.token)).toHaveLength(0);

    const [offer] = await offersFor(near.token);
    expect(offer.earningsPaise).toBe(14900);
    expect(offer.distanceKm).toBeCloseTo(0.5, 1);
    expect(notes.to(near.id, ServerEvents.OfferNew)).toHaveLength(1);
    expect(notes.to(customer.id, ServerEvents.JobSearchProgress)[0].payload).toMatchObject({ wave: 1, radiusKm: 3, offered: 1 });
  });

  it('never offers a job to the customer’s own provider account (same phone)', async () => {
    const customer = await login('customer');
    // same phone number registered as a provider, standing right at the customer's door
    const self = await login('provider', customer.phone, 'Self');
    const { rows } = await pool.query(`SELECT id FROM categories WHERE slug = 'electrician'`);
    await api().post('/provider/profile').set(auth(self.token)).send({ name: 'Self', categoryIds: [rows[0].id], idDocNumber: 'XXXX1234' }).expect(200);
    await pool.query(`UPDATE providers SET status = 'approved' WHERE user_id = $1`, [self.id]);
    await api().post('/provider/online').set(auth(self.token)).send({ online: true, ...HOME }).expect(200);

    await bookInstant(customer.token, 'Fan installation');
    expect(await offersFor(self.token)).toHaveLength(0);
  });
});

describe('first accept wins', () => {
  it('lets exactly one of several simultaneous accepts win and revokes the rest', async () => {
    const pros = await Promise.all([0.4, 0.8, 1.2].map((km, i) => onlineProvider(['electrician'], north(km), `Pro${i}`)));
    const customer = await login('customer');
    const job = await bookInstant(customer.token, 'Fan installation');

    const offers = await Promise.all(pros.map(async (p) => (await offersFor(p.token))[0]));
    const results = await Promise.all(
      pros.map((p, i) => api().post(`/provider/offers/${offers[i].offerId}/accept`).set(auth(p.token))),
    );

    const winners = results.filter((r) => r.status === 200);
    const losers = results.filter((r) => r.status === 409);
    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(2);
    for (const l of losers) expect(['already_taken', 'offer_closed']).toContain(l.body.error);

    const winnerIdx = results.findIndex((r) => r.status === 200);
    expect(await jobStatus(job.id)).toMatchObject({ status: 'assigned' });
    const { rows } = await pool.query('SELECT provider_id FROM jobs WHERE id = $1', [job.id]);
    expect(rows[0].provider_id).toBe(pros[winnerIdx].id);
    expect(notes.to(customer.id, ServerEvents.JobUpdated).at(-1)?.payload).toMatchObject({ status: 'assigned' });

    // the customer now sees the start OTP; the provider view never includes it
    const cView = await api().get(`/jobs/${job.id}`).set(auth(customer.token)).expect(200);
    expect(cView.body.startOtp).toMatch(/^\d{4}$/);
    expect(cView.body.provider.name).toBe(`Pro${winnerIdx}`);
    const pView = await api().get(`/provider/jobs/${job.id}`).set(auth(pros[winnerIdx].token)).expect(200);
    expect(pView.body.startOtp).toBeUndefined();
    expect(pView.body.address).toContain('Koramangala');
  });

  it('keeps a busy provider out of new instant jobs', async () => {
    const pro = await onlineProvider(['electrician'], north(0.5));
    const c1 = await login('customer');
    const c2 = await login('customer');
    await bookInstant(c1.token, 'Fan installation');
    const [offer] = await offersFor(pro.token);
    await api().post(`/provider/offers/${offer.offerId}/accept`).set(auth(pro.token)).expect(200);

    await bookInstant(c2.token, 'Switch / socket repair');
    expect(await offersFor(pro.token)).toHaveLength(0);
  });
});

describe('waves, expiry and boost', () => {
  it('widens to wave 2 on timeout, then reports no_provider, then a boost starts a new round', async () => {
    const near = await onlineProvider(['plumber'], north(1), 'Near');
    const far = await onlineProvider(['plumber'], north(4.5), 'Far');
    const customer = await login('customer');
    const job = await bookInstant(customer.token, 'Tap repair');

    expect(await jobStatus(job.id)).toMatchObject({ status: 'searching', wave: 1 });
    expect(await offersFor(far.token)).toHaveLength(0);

    // wave 1 times out → near's offer expires, far gets wave 2
    await waitFor(async () => (await jobStatus(job.id)).wave === 2);
    expect(await offersFor(near.token)).toHaveLength(0);
    expect(notes.to(near.id, ServerEvents.OfferRevoked)[0].payload).toMatchObject({ reason: 'expired' });
    expect(await offersFor(far.token)).toHaveLength(1);

    // wave 2 times out → no_provider
    await waitFor(async () => (await jobStatus(job.id)).status === 'no_provider');

    // boost ₹50 → round 2, both get offered again with higher earnings
    const boosted = await api().post(`/jobs/${job.id}/boost`).set(auth(customer.token)).send({ amountPaise: 5000 }).expect(200);
    expect(boosted.body.boostPaise).toBe(5000);
    expect(await jobStatus(job.id)).toMatchObject({ status: 'searching', search_round: 2, wave: 1 });
    const [again] = await offersFor(near.token);
    expect(again.earningsPaise).toBe(9900 + 5000);
  });

  it('skips empty waves instantly instead of making the customer wait', async () => {
    const far = await onlineProvider(['carpenter'], north(5), 'Far');
    const customer = await login('customer');
    const job = await bookInstant(customer.token, 'Furniture assembly');
    // wave 1 (3 km) has nobody, so wave 2 is already running when booking returns
    expect(await jobStatus(job.id)).toMatchObject({ status: 'searching', wave: 2 });
    expect(await offersFor(far.token)).toHaveLength(1);
  });

  it('goes straight to no_provider when nobody exists in any wave', async () => {
    const customer = await login('customer');
    const job = await bookInstant(customer.token, 'Haircut at home');
    expect(job.status).toBe('no_provider');
  });

  it('moves to the next wave immediately when everyone in the wave skips (no penalty)', async () => {
    const a = await onlineProvider(['electrician'], north(0.5), 'Pro A');
    const b = await onlineProvider(['electrician'], north(1), 'Pro B');
    const c = await onlineProvider(['electrician'], north(4), 'Pro C');
    const customer = await login('customer');
    const job = await bookInstant(customer.token, 'Fan installation');
    const t0 = Date.now();
    for (const p of [a, b]) {
      const [o] = await offersFor(p.token);
      await api().post(`/provider/offers/${o.offerId}/skip`).set(auth(p.token)).expect(200);
    }
    expect(await jobStatus(job.id)).toMatchObject({ wave: 2 });
    expect(Date.now() - t0).toBeLessThan(WAVE_MS);
    expect(await offersFor(c.token)).toHaveLength(1);
  });

  it('cancelling a searching job revokes open offers', async () => {
    const pro = await onlineProvider(['electrician'], north(0.5));
    const customer = await login('customer');
    const job = await bookInstant(customer.token, 'Fan installation');
    await api().post(`/jobs/${job.id}/cancel`).set(auth(customer.token)).send({ reason: 'Changed my mind' }).expect(200);
    expect(await offersFor(pro.token)).toHaveLength(0);
    expect(notes.to(pro.id, ServerEvents.OfferRevoked)[0].payload).toMatchObject({ reason: 'cancelled' });
  });

  it('resumes in-flight searches after a server restart', async () => {
    await onlineProvider(['electrician'], north(0.5));
    await onlineProvider(['electrician'], north(4), 'Wave2');
    const customer = await login('customer');
    const job = await bookInstant(customer.token, 'Fan installation');
    clearAllTimers(); // simulate the process dying mid-wave
    await pool.query(`UPDATE job_offers SET expires_at = now() - interval '1 second' WHERE job_id = $1`, [job.id]);

    expect(await recoverSearches()).toBe(1);
    await waitFor(async () => (await jobStatus(job.id)).wave === 2);
  });
});

describe('job lifecycle (visit + quote)', () => {
  it('runs accept → travel → start OTP → quote → approve → end OTP → rating', async () => {
    const pro = await onlineProvider(['ac-appliance'], north(0.7), 'Imran');
    const customer = await login('customer');
    const job = await bookInstant(customer.token, 'AC repair');
    const [offer] = await offersFor(pro.token);
    await api().post(`/provider/offers/${offer.offerId}/accept`).set(auth(pro.token)).expect(200);

    const P = (path: string, body = {}) => api().post(`/provider/jobs/${job.id}/${path}`).set(auth(pro.token)).send(body);
    await P('en-route').expect(200);
    await P('start', { otp: '0000' }).expect(409); // must arrive first
    await P('arrived').expect(200);

    const { body: before } = await api().get(`/jobs/${job.id}`).set(auth(customer.token));
    await P('start', { otp: before.startOtp === '1111' ? '2222' : '1111' }).expect(400);
    await P('start', { otp: before.startOtp }).expect(200);

    await P('complete', { otp: '0000' }).expect(409); // visit_quote needs a quote decision first
    await P('quote', { items: [{ label: 'Gas top-up', amountPaise: 150000 }, { label: 'Capacitor', amountPaise: 45000 }] }).expect(200);

    const { body: quoted } = await api().get(`/jobs/${job.id}`).set(auth(customer.token));
    expect(quoted.status).toBe('quote_pending');
    expect(quoted.quote.totalPaise).toBe(195000);
    await api().post(`/jobs/${job.id}/quote/approve`).set(auth(customer.token)).expect(200);

    const { body: working } = await api().get(`/jobs/${job.id}`).set(auth(customer.token));
    expect(working.totalPaise).toBe(29900 + 195000);
    await P('complete', { otp: working.endOtp }).expect(200);

    await api().post(`/jobs/${job.id}/rate`).set(auth(customer.token)).send({ stars: 5 }).expect(200);
    await api().post(`/jobs/${job.id}/rate`).set(auth(customer.token)).send({ stars: 1 }).expect(409);

    const { body: me } = await api().get('/provider/me').set(auth(pro.token)).expect(200);
    expect(me.ratingCount).toBe(1);
    expect(me.today).toEqual({ jobs: 1, earningsPaise: 29900 + 195000 });

    const { body: done } = await api().get(`/jobs/${job.id}`).set(auth(customer.token));
    expect(done.events.map((e: { type: string }) => e.type)).toEqual([
      'created', 'wave_started', 'assigned', 'en_route', 'arrived', 'started', 'quote_sent', 'quote_approved', 'completed',
    ]);
  });
});

describe('access control', () => {
  it('enforces roles and ownership', async () => {
    const pro = await onlineProvider(['electrician'], north(0.5));
    const c1 = await login('customer');
    const c2 = await login('customer');
    const job = await bookInstant(c1.token, 'Fan installation');

    await api().get('/jobs').expect(401);
    await api().get('/jobs').set(auth(pro.token)).expect(403);
    await api().get('/admin/stats').set(auth(c1.token)).expect(403);
    await api().get(`/jobs/${job.id}`).set(auth(c2.token)).expect(404);
    await api().post(`/jobs/${job.id}/cancel`).set(auth(c2.token)).send({}).expect(404);

    const [offer] = await offersFor(pro.token);
    const intruder = await onlineProvider(['cleaning'], north(9), 'Intruder');
    await api().post(`/provider/offers/${offer.offerId}/accept`).set(auth(intruder.token)).expect(404);
  });

  it('blocks unapproved providers from going online', async () => {
    const p = await login('provider');
    const { rows } = await pool.query(`SELECT id FROM categories WHERE slug = 'plumber'`);
    await api().post('/provider/profile').set(auth(p.token)).send({ name: 'New Pro', categoryIds: [rows[0].id], idDocNumber: 'XXXX9999' }).expect(200);
    const res = await api().post('/provider/online').set(auth(p.token)).send({ online: true, ...HOME }).expect(403);
    expect(res.body.error).toBe('not_approved');
  });

  it('locks an OTP after 5 wrong attempts and refuses admin sign-up', async () => {
    const phone = '+919812345678';
    const { body } = await api().post('/auth/otp/request').send({ phone, role: 'customer' }).expect(200);
    const wrong = body.devCode === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) await api().post('/auth/otp/verify').send({ phone, role: 'customer', code: wrong }).expect(400);
    await api().post('/auth/otp/verify').send({ phone, role: 'customer', code: body.devCode }).expect(429);

    await api().post('/auth/otp/request').send({ phone, role: 'admin' }).expect(403);
  });
});
