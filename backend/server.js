const express = require('express');
const db = require('./db');
const sessions = require('./sessions');
const { verifyPassword } = require('./auth');
require('dotenv').config();

const app = express();
app.use(express.json());

// CORS middleware: allow a configurable origin (or auto-detect).
const allowOrigin = process.env.ALLOW_ORIGIN || '*';
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (allowOrigin === 'auto' && origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else {
    res.setHeader('Access-Control-Allow-Origin', allowOrigin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  // Allow credentials so cookies can be sent if origin permits
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }
  next();
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

// API-compatible health route
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.get('/users', async (req, res) => {
  try {
    const result = await db.query('SELECT id, name, email FROM users ORDER BY id');
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching users', err);
    res.status(500).json({ error: 'database error' });
  }
});

// API-compatible users endpoints
app.get('/api/users', async (req, res) => {
  try {
    const result = await db.query('SELECT id, name, email FROM users ORDER BY id');
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching users', err);
    res.status(500).json({ error: 'database error' });
  }
});

app.post('/api/users', async (req, res) => {
  const { name, email } = req.body || {};
  if (!name || !email) return res.status(400).json({ error: 'name and email required' });
  try {
    const id = require('crypto').randomUUID();
    const createdAt = new Date().toISOString();
    const updatedAt = createdAt;
    await db.query(
      'INSERT INTO users (id, name, email, role, password_hash, active, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [id, name, email, 'worker', '', true, createdAt, updatedAt]
    );
    res.status(201).json({ id, name, email });
  } catch (err) {
    console.error('Error creating user', err);
    res.status(500).json({ error: 'database error' });
  }
});

function buildSessionCookie(token, { remove = false, req } = {}) {
  const parts = [
    `session=${remove ? '' : encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax'
  ];
  if (remove) parts.push('Max-Age=0');
  if ((req && req.protocol === 'https') || process.env.NODE_ENV === 'production') {
    parts.push('Secure');
  }
  return parts.join('; ');
}

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'email and password required' });
  try {
    const result = await db.query('SELECT id, name, email, role, password_hash, active FROM users WHERE lower(email) = lower($1)', [email]);
    const user = result.rows[0];
    if (!user || !user.active || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const token = require('crypto').randomBytes(32).toString('hex');
    await sessions.setSession(token, user.id);
    res.setHeader('Set-Cookie', buildSessionCookie(token, { req }));
    res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    console.error('Login error', err);
    res.status(500).json({ error: 'server error' });
  }
});

app.post('/api/logout', async (req, res) => {
  const token = (req.headers.cookie || '').split(';').map(p => p.trim()).find(p => p.startsWith('session='));
  const value = token ? decodeURIComponent(token.split('=')[1]) : null;
  if (value) await sessions.deleteSession(value);
  res.setHeader('Set-Cookie', buildSessionCookie('', { remove: true, req }));
  res.json({ ok: true });
});

app.get('/api/session', async (req, res) => {
  const token = (req.headers.cookie || '').split(';').map(p => p.trim()).find(p => p.startsWith('session='));
  const value = token ? decodeURIComponent(token.split('=')[1]) : null;
  if (!value) return res.status(401).json({ user: null });
  try {
    const s = await sessions.getSession(value);
    if (!s) return res.status(401).json({ user: null });
    const u = await db.query('SELECT id, name, email, role, active FROM users WHERE id = $1', [s.user_id]);
    const user = u.rows[0];
    if (!user || !user.active) return res.status(401).json({ user: null });
    res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    console.error('Session lookup error', err);
    res.status(500).json({ error: 'server error' });
  }
});

app.post('/users', async (req, res) => {
  const { name, email } = req.body;
  if (!name || !email) return res.status(400).json({ error: 'name and email required' });
  try {
    const result = await db.query('INSERT INTO users (name, email) VALUES ($1, $2) RETURNING id, name, email', [name, email]);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error creating user', err);
    res.status(500).json({ error: 'database error' });
  }
});

const port = process.env.PORT || 3000;

async function start() {
  try {
    await db.init();
    app.listen(port, () => console.log(`Server listening on port ${port}`));
  } catch (err) {
    console.error('Failed to initialize database', err);
    process.exit(1);
  }
}

start();
