const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'work-proof-test-'));

const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');

const serverModule = require('../server');
const { seedDatabase, writeDb, readDb } = require('../lib/database');

test('server exposes a reusable HTTP server', async () => {
  assert.equal(typeof serverModule.createServer, 'function');
  const server = serverModule.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/session`);
  assert.equal(response.status, 401);
  server.close();
});

test('health endpoint reports database readiness', async () => {
  writeDb(seedDatabase());
  const server = serverModule.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();

  const response = await fetch(`http://127.0.0.1:${address.port}/api/health`);
  assert.equal(response.status, 200);
  const health = await response.json();
  assert.equal(health.ok, true);
  assert.equal(health.database.ready, true);
  assert.equal(health.database.users >= 3, true);

  server.close();
});

test('admin can update an existing account from the API', async () => {
  writeDb(seedDatabase());
  const server = serverModule.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();

  const loginResponse = await fetch(`http://127.0.0.1:${address.port}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@workproof.local', password: 'admin123' })
  });
  assert.equal(loginResponse.status, 200);
  const cookieHeader = loginResponse.headers.get('set-cookie') || '';
  const cookie = cookieHeader.split(';')[0];

  const createResponse = await fetch(`http://127.0.0.1:${address.port}/api/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ name: 'Alex', email: 'alex@workproof.local', role: 'worker', password: 'worker123' })
  });
  assert.equal(createResponse.status, 201);
  const created = await createResponse.json();

  const updateResponse = await fetch(`http://127.0.0.1:${address.port}/api/users/${created.user.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ name: 'Alex Chen', role: 'ceo', active: false })
  });
  assert.equal(updateResponse.status, 200);
  const updated = await updateResponse.json();
  assert.equal(updated.user.name, 'Alex Chen');
  assert.equal(updated.user.role, 'ceo');
  assert.equal(updated.user.active, false);

  server.close();
});

test('ceo data payload includes the user directory for monthly worker review', async () => {
  writeDb(seedDatabase());
  const server = serverModule.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();

  const loginResponse = await fetch(`http://127.0.0.1:${address.port}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'ceo@workproof.local', password: 'ceo123' })
  });
  assert.equal(loginResponse.status, 200);
  const cookieHeader = loginResponse.headers.get('set-cookie') || '';
  const cookie = cookieHeader.split(';')[0];

  const dataResponse = await fetch(`http://127.0.0.1:${address.port}/api/data`, {
    headers: { Cookie: cookie }
  });
  assert.equal(dataResponse.status, 200);
  const data = await dataResponse.json();
  assert.equal(Array.isArray(data.users), true);
  assert.equal(data.users.some((user) => user.role === 'worker'), true);

  server.close();
});

test('worker can persist a company and project to the database', async () => {
  writeDb(seedDatabase());
  const server = serverModule.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();

  const loginResponse = await fetch(`http://127.0.0.1:${address.port}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'worker@workproof.local', password: 'worker123' })
  });
  assert.equal(loginResponse.status, 200);
  const cookieHeader = loginResponse.headers.get('set-cookie') || '';
  const cookie = cookieHeader.split(';')[0];

  const companyResponse = await fetch(`http://127.0.0.1:${address.port}/api/companies`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ name: 'Probe Co', contact: 'Test' })
  });
  assert.equal(companyResponse.status, 201);

  const dbAfterCompany = readDb();
  const companyId = dbAfterCompany.companies[dbAfterCompany.companies.length - 1].id;

  const projectResponse = await fetch(`http://127.0.0.1:${address.port}/api/projects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ companyId, name: 'Field Setup', reference: 'P-1' })
  });
  assert.equal(projectResponse.status, 201);

  const dbAfterProject = readDb();
  const company = dbAfterProject.companies.find((item) => item.id === companyId);
  assert.equal(company?.projects.some((item) => item.name === 'Field Setup'), true);

  server.close();
});

test('worker can save a signed record and ceo can mark it billable', async () => {
  writeDb(seedDatabase());
  const server = serverModule.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();

  const workerLogin = await fetch(`http://127.0.0.1:${address.port}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'worker@workproof.local', password: 'worker123' })
  });
  assert.equal(workerLogin.status, 200);
  const workerCookie = (workerLogin.headers.get('set-cookie') || '').split(';')[0];

  const companyResponse = await fetch(`http://127.0.0.1:${address.port}/api/companies`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: workerCookie },
    body: JSON.stringify({ name: 'Signed Co', contact: 'Mira' })
  });
  assert.equal(companyResponse.status, 201);

  const dbAfterCompany = readDb();
  const companyId = dbAfterCompany.companies[dbAfterCompany.companies.length - 1].id;

  const projectResponse = await fetch(`http://127.0.0.1:${address.port}/api/projects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: workerCookie },
    body: JSON.stringify({ companyId, name: 'Signature Check', reference: 'SIG-1' })
  });
  assert.equal(projectResponse.status, 201);

  const dbAfterProject = readDb();
  const projectId = dbAfterProject.companies.find((item) => item.id === companyId).projects.at(-1).id;
  const signature = 'data:image/png;base64,c2lnbmVkLXByb2Jl';

  const recordResponse = await fetch(`http://127.0.0.1:${address.port}/api/records`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: workerCookie },
    body: JSON.stringify({
      date: '2026-07-02',
      companyId,
      projectId,
      workType: 'Site Visit',
      startTime: '09:00',
      endTime: '10:00',
      tasks: [{ text: 'Confirmed signature persistence', source: 'Customer' }],
      notes: 'Signed on site',
      clientName: 'Mira Client',
      signature
    })
  });
  assert.equal(recordResponse.status, 201);
  const { record } = await recordResponse.json();
  assert.equal(record.clientName, 'Mira Client');
  assert.equal(record.signature, signature);

  const dataResponse = await fetch(`http://127.0.0.1:${address.port}/api/data`, {
    headers: { Cookie: workerCookie }
  });
  assert.equal(dataResponse.status, 200);
  const data = await dataResponse.json();
  assert.equal(data.records.find((item) => item.id === record.id)?.signature, signature);

  const ceoLogin = await fetch(`http://127.0.0.1:${address.port}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'ceo@workproof.local', password: 'ceo123' })
  });
  assert.equal(ceoLogin.status, 200);
  const ceoCookie = (ceoLogin.headers.get('set-cookie') || '').split(';')[0];

  const billingResponse = await fetch(`http://127.0.0.1:${address.port}/api/records/${record.id}/billing`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: ceoCookie },
    body: JSON.stringify({ rate: 350, currency: 'MYR', billable: true })
  });
  assert.equal(billingResponse.status, 200);
  const billing = await billingResponse.json();
  assert.equal(billing.record.billable, true);
  assert.equal(billing.record.rate, 350);

  server.close();
});

test('sessions survive server restart', async () => {
  writeDb(seedDatabase());
  const server = serverModule.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();

  const loginResponse = await fetch(`http://127.0.0.1:${address.port}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@workproof.local', password: 'admin123' })
  });
  const cookieHeader = loginResponse.headers.get('set-cookie') || '';
  const cookie = cookieHeader.split(';')[0];

  await new Promise((resolve) => server.close(resolve));

  const restartedServer = serverModule.createServer();
  restartedServer.listen(0, '127.0.0.1');
  await once(restartedServer, 'listening');
  const restartedAddress = restartedServer.address();

  const sessionResponse = await fetch(`http://127.0.0.1:${restartedAddress.port}/api/session`, {
    headers: { Cookie: cookie }
  });
  assert.equal(sessionResponse.status, 200);

  restartedServer.close();
});
