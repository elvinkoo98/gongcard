const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const config = require('./lib/config');
const { makeId, hashPassword, verifyPassword } = require('./lib/auth');
const { readDb, writeDb, normalizeDb, saveRecordToDb, ensureDatabase, getDatabaseInfo } = require('./lib/database');
const { loadSessions, getSession, setSession, deleteSession } = require('./lib/sessions');

const publicDir = path.join(config.rootDir, 'outputs');

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    active: user.active
  };
}

function parseCookies(req) {
  return Object.fromEntries(
    String(req.headers.cookie || '')
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const index = part.indexOf('=');
        return [part.slice(0, index), decodeURIComponent(part.slice(index + 1))];
      })
  );
}

function isSecureRequest(req) {
  if (!config.trustProxy) return false;
  const forwarded = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return forwarded === 'https';
}

function buildSessionCookie(token, { remove = false, req } = {}) {
  const parts = [
    `session=${remove ? '' : encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax'
  ];

  if (remove) {
    parts.push('Max-Age=0');
  }

  if ((req && isSecureRequest(req)) || config.isProduction) {
    parts.push('Secure');
  }

  return parts.join('; ');
}

async function currentUser(req) {
  const token = parseCookies(req).session;
  const session = getSession(token);
  if (!session) return null;
  const db = normalizeDb(await readDb());
  const user = db.users.find((item) => item.id === session.userId && item.active);
  return user || null;
}

function canAccess(user, roles) {
  return user && roles.includes(user.role);
}

function sendJson(res, status, data, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(JSON.stringify(data));
}

function sendError(res, status, message) {
  sendJson(res, status, { error: message });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 8_000_000) {
        reject(new Error('Request body is too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
  });
}

function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const requested = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  const filePath = path.normalize(path.join(publicDir, requested));

  if (!filePath.startsWith(publicDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    res.writeHead(200, { 'Content-Type': mimeTypes[path.extname(filePath)] || 'application/octet-stream' });
    res.end(content);
  });
}

async function handleApi(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const user = await currentUser(req);

  if (req.method === 'GET' && url.pathname === '/api/health') {
    const info = await getDatabaseInfo();
    sendJson(res, 200, {
      ok: true,
      environment: config.nodeEnv,
      demoMode: !config.isProduction,
      database: {
        ready: true,
        users: info.users,
        companies: info.companies,
        records: info.records
      }
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/login') {
    const body = await readBody(req);
    const db = normalizeDb(await readDb());
    const found = db.users.find((item) => item.email.toLowerCase() === String(body.email || '').toLowerCase() && item.active);
    if (!found || !verifyPassword(String(body.password || ''), found.passwordHash)) {
      sendError(res, 401, 'Invalid email or password');
      return;
    }

    const token = crypto.randomBytes(32).toString('hex');
    setSession(token, { userId: found.id, createdAt: Date.now() });
    sendJson(res, 200, { user: publicUser(found) }, {
      'Set-Cookie': buildSessionCookie(token, { req })
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/logout') {
    const token = parseCookies(req).session;
    deleteSession(token);
    sendJson(res, 200, { ok: true }, { 'Set-Cookie': buildSessionCookie('', { remove: true, req }) });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/session') {
    sendJson(res, user ? 200 : 401, { user: publicUser(user) });
    return;
  }

  if (!user) {
    sendError(res, 401, 'Please log in');
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/data') {
    const db = normalizeDb(await readDb());
    sendJson(res, 200, {
      user: publicUser(user),
      users: (user.role === 'admin' || user.role === 'ceo') ? db.users.map(publicUser) : [],
      companies: db.companies,
      records: db.records
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/users') {
    if (!canAccess(user, ['admin'])) {
      sendError(res, 403, 'Admin access required');
      return;
    }

    const body = await readBody(req);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const role = String(body.role || '').trim();
    const password = String(body.password || '');

    if (!name || !email || !['ceo', 'worker'].includes(role) || password.length < 6) {
      sendError(res, 400, 'Name, email, role, and a 6 character password are required');
      return;
    }

    const db = normalizeDb(await readDb());
    if (db.users.some((item) => item.email.toLowerCase() === email)) {
      sendError(res, 409, 'This email already exists');
      return;
    }

    const newUser = {
      id: makeId('user'),
      name,
      email,
      role,
      passwordHash: hashPassword(password),
      active: true,
      createdAt: new Date().toISOString()
    };
    db.users.push(newUser);
    await writeDb(db);
    sendJson(res, 201, { user: publicUser(newUser) });
    return;
  }

  if (req.method === 'PATCH' && url.pathname.startsWith('/api/users/')) {
    if (!canAccess(user, ['admin'])) {
      sendError(res, 403, 'Admin access required');
      return;
    }

    const segments = url.pathname.split('/').filter(Boolean);
    const userId = segments[2];
    if (!userId) {
      sendError(res, 400, 'User id is required');
      return;
    }

    const body = await readBody(req);
    const db = normalizeDb(await readDb());
    const existingUser = db.users.find((item) => item.id === userId);
    if (!existingUser) {
      sendError(res, 404, 'User not found');
      return;
    }

    const nextRole = String(body.role || existingUser.role || '').trim();
    const nextName = String(body.name || existingUser.name || '').trim();
    const nextEmail = String(body.email || existingUser.email || '').trim().toLowerCase();
    const nextActive = body.active !== undefined ? Boolean(body.active) : existingUser.active !== false;

    if (!nextName || !nextEmail || !['ceo', 'worker', 'admin'].includes(nextRole)) {
      sendError(res, 400, 'Valid name, email, and role are required');
      return;
    }

    if (db.users.some((item) => item.id !== existingUser.id && item.email.toLowerCase() === nextEmail)) {
      sendError(res, 409, 'This email already exists');
      return;
    }

    if (body.password) {
      existingUser.passwordHash = hashPassword(String(body.password));
    }

    existingUser.name = nextName;
    existingUser.email = nextEmail;
    existingUser.role = nextRole;
    existingUser.active = nextActive;
    existingUser.updatedAt = new Date().toISOString();

    await writeDb(db);
    sendJson(res, 200, { user: publicUser(existingUser) });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/companies') {
    if (!canAccess(user, ['admin', 'ceo', 'worker'])) {
      sendError(res, 403, 'Access denied');
      return;
    }

    const body = await readBody(req);
    const name = String(body.name || '').trim();
    if (!name) {
      sendError(res, 400, 'Company name is required');
      return;
    }

    const db = normalizeDb(await readDb());
    db.companies.push({
      id: makeId('company'),
      name,
      contact: String(body.contact || '').trim(),
      projects: []
    });
    await writeDb(db);
    sendJson(res, 201, { ok: true });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/projects') {
    if (!canAccess(user, ['admin', 'ceo', 'worker'])) {
      sendError(res, 403, 'Access denied');
      return;
    }

    const body = await readBody(req);
    const db = normalizeDb(await readDb());
    const company = db.companies.find((item) => item.id === body.companyId);
    const name = String(body.name || '').trim();
    if (!company || !name) {
      sendError(res, 400, 'Company and project name are required');
      return;
    }

    company.projects.push({
      id: makeId('project'),
      name,
      reference: String(body.reference || '').trim()
    });
    await writeDb(db);
    sendJson(res, 201, { ok: true });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/records') {
    if (!canAccess(user, ['admin', 'ceo', 'worker'])) {
      sendError(res, 403, 'Access denied');
      return;
    }

    const body = await readBody(req);
    if (!body.date || !body.companyId || !body.projectId || !Array.isArray(body.tasks) || !body.tasks.length) {
      sendError(res, 400, 'Date, company, project, and at least one task are required');
      return;
    }

    const db = normalizeDb(await readDb());
    const record = saveRecordToDb(db, body, user.id);
    await writeDb(db);
    sendJson(res, 201, { record });
    return;
  }

  if (req.method === 'PATCH' && url.pathname.startsWith('/api/records/') && url.pathname.endsWith('/billing')) {
    if (!canAccess(user, ['admin', 'ceo'])) {
      sendError(res, 403, 'CEO or admin access required');
      return;
    }

    const recordId = url.pathname.split('/')[3];
    const body = await readBody(req);
    const db = normalizeDb(await readDb());
    const record = db.records.find((item) => item.id === recordId);
    if (!record) {
      sendError(res, 404, 'Record not found');
      return;
    }
    if (!record.clientName && !record.signature) {
      sendError(res, 400, 'Client must sign before billing can be set');
      return;
    }

    record.rate = Number(body.rate || 0);
    record.currency = String(body.currency || 'MYR').trim().toUpperCase();
    record.billable = Boolean(body.billable);
    record.billingReviewed = true;
    record.updatedAt = new Date().toISOString();
    await writeDb(db);
    sendJson(res, 200, { record });
    return;
  }

  if (req.method === 'DELETE') {
    const segments = url.pathname.split('/').filter(Boolean);
    if (segments[0] === 'api' && segments[1] === 'records' && segments[2]) {
      if (!canAccess(user, ['admin', 'ceo', 'worker'])) {
        sendError(res, 403, 'Access denied');
        return;
      }

      const db = normalizeDb(await readDb());
      const index = db.records.findIndex((item) => item.id === segments[2]);
      if (index === -1) {
        sendError(res, 404, 'Record not found');
        return;
      }
      db.records.splice(index, 1);
      await writeDb(db);
      sendJson(res, 200, { ok: true });
      return;
    }
  }

  sendError(res, 404, 'API route not found');
}

function createServer() {
  const ready = Promise.resolve(ensureDatabase()).then(() => loadSessions({ force: true }));
  return http.createServer(async (req, res) => {
    try {
      await ready;
      if (req.url.startsWith('/api/')) {
        await handleApi(req, res);
      } else {
        serveStatic(req, res);
      }
    } catch (error) {
      sendError(res, 500, error.message || 'Server error');
    }
  });
}

if (require.main === module) {
  const server = createServer();
  server.listen(config.port, config.host, async () => {
    const info = await getDatabaseInfo();
    console.log(`Work Proof Manager running on http://${config.host}:${config.port}`);
    console.log(`Database: ${info.path}`);
    console.log(`Environment: ${config.nodeEnv}`);
  });
}

module.exports = { createServer };
