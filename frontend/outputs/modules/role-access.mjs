export const ROLE_HOME = {
  admin: '/pages/admin.html',
  ceo: '/pages/ceo.html',
  worker: '/pages/worker.html'
};

export const ROLE_PAGES = {
  admin: ['admin'],
  ceo: ['ceo'],
  worker: ['worker']
};

export function getHomePage(role) {
  return ROLE_HOME[role] || '/';
}

export function canAccessPage(role, pageName) {
  return (ROLE_PAGES[role] || []).includes(pageName);
}
