// End-to-end smoke test against a running API (npm run api) with seeded demo data.
// Run: npx tsx scripts/smoke.ts
import { io } from 'socket.io-client';

const API = process.env.API_URL ?? 'http://localhost:4000';

async function call(method: string, path: string, body?: unknown, token?: string) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${JSON.stringify(json)}`);
  return json;
}

async function login(phone: string, role: string) {
  const { devCode } = await call('POST', '/auth/otp/request', { phone, role });
  return (await call('POST', '/auth/otp/verify', { phone, role, code: devCode, name: 'Smoke' })).token as string;
}

async function main() {
  const provider = await login('+910000000101', 'provider'); // seeded: Ramesh, electrician
  const customer = await login('+919876543210', 'customer');

  const socket = io(API, { auth: { token: provider } });
  await new Promise<void>((ok, fail) => {
    socket.on('connect', () => ok());
    socket.on('connect_error', fail);
  });
  console.log('provider socket connected');

  await call('POST', '/provider/online', { online: true, lat: 12.9392, lng: 77.6275 }, provider);
  const offerPromise = new Promise<any>((ok) => socket.once('offer:new', ok));

  const { services } = await call('GET', '/catalog/categories/electrician/services');
  const fan = services.find((s: any) => s.name === 'Fan installation');
  const job = await call(
    'POST',
    '/jobs',
    { serviceId: fan.id, mode: 'instant', address: '12 5th Cross, Koramangala', area: 'Koramangala', lat: 12.9352, lng: 77.6245 },
    customer,
  );
  console.log('job created:', job.status);

  const offer = await offerPromise;
  console.log('offer received over socket:', offer.serviceName, `₹${offer.earningsPaise / 100}`, `${offer.distanceKm} km`, offer.areaHint);

  const accepted = await call('POST', `/provider/offers/${offer.offerId}/accept`, undefined, provider);
  console.log('accepted:', accepted.status, '| address now visible:', accepted.address);

  await call('POST', `/jobs/${job.id}/cancel`, { reason: 'smoke test cleanup' }, customer).catch(() => {});
  await call('POST', '/provider/online', { online: false }, provider);
  socket.close();
  console.log('SMOKE OK');
}

main().catch((err) => {
  console.error('SMOKE FAILED', err);
  process.exit(1);
});
