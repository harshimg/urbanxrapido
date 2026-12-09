import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';

/** Applies every migrations/*.sql file not yet recorded in schema_migrations, in name order. */
export async function migrate(databaseUrl: string, log = console.log) {
  const pool = new Pool({ connectionString: databaseUrl });
  try {
    await pool.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
    );
    const dir = path.join(__dirname, '..', '..', 'migrations');
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
    const { rows } = await pool.query<{ name: string }>('SELECT name FROM schema_migrations');
    const done = new Set(rows.map((r) => r.name));
    for (const file of files) {
      if (done.has(file)) continue;
      const sql = fs.readFileSync(path.join(dir, file), 'utf8');
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
        await client.query('COMMIT');
        log(`applied ${file}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  migrate(process.env.DATABASE_URL!).then(
    () => console.log('migrations up to date'),
    (err) => {
      console.error(err);
      process.exit(1);
    },
  );
}
