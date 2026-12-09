import { pool } from './pool';
import { seedCatalog } from './catalog';

// Demo data for local development: catalog, an admin, and a few approved providers
// around Koramangala, Bengaluru so Instant bookings have someone to match.
const DEMO_CENTER = { lat: 12.9352, lng: 77.6245 };
const DEMO_PROVIDERS = [
  { phone: '+910000000101', name: 'Ramesh K', skills: ['electrician', 'plumber'], dLat: 0.004, dLng: 0.003 },
  { phone: '+910000000102', name: 'Suresh P', skills: ['electrician', 'ac-appliance'], dLat: -0.006, dLng: 0.008 },
  { phone: '+910000000103', name: 'Anita D', skills: ['cleaning', 'salon-women'], dLat: 0.01, dLng: -0.004 },
  { phone: '+910000000104', name: 'Imran S', skills: ['ac-appliance', 'carpenter'], dLat: 0.02, dLng: 0.015 },
  { phone: '+910000000105', name: 'Vikram R', skills: ['plumber', 'carpenter', 'grooming-men'], dLat: -0.015, dLng: -0.01 },
];

async function main() {
  await seedCatalog(pool);

  await pool.query(
    `INSERT INTO users (phone, role, name) VALUES ('+910000000001', 'admin', 'Admin') ON CONFLICT DO NOTHING`,
  );

  for (const p of DEMO_PROVIDERS) {
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO users (phone, role, name) VALUES ($1, 'provider', $2)
       ON CONFLICT (phone, role) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [p.phone, p.name],
    );
    const id = rows[0].id;
    await pool.query(
      `INSERT INTO providers (user_id, status, is_online, location, location_updated_at, rating_sum, rating_count)
       VALUES ($1, 'approved', false, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography, now(), 46, 10)
       ON CONFLICT (user_id) DO NOTHING`,
      [id, DEMO_CENTER.lng + p.dLng, DEMO_CENTER.lat + p.dLat],
    );
    await pool.query(
      `INSERT INTO provider_skills (provider_id, category_id)
       SELECT $1, id FROM categories WHERE slug = ANY($2) ON CONFLICT DO NOTHING`,
      [id, p.skills],
    );
  }

  console.log('Seeded catalog, admin (+910000000001) and demo providers (+910000000101..105).');
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
