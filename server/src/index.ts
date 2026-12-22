import { createApp } from './app.js';
import { config } from './config.js';
import { db } from './db/index.js';
import { seed } from './db/seed.js';

seed();

const server = createApp().listen(config.port, (err?: Error) => {
  if (err) {
    console.error(`[server] Could not start: ${err.message}`);
    process.exit(1);
  }
  console.log(`[server] Listening on http://localhost:${config.port}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
