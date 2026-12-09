import http from 'node:http';
import { config } from './config';
import { createApp } from './app';
import { attachRealtime } from './realtime/socket';
import { clearAllTimers, recoverSearches } from './dispatch/engine';
import { pool } from './db/pool';

async function main() {
  const server = http.createServer(createApp());
  const realtime = attachRealtime(server);

  const resumed = await recoverSearches();
  if (resumed) console.log(`[dispatch] resumed ${resumed} in-flight search(es)`);

  server.listen(config.PORT, () => console.log(`API listening on http://localhost:${config.PORT}`));

  const shutdown = async () => {
    clearAllTimers();
    realtime.close();
    server.close();
    await pool.end();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
