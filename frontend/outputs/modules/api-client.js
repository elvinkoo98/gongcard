import { getApiBase } from './config.js';

function buildUrl(path) {
  const base = (getApiBase() || '').trim();
  if (!base) return path;
  // If path is an absolute URL already, return as-is
  if (/^https?:\/\//i.test(path)) return path;
  // If path starts with '/', join to base
  return `${base.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
}

async function requestJson(path, { method = 'GET', body, headers } = {}) {
  const options = {
    method,
    headers: { 'Content-Type': 'application/json', ...(headers || {}) }
  };

  // Include credentials so cookies (session) are sent cross-origin when allowed
  options.credentials = 'include';

  if (body !== undefined) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(buildUrl(path), options);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || 'Request failed');
  }

  return data;
}

async function getSession() {
  return requestJson('/api/session');
}

async function login(email, password) {
  return requestJson('/api/login', { method: 'POST', body: { email, password } });
}

async function logout() {
  return requestJson('/api/logout', { method: 'POST' });
}

async function getData() {
  return requestJson('/api/data');
}

async function createCompany(payload) {
  return requestJson('/api/companies', { method: 'POST', body: payload });
}

async function createProject(payload) {
  return requestJson('/api/projects', { method: 'POST', body: payload });
}

async function saveRecord(payload) {
  return requestJson('/api/records', { method: 'POST', body: payload });
}

async function setBilling(id, payload) {
  return requestJson(`/api/records/${id}/billing`, { method: 'PATCH', body: payload });
}

async function createUser(payload) {
  return requestJson('/api/users', { method: 'POST', body: payload });
}

async function updateUser(id, payload) {
  return requestJson(`/api/users/${id}`, { method: 'PATCH', body: payload });
}

async function deleteRecord(id) {
  return requestJson(`/api/records/${id}`, { method: 'DELETE' });
}

export {
  getSession,
  login,
  logout,
  getData,
  createCompany,
  createProject,
  saveRecord,
  setBilling,
  createUser,
  updateUser,
  deleteRecord
};
