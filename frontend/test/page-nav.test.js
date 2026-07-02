const test = require('node:test');
const assert = require('node:assert/strict');

async function loadModule() {
  return import('../outputs/modules/page-nav.mjs');
}

test('ceo and worker menus expose company and project sections', async () => {
  const { getMenuSections } = await loadModule();
  assert.deepEqual(getMenuSections('ceo').map((item) => item.id), ['overview', 'companies', 'projects']);
  assert.deepEqual(getMenuSections('worker').map((item) => item.id), ['overview', 'companies', 'projects']);
});
