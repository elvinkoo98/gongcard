const { Pool } = require('pg');
const fs = require('node:fs');
const path = require('node:path');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
});

async function init() {
  const sqlPath = path.join(__dirname, 'init.sql');
  if (!fs.existsSync(sqlPath)) return;
  const sql = fs.readFileSync(sqlPath, 'utf8');
  if (!sql.trim()) return;
  // Run the SQL as a single query. The SQL file uses CREATE TABLE IF NOT EXISTS so this is safe.
  await pool.query(sql);

  // Seed default users if none exist
  try {
    const res = await pool.query('SELECT COUNT(*) AS count FROM users');
    const count = Number(res.rows[0].count || 0);
    if (count === 0) {
      const { hashPassword } = require('./auth');
      const adminEmail = process.env.ADMIN_EMAIL || 'admin@workproof.local';
      const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
      const adminName = process.env.ADMIN_NAME || 'Admin';

      const ceoEmail = process.env.CEO_EMAIL || 'ceo@workproof.local';
      const ceoPassword = process.env.CEO_PASSWORD || 'ceo123';
      const ceoName = process.env.CEO_NAME || 'CEO';

      const workerEmail = process.env.WORKER_EMAIL || 'worker@workproof.local';
      const workerPassword = process.env.WORKER_PASSWORD || 'worker123';
      const workerName = process.env.WORKER_NAME || 'Worker';

      const now = new Date().toISOString();

      await pool.query(
        `INSERT INTO users (id, name, email, role, password_hash, active, created_at, updated_at)
         VALUES
         ($1,$2,$3,$4,$5,$6,$7,$8),
         ($9,$10,$11,$12,$13,$14,$15,$16),
         ($17,$18,$19,$20,$21,$22,$23,$24)`,
        [
          'user-admin', adminName, adminEmail.toLowerCase(), 'admin', hashPassword(adminPassword), true, now, now,
          'user-ceo', ceoName, ceoEmail.toLowerCase(), 'ceo', hashPassword(ceoPassword), true, now, now,
          'user-worker', workerName, workerEmail.toLowerCase(), 'worker', hashPassword(workerPassword), true, now, now
        ]
      );

      console.log('Seeded default users: admin, ceo, worker');
    }
  } catch (err) {
    console.error('Error during DB seeding', err);
  }

  // Seed demo companies/projects/records if none exist
  try {
    const compRes = await pool.query('SELECT COUNT(*) AS count FROM companies');
    const compCount = Number(compRes.rows[0].count || 0);
    if (compCount === 0) {
      const now = new Date().toISOString();
      await pool.query(`INSERT INTO companies (id, name, contact, created_at, updated_at) VALUES
        ($1,$2,$3,$4,$5),
        ($6,$7,$8,$9,$10)
      `, [
        'company-1','Acme Manufacturing','Ms. Tan', now, now,
        'company-2','Northstar Clinic','Mr. Lim', now, now
      ]);

      await pool.query(`INSERT INTO projects (id, company_id, name, reference, created_at, updated_at) VALUES
        ($1,$2,$3,$4,$5,$6),
        ($7,$8,$9,$10,$11,$12),
        ($13,$14,$15,$16,$17,$18)
      `, [
        'project-1','company-1','Factory Network Upgrade','ACM-NET-2026',now,now,
        'project-2','company-1','Preventive Maintenance','ACM-PM',now,now,
        'project-3','company-2','Queue System Support','NS-QMS',now,now
      ]);

      const tasks = JSON.stringify([
        { text: 'Checked router failover and replaced faulty patch cable', source: 'Manual' },
        { text: 'Customer requested Wi-Fi coverage test for packing area', source: 'Customer' }
      ]);

      await pool.query(`INSERT INTO records (id, date, company_id, project_id, work_type, start_time, end_time, tasks, notes, rate, currency, billable, billing_reviewed, client_name, signature, created_by, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`, [
        'record-1', new Date().toISOString().slice(0,10), 'company-1','project-1','Site Visit','09:30','12:15', tasks, 'Connection restored. Packing area needs one additional access point.', 0, 'MYR', false, false, 'Ms. Tan', '', 'user-worker', now, now
      ]);

      console.log('Seeded demo companies, projects, and records');
    }
  } catch (err) {
    console.error('Error seeding demo data', err);
  }
}

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
  init,
  close: () => pool.end()
};
