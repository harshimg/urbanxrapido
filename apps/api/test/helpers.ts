import request from 'supertest';
import { createApp } from '../src/app';
import { pool } from '../src/db/pool';
import { onNotify, type Notification } from '../src/realtime/bus';
import { clearAllTimers, dispatchSettings } from '../src/dispatch/engine';

export const app = createApp();
export const api = () => request(app);

/** Customer's home in Koramangala; providers are placed at a given distance north of it. */
export const HOME = { lat: 12.9352, lng: 77.6245 };
const KM_PER_DEG_LAT = 111.32;
export const north = (km: number) => ({ lat: HOME.lat + km / KM_PER_DEG_LAT, lng: HOME.lng });

export const WAVE_MS = 400;

export function useFastWaves() {
  dispatchSettings.waves.instant = [
    { radiusKm: 3, maxProviders: 3, timeoutMs: WAVE_MS },
    { radiusKm: 6, maxProviders: 5, timeoutMs: WAVE_MS },
  ];
}

export async function resetDb() {
  clearAllTimers();
  await pool.query(
    'TRUNCATE ratings, job_events, job_offers, jobs, provider_skills, providers, otp_codes, users RESTART IDENTITY CASCADE',
  );
}

export function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

let phoneSeq = 9_000_000_000;
export const nextPhone = () => `+91${phoneSeq++}`;

export async function login(role: 'customer' | 'provider' | 'admin', phone = nextPhone(), name = 'Test User') {
  const r1 = await api().post('/auth/otp/request').send({ phone, role }).expect(200);
  const r2 = await api().post('/auth/otp/verify').send({ phone, role, code: r1.body.devCode, name }).expect(200);
  return { token: r2.body.token as string, id: r2.body.user.id as string, phone };
}

export async function categoryId(slug: string) {
  const { rows } = await pool.query('SELECT id FROM categories WHERE slug = $1', [slug]);
  return rows[0].id as string;
}

export async function serviceId(name: string) {
  const { rows } = await pool.query('SELECT id FROM services WHERE name = $1', [name]);
  return rows[0].id as string;
}

/** Registers a provider, approves them (as admin would) and puts them online at `at`. */
export async function onlineProvider(skills: string[], at: { lat: number; lng: number }, name = 'Pro') {
  const p = await login('provider', undefined, name);
  const categoryIds = await Promise.all(skills.map(categoryId));
  await api().post('/provider/profile').set(auth(p.token)).send({ name, categoryIds, idDocNumber: 'XXXX1234' }).expect(200);
  await pool.query(`UPDATE providers SET status = 'approved' WHERE user_id = $1`, [p.id]);
  await api().post('/provider/online').set(auth(p.token)).send({ online: true, ...at }).expect(200);
  return p;
}

export async function bookInstant(customerToken: string, serviceName: string) {
  const res = await api()
    .post('/jobs')
    .set(auth(customerToken))
    .send({ serviceId: await serviceId(serviceName), mode: 'instant', address: '12 5th Cross, Koramangala', area: 'Koramangala', ...HOME })
    .expect(201);
  return res.body as { id: string; status: string };
}

export async function offersFor(token: string) {
  const res = await api().get('/provider/offers').set(auth(token)).expect(200);
  return res.body as { offerId: string; jobId: string; earningsPaise: number; distanceKm: number }[];
}

export async function jobStatus(jobId: string) {
  const { rows } = await pool.query('SELECT status, wave, search_round FROM jobs WHERE id = $1', [jobId]);
  return rows[0] as { status: string; wave: number; search_round: number };
}

export function captureNotifications() {
  const list: Notification[] = [];
  const off = onNotify((n) => list.push(n));
  return { list, off, to: (userId: string, event?: string) => list.filter((n) => n.userId === userId && (!event || n.event === event)) };
}

export async function waitFor(check: () => Promise<boolean> | boolean, timeoutMs = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('waitFor timed out');
}
