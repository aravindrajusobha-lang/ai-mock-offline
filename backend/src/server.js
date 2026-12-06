import { createServer } from 'node:http';
import { createApp } from './app.js';
import { config } from './config.js';
import { db } from './db/index.js';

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
