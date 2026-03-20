const pool = require('../db/pool');

async function createRoom(req, res) {
  const { name, description, visibility } = req.body;
  const userId = req.session.userId;

  if (!name || name.trim().length === 0) return res.status(400).json({ error: 'Name required' });
  if (!['public', 'private'].includes(visibility)) return res.status(400).json({ error: 'Invalid visibility' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existing = await client.query('SELECT id FROM rooms WHERE name=$1 AND deleted_at IS NULL', [name.trim()]);
    if (existing.rows.length > 0) return res.status(409).json({ error: 'Room name taken' });

    const result = await client.query(
      `INSERT INTO rooms (name, description, visibility, owner_id)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [name.trim(), description || '', visibility, userId]
    );
    const room = result.rows[0];

    await client.query(
      'INSERT INTO memberships (room_id, user_id, role) VALUES ($1, $2, $3)',
      [room.id, userId, 'owner']
    );

    await client.query('COMMIT');
    return res.status(201).json(room);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function listPublicRooms(req, res) {
  const { search } = req.query;
  let query = `
    SELECT r.id, r.name, r.description, r.visibility, r.created_at,
           COUNT(m.user_id)::int AS member_count
    FROM rooms r
    LEFT JOIN memberships m ON m.room_id = r.id
    WHERE r.visibility='public' AND r.deleted_at IS NULL
  `;
  const params = [];
  if (search) {
    params.push(`%${search}%`);
    query += ` AND (r.name ILIKE $${params.length} OR r.description ILIKE $${params.length})`;
  }
  query += ' GROUP BY r.id ORDER BY member_count DESC, r.name';

  const result = await pool.query(query, params);
  return res.json(result.rows);
}

async function getRoom(req, res) {
  const { id } = req.params;
  const userId = req.session.userId;

  const result = await pool.query(
    `SELECT r.*, m.role AS my_role
     FROM rooms r
     LEFT JOIN memberships m ON m.room_id=r.id AND m.user_id=$2
     WHERE r.id=$1 AND r.deleted_at IS NULL`,
    [id, userId]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: 'Room not found' });

  const room = result.rows[0];
  if (room.visibility === 'private' && !room.my_role) {
    return res.status(403).json({ error: 'Access denied' });
  }

  return res.json(room);
}

async function joinRoom(req, res) {
  const { id } = req.params;
  const userId = req.session.userId;

  const room = await pool.query('SELECT * FROM rooms WHERE id=$1 AND deleted_at IS NULL', [id]);
  if (room.rows.length === 0) return res.status(404).json({ error: 'Room not found' });
  if (room.rows[0].visibility === 'private') return res.status(403).json({ error: 'Room is private' });

  const banned = await pool.query('SELECT 1 FROM room_bans WHERE room_id=$1 AND user_id=$2', [id, userId]);
  if (banned.rows.length > 0) return res.status(403).json({ error: 'You are banned from this room' });

  await pool.query(
    'INSERT INTO memberships (room_id, user_id, role) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
    [id, userId, 'member']
  );
  return res.json({ ok: true });
}

async function leaveRoom(req, res) {
  const { id } = req.params;
  const userId = req.session.userId;

  const member = await pool.query('SELECT role FROM memberships WHERE room_id=$1 AND user_id=$2', [id, userId]);
  if (member.rows.length === 0) return res.status(400).json({ error: 'Not a member' });
  if (member.rows[0].role === 'owner') return res.status(400).json({ error: 'Owner cannot leave. Delete the room instead.' });

  await pool.query('DELETE FROM memberships WHERE room_id=$1 AND user_id=$2', [id, userId]);
  return res.json({ ok: true });
}

async function deleteRoom(req, res) {
  const { id } = req.params;
  const userId = req.session.userId;

  const member = await pool.query('SELECT role FROM memberships WHERE room_id=$1 AND user_id=$2', [id, userId]);
  if (member.rows.length === 0 || member.rows[0].role !== 'owner') {
    return res.status(403).json({ error: 'Only owner can delete the room' });
  }

  await pool.query('UPDATE rooms SET deleted_at=NOW() WHERE id=$1', [id]);
  return res.json({ ok: true });
}

async function getRoomMembers(req, res) {
  const { id } = req.params;
  const userId = req.session.userId;

  const member = await pool.query('SELECT 1 FROM memberships WHERE room_id=$1 AND user_id=$2', [id, userId]);
  if (member.rows.length === 0) return res.status(403).json({ error: 'Not a member' });

  const result = await pool.query(
    `SELECT u.id, u.username, u.avatar_url, m.role, m.joined_at, p.status AS presence
     FROM memberships m
     JOIN users u ON u.id=m.user_id
     LEFT JOIN presence p ON p.user_id=u.id
     WHERE m.room_id=$1
     ORDER BY m.role DESC, u.username`,
    [id]
  );
  return res.json(result.rows);
}

async function removeMember(req, res) {
  const { id: roomId, userId: targetId } = req.params;
  const actorId = req.session.userId;

  const [actorMember, targetMember] = await Promise.all([
    pool.query('SELECT role FROM memberships WHERE room_id=$1 AND user_id=$2', [roomId, actorId]),
    pool.query('SELECT role FROM memberships WHERE room_id=$1 AND user_id=$2', [roomId, targetId]),
  ]);

  if (actorMember.rows.length === 0) return res.status(403).json({ error: 'Not a member' });
  const actorRole = actorMember.rows[0].role;
  if (targetMember.rows.length === 0) return res.status(404).json({ error: 'Target not in room' });
  const targetRole = targetMember.rows[0].role;

  if (targetRole === 'owner') return res.status(403).json({ error: 'Cannot remove owner' });
  if (actorRole === 'member') return res.status(403).json({ error: 'No permission' });
  if (actorRole === 'admin' && targetRole === 'admin') return res.status(403).json({ error: 'Admins cannot remove other admins' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM memberships WHERE room_id=$1 AND user_id=$2', [roomId, targetId]);
    await client.query(
      'INSERT INTO room_bans (room_id, user_id, banned_by) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
      [roomId, targetId, actorId]
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  return res.json({ ok: true });
}

async function unbanMember(req, res) {
  const { id: roomId, userId: targetId } = req.params;
  const actorId = req.session.userId;

  const actorMember = await pool.query('SELECT role FROM memberships WHERE room_id=$1 AND user_id=$2', [roomId, actorId]);
  if (actorMember.rows.length === 0) return res.status(403).json({ error: 'Not a member' });
  if (actorMember.rows[0].role === 'member') return res.status(403).json({ error: 'No permission' });

  await pool.query('DELETE FROM room_bans WHERE room_id=$1 AND user_id=$2', [roomId, targetId]);
  return res.json({ ok: true });
}

async function setAdminRole(req, res) {
  const { id: roomId, userId: targetId } = req.params;
  const { role } = req.body; // 'admin' or 'member'
  const actorId = req.session.userId;

  const actorMember = await pool.query('SELECT role FROM memberships WHERE room_id=$1 AND user_id=$2', [roomId, actorId]);
  if (!actorMember.rows.length || actorMember.rows[0].role !== 'owner') {
    return res.status(403).json({ error: 'Only owner can manage admins' });
  }

  const targetMember = await pool.query('SELECT role FROM memberships WHERE room_id=$1 AND user_id=$2', [roomId, targetId]);
  if (!targetMember.rows.length) return res.status(404).json({ error: 'User not in room' });
  if (targetMember.rows[0].role === 'owner') return res.status(400).json({ error: 'Cannot change owner role' });

  if (!['admin', 'member'].includes(role)) return res.status(400).json({ error: 'Invalid role' });

  await pool.query('UPDATE memberships SET role=$1 WHERE room_id=$2 AND user_id=$3', [role, roomId, targetId]);
  return res.json({ ok: true });
}

async function inviteUser(req, res) {
  const { id: roomId } = req.params;
  const { username } = req.body;
  const inviterId = req.session.userId;

  const room = await pool.query('SELECT * FROM rooms WHERE id=$1 AND deleted_at IS NULL', [roomId]);
  if (!room.rows.length) return res.status(404).json({ error: 'Room not found' });
  if (room.rows[0].visibility !== 'private') return res.status(400).json({ error: 'Room is not private' });

  const member = await pool.query('SELECT role FROM memberships WHERE room_id=$1 AND user_id=$2', [roomId, inviterId]);
  if (!member.rows.length) return res.status(403).json({ error: 'Not a member' });

  const target = await pool.query('SELECT id FROM users WHERE username=$1 AND deleted_at IS NULL', [username]);
  if (!target.rows.length) return res.status(404).json({ error: 'User not found' });

  const inviteeId = target.rows[0].id;
  const banned = await pool.query('SELECT 1 FROM room_bans WHERE room_id=$1 AND user_id=$2', [roomId, inviteeId]);
  if (banned.rows.length) return res.status(403).json({ error: 'User is banned from this room' });

  await pool.query(
    'INSERT INTO room_invites (room_id, inviter_id, invitee_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
    [roomId, inviterId, inviteeId]
  );
  return res.json({ ok: true });
}

async function acceptInvite(req, res) {
  const { id: roomId } = req.params;
  const userId = req.session.userId;

  const invite = await pool.query(
    'SELECT * FROM room_invites WHERE room_id=$1 AND invitee_id=$2',
    [roomId, userId]
  );
  if (!invite.rows.length) return res.status(404).json({ error: 'Invite not found' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      'INSERT INTO memberships (room_id, user_id, role) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
      [roomId, userId, 'member']
    );
    await client.query('DELETE FROM room_invites WHERE room_id=$1 AND invitee_id=$2', [roomId, userId]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  return res.json({ ok: true });
}

async function getMyRooms(req, res) {
  const userId = req.session.userId;
  const result = await pool.query(
    `SELECT r.id, r.name, r.description, r.visibility, m.role,
            COUNT(DISTINCT m2.user_id)::int AS member_count
     FROM memberships m
     JOIN rooms r ON r.id=m.room_id
     LEFT JOIN memberships m2 ON m2.room_id=r.id
     WHERE m.user_id=$1 AND r.deleted_at IS NULL
     GROUP BY r.id, r.name, r.description, r.visibility, m.role
     ORDER BY r.name`,
    [userId]
  );
  return res.json(result.rows);
}

async function getMyInvites(req, res) {
  const userId = req.session.userId;
  const result = await pool.query(
    `SELECT ri.id, ri.room_id, r.name AS room_name, r.description, u.username AS inviter_username, ri.created_at
     FROM room_invites ri
     JOIN rooms r ON r.id=ri.room_id
     JOIN users u ON u.id=ri.inviter_id
     WHERE ri.invitee_id=$1`,
    [userId]
  );
  return res.json(result.rows);
}

module.exports = {
  createRoom, listPublicRooms, getRoom, joinRoom, leaveRoom, deleteRoom,
  getRoomMembers, removeMember, unbanMember, setAdminRole,
  inviteUser, acceptInvite, getMyRooms, getMyInvites,
};
