const fs = require('node:fs');
const path = require('node:path');

const rootDir = path.resolve(__dirname, '..');
const legacyDataDir = path.join(rootDir, 'work');
const modernDataDir = path.join(rootDir, 'data');

function resolveDataDir() {
  if (process.env.DATA_DIR) {
    return path.resolve(process.env.DATA_DIR);
  }

  if (fs.existsSync(path.join(legacyDataDir, 'database.json'))) {
    return legacyDataDir;
  }

  return modernDataDir;
}

const dataDir = resolveDataDir();
const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

const config = {
  rootDir,
  dataDir,
  dbPath: process.env.DATABASE_PATH || path.join(dataDir, 'database.json'),
  sessionsPath: path.join(dataDir, 'sessions.json'),
  port: Number(process.env.PORT || 4173),
  host: process.env.HOST || '0.0.0.0',
  nodeEnv,
  isProduction,
  trustProxy: process.env.TRUST_PROXY === 'true' || isProduction,
  includeDemoData: process.env.INCLUDE_DEMO_DATA === 'true' || !isProduction,
  databaseUrl: process.env.DATABASE_URL || process.env.PG_CONNECTION_STRING || null,
  databaseSsl: process.env.DATABASE_SSL === 'true',
  adminEmail: process.env.ADMIN_EMAIL || 'admin@workproof.local',
  adminPassword: process.env.ADMIN_PASSWORD || 'admin123',
  adminName: process.env.ADMIN_NAME || 'Admin',
  ceoEmail: process.env.CEO_EMAIL || 'ceo@workproof.local',
  ceoPassword: process.env.CEO_PASSWORD || 'ceo123',
  ceoName: process.env.CEO_NAME || 'CEO',
  workerEmail: process.env.WORKER_EMAIL || 'worker@workproof.local',
  workerPassword: process.env.WORKER_PASSWORD || 'worker123',
  workerName: process.env.WORKER_NAME || 'Worker'
};

module.exports = config;
