import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envFile = path.resolve(__dirname, '../.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const portValue = process.env.INTELLIMOCK_PORT;
const port = portValue === undefined || portValue === '' ? 3737 : Number(portValue);
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  throw new TypeError('INTELLIMOCK_PORT must be an integer between 0 and 65535.');
}

export const config = {
  host: process.env.INTELLIMOCK_HOST || '127.0.0.1',
  port,
  allowLan: process.argv.includes('--allow-lan'),
  dataDir: process.env.INTELLIMOCK_DATA_DIR || (process.platform === 'win32'
    ? path.join(process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE, 'AppData', 'Local'), 'TalkReady')
    : path.join(process.cwd(), 'data')),
  staticDir: process.env.INTELLIMOCK_STATIC_DIR || null,
};

// Ensure data directory exists
if (!fs.existsSync(config.dataDir)) {
  fs.mkdirSync(config.dataDir, { recursive: true });
}

export const paths = {
  dbFile: path.join(config.dataDir, 'talkready.db'),
};
