#!/usr/bin/env node
const config = require('../lib/config');
const { ensureDatabase, getDatabaseInfo, seedDatabase, writeDb } = require('../lib/database');

const forceReset = process.argv.includes('--reset');

(async () => {
  if (forceReset) {
    await writeDb(await seedDatabase());
    console.log('Database reset with a fresh production seed.');
  } else {
    await ensureDatabase();
    console.log('Database is ready.');
  }

  const info = await getDatabaseInfo();

  console.log('');
  console.log('Work Proof Manager - database setup');
  console.log('-----------------------------------');
  console.log(`Data folder : ${info.dataDir}`);
  console.log(`Database    : ${info.path}`);
  console.log(`Users       : ${info.users}`);
  console.log(`Companies   : ${info.companies}`);
  console.log(`Records     : ${info.records}`);
  console.log(`Environment : ${config.nodeEnv}`);
  console.log('');
  console.log('Login accounts:');
  console.log(`  Admin  : ${config.adminEmail}`);
  console.log(`  CEO    : ${config.ceoEmail}`);
  console.log(`  Worker : ${config.workerEmail}`);

  if (config.isProduction) {
    console.log('');
    console.log('Production mode: set ADMIN_PASSWORD, CEO_PASSWORD, and WORKER_PASSWORD');
    console.log('in your hosting environment before going live.');
  } else {
    console.log('');
    console.log('Development passwords are in .env.example');
  }

  console.log('');
  console.log('Next step: npm start');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
