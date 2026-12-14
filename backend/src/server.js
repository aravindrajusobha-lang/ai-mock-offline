import { createServer } from 'node:http';
import { createApp } from './app.js';
import { config } from './config.js';
import { db } from './db/index.js';
import { seedPortalCatalog } from './data/portalCatalogSeed.js';

if (process.env.NODE_ENV === 'production' && !config.jwtSecret) {
  throw new Error('INTELLIMOCK_JWT_SECRET is required in production.');
}
if (config.jwtSecret && Buffer.byteLength(config.jwtSecret) < 32) {
  throw new Error('INTELLIMOCK_JWT_SECRET must contain at least 32 bytes.');
}

const portalBookCount = db.prepare('SELECT COUNT(*) AS count FROM portal_books').get().count;
if (portalBookCount === 0) {
  const seeded = seedPortalCatalog(db);
  console.log(`Seeded the initial portal catalog with ${seeded.books} books.`);
}

const app = createApp({ db, config });
const server = createServer(app);

server.on('error', (error) => {
  console.error(`Backend failed to listen: ${error.message}`);
  db.close();
  process.exitCode = 1;
});

server.listen(config.port, config.host, () => {
  const address = server.address();
  console.log(JSON.stringify({ event: 'listening', host: config.host, port: address.port }));
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
