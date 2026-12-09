import { Client, Pool } from 'pg';
import { migrate } from '../src/db/migrate';
import { seedCatalog } from '../src/db/catalog';

const ADMIN_URL = 'postgres://uxr:uxr_dev_password@localhost:5433/uxr';
const TEST_URL = 'postgres://uxr:uxr_dev_password@localhost:5433/uxr_test';

/** Fresh test database per run: drop, create, migrate, seed the catalog. */
export default async function setup() {
  const admin = new Client({ connectionString: ADMIN_URL });
  await admin.connect();
  await admin.query('DROP DATABASE IF EXISTS uxr_test WITH (FORCE)');
  await admin.query('CREATE DATABASE uxr_test');
  await admin.end();

  await migrate(TEST_URL, () => {});
  const pool = new Pool({ connectionString: TEST_URL });
  await seedCatalog(pool);
  await pool.end();
}
