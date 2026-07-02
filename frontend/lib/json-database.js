const fs = require('node:fs');
const path = require('node:path');
const { makeId, hashPassword } = require('./auth');
const config = require('./config');

const dbPath = config.dbPath;
const dataDir = config.dataDir;

function buildDemoCompanies() {
  return [
    {
      id: 'company-1',
      name: 'Acme Manufacturing',
      contact: 'Ms. Tan',
      projects: [
        { id: 'project-1', name: 'Factory Network Upgrade', reference: 'ACM-NET-2026' },
        { id: 'project-2', name: 'Preventive Maintenance', reference: 'ACM-PM' }
      ]
    },
    {
      id: 'company-2',
      name: 'Northstar Clinic',
      contact: 'Mr. Lim',
      projects: [{ id: 'project-3', name: 'Queue System Support', reference: 'NS-QMS' }]
    }
  ];
}

function buildDemoRecords() {
  return [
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
  ];
}

function seedDatabase() {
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
    companies: config.includeDemoData ? buildDemoCompanies() : [],
    records: config.includeDemoData ? buildDemoRecords() : []
  };
}

function ensureDatabase() {
  fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(dbPath)) {
    writeDb(seedDatabase());
  }
}

function readDb() {
  ensureDatabase();
  return JSON.parse(fs.readFileSync(dbPath, 'utf8'));
}

function writeDb(db) {
  fs.mkdirSync(dataDir, { recursive: true });
  const tempPath = `${dbPath}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(db, null, 2));
  fs.renameSync(tempPath, dbPath);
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

function getDatabaseInfo() {
  ensureDatabase();
  const db = normalizeDb(readDb());
  return {
    path: dbPath,
    dataDir,
    users: db.users.length,
    companies: db.companies.length,
    records: db.records.length,
    includeDemoData: config.includeDemoData,
    isProduction: config.isProduction
  };
}

module.exports = {
  dbPath,
  dataDir,
  ensureDatabase,
  readDb,
  writeDb,
  normalizeDb,
  normalizeRecord,
  saveRecordToDb,
  seedDatabase,
  getDatabaseInfo
};
