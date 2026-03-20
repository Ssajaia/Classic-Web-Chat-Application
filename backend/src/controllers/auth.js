const bcrypt = require('bcrypt');
const pool = require('../db/pool');

const SALT_ROUNDS = 12;

async function register(req, res) {
  const { email, username, password } = req.body;

  if (!email || !username || !password) {
    return res.status(400).json({ error: 'All fields required' });
  }
  if (username.length < 2 || username.length > 50) {
    return res.status(400).json({ error: 'Username must be 2-50 characters' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  const client = await pool.connect();
  try {
    const existing = await client.query(
      'SELECT id FROM users WHERE email=$1 OR username=$2',
      [email.toLowerCase(), username]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Email or username already taken' });
    }

    const hash = await bcrypt.hash(password, SALT_ROUNDS);
    const result = await client.query(
      `INSERT INTO users (email, username, password_hash)
       VALUES ($1, $2, $3) RETURNING id, username, email`,
      [email.toLowerCase(), username, hash]
    );
    const user = result.rows[0];

    await client.query(
      'INSERT INTO presence (user_id, status) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [user.id, 'offline']
    );

    req.session.userId = user.id;
    req.session.username = user.username;
    await saveSessionMeta(req, client);

    return res.status(201).json({ id: user.id, username: user.username, email: user.email });
  } finally {
    client.release();
  }
}

async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }

  const result = await pool.query(
    'SELECT * FROM users WHERE email=$1 AND deleted_at IS NULL',
    [email.toLowerCase()]
  );
  if (result.rows.length === 0) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const user = result.rows[0];
  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  req.session.userId = user.id;
  req.session.username = user.username;

  const client = await pool.connect();
  try {
    await saveSessionMeta(req, client);
  } finally {
    client.release();
  }

  return res.json({ id: user.id, username: user.username, email: user.email });
}

async function logout(req, res) {
  req.session.destroy((err) => {
    if (err) return res.status(500).json({ error: 'Logout failed' });
    res.clearCookie('connect.sid');
    return res.json({ ok: true });
  });
}

async function me(req, res) {
  const result = await pool.query(
    'SELECT id, username, email, avatar_url, created_at FROM users WHERE id=$1 AND deleted_at IS NULL',
    [req.session.userId]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: 'User not found' });
  return res.json(result.rows[0]);
}

async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Both passwords required' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters' });
  }

  const result = await pool.query('SELECT password_hash FROM users WHERE id=$1', [req.session.userId]);
  const user = result.rows[0];
  const valid = await bcrypt.compare(currentPassword, user.password_hash);
  if (!valid) return res.status(401).json({ error: 'Current password incorrect' });

  const hash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await pool.query('UPDATE users SET password_hash=$1 WHERE id=$2', [hash, req.session.userId]);
  return res.json({ ok: true });
}

async function deleteAccount(req, res) {
  const { password } = req.body;
  if (!password) return res.status(400).json({ error: 'Password required' });

  const result = await pool.query('SELECT password_hash FROM users WHERE id=$1', [req.session.userId]);
  const user = result.rows[0];
  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) return res.status(401).json({ error: 'Incorrect password' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Delete owned rooms (cascade handles messages, memberships, attachments)
    await client.query('UPDATE rooms SET deleted_at=NOW() WHERE owner_id=$1', [req.session.userId]);
    // Soft-delete user
    await client.query('UPDATE users SET deleted_at=NOW() WHERE id=$1', [req.session.userId]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  req.session.destroy(() => {});
  return res.json({ ok: true });
}

async function getSessions(req, res) {
  const result = await pool.query(
    `SELECT sid, ip_address, user_agent, created_at FROM sessions WHERE user_id=$1 ORDER BY created_at DESC`,
    [req.session.userId]
  );
  return res.json(result.rows.map(s => ({
    ...s,
    current: s.sid === req.sessionID,
  })));
}

async function revokeSession(req, res) {
  const { sid } = req.params;
  await pool.query('DELETE FROM sessions WHERE sid=$1 AND user_id=$2', [sid, req.session.userId]);
  return res.json({ ok: true });
}

async function saveSessionMeta(req, client) {
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
  const ua = req.headers['user-agent'] || '';
  await client.query(
    'UPDATE sessions SET user_id=$1, ip_address=$2, user_agent=$3 WHERE sid=$4',
    [req.session.userId, ip, ua, req.sessionID]
  );
}

module.exports = { register, login, logout, me, changePassword, deleteAccount, getSessions, revokeSession };
