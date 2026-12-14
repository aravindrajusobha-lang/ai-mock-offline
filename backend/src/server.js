import { createServer } from 'node:http';
import { createApp } from './app.js';
import { config } from './config.js';
import { db } from './db/index.js';
import { connectMongo } from './db/mongo.js';

if (process.env.NODE_ENV === 'production' && !config.jwtSecret) {
  throw new Error('INTELLIMOCK_JWT_SECRET is required in production.');
}
if (config.jwtSecret && Buffer.byteLength(config.jwtSecret) < 32) {
  throw new Error('INTELLIMOCK_JWT_SECRET must contain at least 32 bytes.');
}
if (!config.jwtSecret) {
  console.warn('INTELLIMOCK_JWT_SECRET is unset; development logins will use legacy opaque session tokens.');
}
if (config.mongoUri) {
  connectMongo(config.mongoUri)
    .then(() => console.log('Career library MongoDB connection established.'))
    .catch(error => {
      console.error('Career library MongoDB connection failed; career-library routes are unavailable.', error);
    });
} else {
  console.warn('MONGODB_URI is unset; career-library routes will return 503.');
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
