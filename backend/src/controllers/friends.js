const pool = require('../db/pool');

async function sendRequest(req, res) {
  const { username } = req.body;
  const requesterId = req.session.userId;

  const target = await pool.query(
    'SELECT id FROM users WHERE username=$1 AND deleted_at IS NULL',
    [username]
  );
  if (target.rows.length === 0) return res.status(404).json({ error: 'User not found' });

  const addresseeId = target.rows[0].id;
  if (addresseeId === requesterId) return res.status(400).json({ error: 'Cannot add yourself' });

  // Check not banned
  const banned = await pool.query(
    'SELECT 1 FROM user_bans WHERE (banner_id=$1 AND banned_id=$2) OR (banner_id=$2 AND banned_id=$1)',
    [requesterId, addresseeId]
  );
  if (banned.rows.length > 0) return res.status(403).json({ error: 'Cannot send friend request' });

  // Ensure canonical order or check both directions
  const existing = await pool.query(
    'SELECT * FROM friendships WHERE (requester_id=$1 AND addressee_id=$2) OR (requester_id=$2 AND addressee_id=$1)',
    [requesterId, addresseeId]
  );
  if (existing.rows.length > 0) {
    const f = existing.rows[0];
    if (f.status === 'accepted') return res.status(409).json({ error: 'Already friends' });
    return res.status(409).json({ error: 'Request already exists' });
  }

  await pool.query(
    'INSERT INTO friendships (requester_id, addressee_id) VALUES ($1, $2)',
    [requesterId, addresseeId]
  );
  return res.status(201).json({ ok: true });
}

async function respondRequest(req, res) {
  const { id } = req.params;
  const { action } = req.body; // 'accept' or 'decline'
  const userId = req.session.userId;

  const result = await pool.query(
    'SELECT * FROM friendships WHERE id=$1 AND addressee_id=$2 AND status=$3',
    [id, userId, 'pending']
  );
  if (result.rows.length === 0) return res.status(404).json({ error: 'Request not found' });

  if (action === 'accept') {
    await pool.query('UPDATE friendships SET status=$1 WHERE id=$2', ['accepted', id]);
    return res.json({ ok: true });
  } else {
    await pool.query('DELETE FROM friendships WHERE id=$1', [id]);
    return res.json({ ok: true });
  }
}

async function removeFriend(req, res) {
  const { userId: targetId } = req.params;
  const userId = req.session.userId;

  await pool.query(
    `DELETE FROM friendships
     WHERE status='accepted'
     AND ((requester_id=$1 AND addressee_id=$2) OR (requester_id=$2 AND addressee_id=$1))`,
    [userId, targetId]
  );
  return res.json({ ok: true });
}

async function listFriends(req, res) {
  const userId = req.session.userId;
  const result = await pool.query(
    `SELECT u.id, u.username, u.avatar_url, p.status AS presence,
            CASE WHEN f.requester_id=$1 THEN f.addressee_id ELSE f.requester_id END AS friend_id
     FROM friendships f
     JOIN users u ON u.id = CASE WHEN f.requester_id=$1 THEN f.addressee_id ELSE f.requester_id END
     LEFT JOIN presence p ON p.user_id = u.id
     WHERE (f.requester_id=$1 OR f.addressee_id=$1) AND f.status='accepted'
     ORDER BY u.username`,
    [userId]
  );
  return res.json(result.rows);
}

async function listRequests(req, res) {
  const userId = req.session.userId;
  const result = await pool.query(
    `SELECT f.id, u.id AS user_id, u.username, u.avatar_url, f.created_at, f.requester_id
     FROM friendships f
     JOIN users u ON u.id = CASE WHEN f.requester_id=$1 THEN f.addressee_id ELSE f.requester_id END
     WHERE (f.requester_id=$1 OR f.addressee_id=$1) AND f.status='pending'
     ORDER BY f.created_at DESC`,
    [userId]
  );
  return res.json(result.rows);
}

async function banUser(req, res) {
  const { userId: targetId } = req.params;
  const userId = req.session.userId;

  if (targetId === userId) return res.status(400).json({ error: 'Cannot ban yourself' });

  await pool.query(
    'INSERT INTO user_bans (banner_id, banned_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [userId, targetId]
  );
  // Remove friendship if exists
  await pool.query(
    `DELETE FROM friendships
     WHERE (requester_id=$1 AND addressee_id=$2) OR (requester_id=$2 AND addressee_id=$1)`,
    [userId, targetId]
  );
  return res.json({ ok: true });
}

async function unbanUser(req, res) {
  const { userId: targetId } = req.params;
  const userId = req.session.userId;

  await pool.query('DELETE FROM user_bans WHERE banner_id=$1 AND banned_id=$2', [userId, targetId]);
  return res.json({ ok: true });
}

async function listBanned(req, res) {
  const userId = req.session.userId;
  const result = await pool.query(
    `SELECT u.id, u.username, ub.created_at AS banned_at
     FROM user_bans ub
     JOIN users u ON u.id = ub.banned_id
     WHERE ub.banner_id=$1`,
    [userId]
  );
  return res.json(result.rows);
}

module.exports = { sendRequest, respondRequest, removeFriend, listFriends, listRequests, banUser, unbanUser, listBanned };
