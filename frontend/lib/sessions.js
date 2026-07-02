const fs = require('node:fs');
const path = require('node:path');
const config = require('./config');

const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
let sessions = new Map();
let loaded = false;

function ensureDataDir() {
  fs.mkdirSync(config.dataDir, { recursive: true });
}

function loadSessions({ force = false } = {}) {
  if (loaded && !force) return;

  ensureDataDir();
  if (!fs.existsSync(config.sessionsPath)) {
    sessions = new Map();
    loaded = true;
    return;
  }

  try {
    const raw = JSON.parse(fs.readFileSync(config.sessionsPath, 'utf8'));
    const now = Date.now();
    sessions = new Map(
      Object.entries(raw).filter(([, session]) => now - Number(session.createdAt || 0) < SESSION_MAX_AGE_MS)
    );
  } catch {
    sessions = new Map();
  }

  loaded = true;
  persistSessions();
}

function persistSessions() {
  ensureDataDir();
  const tempPath = `${config.sessionsPath}.tmp`;
  const payload = Object.fromEntries(sessions);
  fs.writeFileSync(tempPath, JSON.stringify(payload, null, 2));
  fs.renameSync(tempPath, config.sessionsPath);
}

function getSession(token) {
  loadSessions();
  if (!token) return null;

  const session = sessions.get(token);
  if (!session) return null;

  if (Date.now() - Number(session.createdAt || 0) >= SESSION_MAX_AGE_MS) {
    sessions.delete(token);
    persistSessions();
    return null;
  }

  return session;
}

function setSession(token, session) {
  loadSessions();
  sessions.set(token, session);
  persistSessions();
}

function deleteSession(token) {
  loadSessions();
  if (!token) return;
  sessions.delete(token);
  persistSessions();
}

module.exports = {
  loadSessions,
  getSession,
  setSession,
  deleteSession
};
