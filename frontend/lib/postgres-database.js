const { Pool } = require('pg');
const config = require('./config');
const { makeId, hashPassword } = require('./auth');

const pool = new Pool({
  connectionString: config.databaseUrl,
  ssl: config.databaseSsl ? { rejectUnauthorized: false } : false
});

async function initTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL,
      updated_at TIMESTAMP WITH TIME ZONE NOT NULL
    );

    CREATE TABLE IF NOT EXISTS companies (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      contact TEXT,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL,
      updated_at TIMESTAMP WITH TIME ZONE NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      reference TEXT,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL,
      updated_at TIMESTAMP WITH TIME ZONE NOT NULL
    );

    CREATE TABLE IF NOT EXISTS records (
      id TEXT PRIMARY KEY,
      date DATE NOT NULL,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      work_type TEXT NOT NULL,
      start_time TEXT,
      end_time TEXT,
      tasks JSONB NOT NULL,
      notes TEXT,
      rate NUMERIC NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'MYR',
      billable BOOLEAN NOT NULL DEFAULT FALSE,
      billing_reviewed BOOLEAN NOT NULL DEFAULT FALSE,
      client_name TEXT,
      signature TEXT,
      created_by TEXT NOT NULL REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL,
      updated_at TIMESTAMP WITH TIME ZONE NOT NULL
    );
  `);
}

function normalizeRecord(record) {
  return {
    ...record,
    tasks: Array.isArray(record.tasks) ? record.tasks : [],
    rate: Number(record.rate || 0),
    currency: record.currency || 'MYR',
    billable: Boolean(record.billable),
    billingReviewed: Boolean(record.billingReviewed),
    clientName: record.clientName || '',
    signature: record.signature || ''
  };
}

function normalizeDb(db) {
  return {
    ...db,
    users: Array.isArray(db.users) ? db.users : [],
    companies: Array.isArray(db.companies) ? db.companies : [],
    records: Array.isArray(db.records) ? db.records.map(normalizeRecord) : []
  };
}

function formatDateTime(value) {
  if (!value) return new Date().toISOString();
  return value instanceof Date ? value.toISOString() : String(value);
}

async function ensureDatabase() {
  await initTables();
  const result = await pool.query('SELECT COUNT(*) AS count FROM users');
  if (Number(result.rows[0].count) === 0) {
    await writeDb(seedDatabase());
  }
}

async function readDb() {
  await initTables();
  const [usersRes, companiesRes, projectsRes, recordsRes] = await Promise.all([
    pool.query('SELECT * FROM users ORDER BY created_at'),
    pool.query('SELECT * FROM companies ORDER BY name'),
    pool.query('SELECT * FROM projects ORDER BY name'),
    pool.query('SELECT * FROM records ORDER BY date DESC')
  ]);

  const companies = companiesRes.rows.map((company) => ({
    id: company.id,
    name: company.name,
    contact: company.contact || '',
    createdAt: company.created_at ? company.created_at.toISOString() : null,
    updatedAt: company.updated_at ? company.updated_at.toISOString() : null,
    projects: []
  }));

  for (const project of projectsRes.rows) {
    const company = companies.find((item) => item.id === project.company_id);
    if (company) {
      company.projects.push({
        id: project.id,
        name: project.name,
        reference: project.reference || '',
        createdAt: project.created_at ? project.created_at.toISOString() : null,
        updatedAt: project.updated_at ? project.updated_at.toISOString() : null
      });
    }
  }

  const records = recordsRes.rows.map((record) => ({
    id: record.id,
    date: record.date ? record.date.toISOString().slice(0, 10) : '',
    companyId: record.company_id,
    projectId: record.project_id,
    workType: record.work_type,
    startTime: record.start_time || '',
    endTime: record.end_time || '',
    tasks: Array.isArray(record.tasks) ? record.tasks : [],
    notes: record.notes || '',
    rate: Number(record.rate || 0),
    currency: record.currency || 'MYR',
    billable: record.billable,
    billingReviewed: record.billing_reviewed,
    clientName: record.client_name || '',
    signature: record.signature || '',
    createdBy: record.created_by,
    createdAt: record.created_at ? record.created_at.toISOString() : null,
    updatedAt: record.updated_at ? record.updated_at.toISOString() : null
  }));

  return {
    users: usersRes.rows.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      passwordHash: user.password_hash,
      active: user.active,
      createdAt: user.created_at ? user.created_at.toISOString() : null,
      updatedAt: user.updated_at ? user.updated_at.toISOString() : null
    })),
    companies,
    records
  };
}

async function writeDb(db) {
  const client = await pool.connect();
  const users = Array.isArray(db.users) ? db.users : [];
  const companies = Array.isArray(db.companies) ? db.companies : [];
  const records = Array.isArray(db.records) ? db.records : [];
  const projects = companies.flatMap((company) =>
    Array.isArray(company.projects)
      ? company.projects.map((project) => ({
          ...project,
          companyId: company.id
        }))
      : []
  );

  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM records');
    await client.query('DELETE FROM projects');
    await client.query('DELETE FROM companies');
    await client.query('DELETE FROM users');

    for (const user of users) {
      await client.query(
        `INSERT INTO users (id, name, email, role, password_hash, active, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          user.id,
          user.name,
          user.email,
          user.role,
          user.passwordHash,
          Boolean(user.active),
          formatDateTime(user.createdAt),
          formatDateTime(user.updatedAt)
        ]
      );
    }

    for (const company of companies) {
      await client.query(
        `INSERT INTO companies (id, name, contact, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          company.id,
          company.name,
          company.contact || null,
          formatDateTime(company.createdAt),
          formatDateTime(company.updatedAt)
        ]
      );
    }

    for (const project of projects) {
      await client.query(
        `INSERT INTO projects (id, company_id, name, reference, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          project.id,
          project.companyId,
          project.name,
          project.reference || null,
          formatDateTime(project.createdAt),
          formatDateTime(project.updatedAt)
        ]
      );
    }

    for (const record of records) {
      await client.query(
        `INSERT INTO records (
           id, date, company_id, project_id, work_type,
           start_time, end_time, tasks, notes,
           rate, currency, billable, billing_reviewed,
           client_name, signature, created_by,
           created_at, updated_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)`,
        [
          record.id,
          record.date,
          record.companyId,
          record.projectId,
          record.workType,
          record.startTime || null,
          record.endTime || null,
          JSON.stringify(Array.isArray(record.tasks) ? record.tasks : []),
          record.notes || null,
          Number(record.rate || 0),
          record.currency || 'MYR',
          Boolean(record.billable),
          Boolean(record.billingReviewed),
          record.clientName || null,
          record.signature || null,
          record.createdBy,
          formatDateTime(record.createdAt),
          formatDateTime(record.updatedAt)
        ]
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

function saveRecordToDb(db, record, userId) {
  const existing = db.records.find((item) => item.id === record.id);
  const nextRecord = {
    id: existing?.id || makeId('record'),
    date: record.date,
    companyId: record.companyId,
    projectId: record.projectId,
    workType: record.workType || 'Site Visit',
    startTime: record.startTime || '',
    endTime: record.endTime || '',
    tasks: (record.tasks || []).map((task) => ({
      text: String(task.text || '').trim(),
      source: task.source === 'Customer' ? 'Customer' : 'Manual'
    })).filter((task) => task.text),
    notes: String(record.notes || '').trim(),
    rate: existing?.rate || 0,
    currency: existing?.currency || 'MYR',
    billable: existing?.billable || false,
    billingReviewed: existing?.billingReviewed || false,
    clientName: String(record.clientName || '').trim(),
    signature: record.signature || '',
    createdBy: existing?.createdBy || userId,
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  if (!nextRecord.tasks.length) {
    throw new Error('At least one task is required');
  }

  if (existing) {
    Object.assign(existing, nextRecord);
  } else {
    db.records.push(nextRecord);
  }

  return nextRecord;
}

async function seedDatabase() {
  await initTables();
  return {
    users: [
      {
        id: 'user-admin',
        name: config.adminName,
        email: config.adminEmail.toLowerCase(),
        role: 'admin',
        passwordHash: hashPassword(config.adminPassword),
        active: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: 'user-ceo',
        name: config.ceoName,
        email: config.ceoEmail.toLowerCase(),
        role: 'ceo',
        passwordHash: hashPassword(config.ceoPassword),
        active: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: 'user-worker',
        name: config.workerName,
        email: config.workerEmail.toLowerCase(),
        role: 'worker',
        passwordHash: hashPassword(config.workerPassword),
        active: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    ],
    companies: config.includeDemoData ? [
      {
        id: 'company-1',
        name: 'Acme Manufacturing',
        contact: 'Ms. Tan',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        projects: [
          { id: 'project-1', name: 'Factory Network Upgrade', reference: 'ACM-NET-2026', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
          { id: 'project-2', name: 'Preventive Maintenance', reference: 'ACM-PM', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
        ]
      },
      {
        id: 'company-2',
        name: 'Northstar Clinic',
        contact: 'Mr. Lim',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        projects: [{ id: 'project-3', name: 'Queue System Support', reference: 'NS-QMS', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }]
      }
    ] : [],
    records: config.includeDemoData ? [
      {
        id: 'record-1',
        date: new Date().toISOString().slice(0, 10),
        companyId: 'company-1',
        projectId: 'project-1',
        workType: 'Site Visit',
        startTime: '09:30',
        endTime: '12:15',
        tasks: [
          { text: 'Checked router failover and replaced faulty patch cable', source: 'Manual' },
          { text: 'Customer requested Wi-Fi coverage test for packing area', source: 'Customer' }
        ],
        notes: 'Connection restored. Packing area needs one additional access point.',
        rate: 0,
        currency: 'MYR',
        billable: false,
        billingReviewed: false,
        clientName: 'Ms. Tan',
        signature: '',
        createdBy: 'user-worker',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    ] : []
  };
}

async function getDatabaseInfo() {
  await initTables();
  const [usersRes, companiesRes, recordsRes] = await Promise.all([
    pool.query('SELECT COUNT(*) AS count FROM users'),
    pool.query('SELECT COUNT(*) AS count FROM companies'),
    pool.query('SELECT COUNT(*) AS count FROM records')
  ]);

  return {
    path: config.databaseUrl,
    dataDir: config.dataDir,
    users: Number(usersRes.rows[0].count),
    companies: Number(companiesRes.rows[0].count),
    records: Number(recordsRes.rows[0].count),
    includeDemoData: config.includeDemoData,
    isProduction: config.isProduction
  };
}

module.exports = {
  ensureDatabase,
  readDb,
  writeDb,
  normalizeDb,
  normalizeRecord,
  saveRecordToDb,
  seedDatabase,
  getDatabaseInfo,
  initTables,
  close: async () => pool.end()
};
