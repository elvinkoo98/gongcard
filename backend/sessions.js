const db = require('./db');

async function getSession(token) {
  if (!token) return null;
  const res = await db.query('SELECT token, user_id, created_at FROM sessions WHERE token = $1', [token]);
  if (!res.rows.length) return null;
  return res.rows[0];
}

async function setSession(token, userId) {
  const now = new Date().toISOString();
  await db.query(
    `INSERT INTO sessions (token, user_id, created_at) VALUES ($1,$2,$3)
     ON CONFLICT (token) DO UPDATE SET user_id = EXCLUDED.user_id, created_at = EXCLUDED.created_at`,
    [token, userId, now]
  );
}

async function deleteSession(token) {
  if (!token) return;
  await db.query('DELETE FROM sessions WHERE token = $1', [token]);
}

module.exports = { getSession, setSession, deleteSession };
