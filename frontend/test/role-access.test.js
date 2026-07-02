const test = require('node:test');
const assert = require('node:assert/strict');

async function loadModule() {
  return import('../outputs/modules/role-access.mjs');
}

test('admin home page is the admin workspace only', async () => {
  const { getHomePage, canAccessPage } = await loadModule();
  assert.equal(getHomePage('admin'), '/pages/admin.html');
  assert.equal(canAccessPage('admin', 'admin'), true);
  assert.equal(canAccessPage('admin', 'ceo'), false);
  assert.equal(canAccessPage('admin', 'worker'), false);
});

test('ceo home page is the ceo workspace only', async () => {
  const { getHomePage, canAccessPage } = await loadModule();
  assert.equal(getHomePage('ceo'), '/pages/ceo.html');
  assert.equal(canAccessPage('ceo', 'ceo'), true);
  assert.equal(canAccessPage('ceo', 'admin'), false);
});

test('worker home page is the worker workspace only', async () => {
  const { getHomePage, canAccessPage } = await loadModule();
  assert.equal(getHomePage('worker'), '/pages/worker.html');
  assert.equal(canAccessPage('worker', 'worker'), true);
  assert.equal(canAccessPage('worker', 'ceo'), false);
});

test('every role has a dedicated home page', async () => {
  const { ROLE_HOME } = await loadModule();
  assert.deepEqual(Object.keys(ROLE_HOME).sort(), ['admin', 'ceo', 'worker']);
});
