import { Pool, PoolClient } from 'pg';
import { config } from '../config';

export const pool = new Pool({ connectionString: config.DATABASE_URL, max: 10 });

/** Run `fn` inside a transaction; commits on success, rolls back on throw. */
export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
