const pool = require('../db/pool');
const { broadcast } = require('../websocket/manager');

const PAGE_SIZE = 50;

// ─── Room messages ────────────────────────────────────────────────────────────

async function getRoomMessages(req, res) {
  const { id: roomId } = req.params;
  const { before } = req.query;
  const userId = req.session.userId;

  const member = await pool.query('SELECT 1 FROM memberships WHERE room_id=$1 AND user_id=$2', [roomId, userId]);
  if (!member.rows.length) return res.status(403).json({ error: 'Not a member' });

  let query = `
    SELECT m.id, m.content, m.created_at, m.edited_at, m.reply_to,
           u.id AS sender_id, u.username AS sender_username, u.avatar_url AS sender_avatar,
           (m.deleted_at IS NOT NULL) AS is_deleted,
           json_agg(json_build_object('id', a.id, 'original_filename', a.original_filename,
             'mime_type', a.mime_type, 'file_size', a.file_size, 'comment', a.comment))
             FILTER (WHERE a.id IS NOT NULL) AS attachments
    FROM messages m
    JOIN users u ON u.id=m.sender_id
    LEFT JOIN attachments a ON a.message_id=m.id
    WHERE m.room_id=$1
  `;
  const params = [roomId];

  if (before) {
    params.push(before);
    query += ` AND m.created_at < (SELECT created_at FROM messages WHERE id=$${params.length})`;
  }

  query += ` GROUP BY m.id, u.id ORDER BY m.created_at DESC LIMIT ${PAGE_SIZE}`;

  const result = await pool.query(query, params);
  const messages = result.rows.reverse();

  // Clear unread
  await pool.query(
    `UPDATE unread_counts SET count=0 WHERE user_id=$1 AND room_id=$2`,
    [userId, roomId]
  );

  return res.json(messages);
}

async function sendRoomMessage(req, res) {
  const { id: roomId } = req.params;
  const { content, replyTo, attachmentIds } = req.body;
  const userId = req.session.userId;

  const member = await pool.query('SELECT 1 FROM memberships WHERE room_id=$1 AND user_id=$2', [roomId, userId]);
  if (!member.rows.length) return res.status(403).json({ error: 'Not a member' });

  if (!content?.trim() && !attachmentIds?.length) {
    return res.status(400).json({ error: 'Message cannot be empty' });
  }
  if (content && Buffer.byteLength(content, 'utf8') > 3072) {
    return res.status(400).json({ error: 'Message too long' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const msgResult = await client.query(
      `INSERT INTO messages (room_id, sender_id, content, reply_to)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [roomId, userId, content || '', replyTo || null]
    );
    const message = msgResult.rows[0];

    if (attachmentIds?.length) {
      await client.query(
        `UPDATE attachments SET message_id=$1 WHERE id=ANY($2) AND uploader_id=$3 AND message_id IS NULL`,
        [message.id, attachmentIds, userId]
      );
    }

    // Increment unread for all other members
    await client.query(
      `INSERT INTO unread_counts (user_id, room_id, count)
       SELECT user_id, $1, 1 FROM memberships WHERE room_id=$1 AND user_id <> $2
       ON CONFLICT (user_id, COALESCE(room_id, dm_channel_id))
       DO UPDATE SET count = unread_counts.count + 1`,
      [roomId, userId]
    );

    await client.query('COMMIT');

    const full = await getFullMessage(message.id, client);
    broadcast({ type: 'new_message', roomId, message: full });

    return res.status(201).json(full);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ─── DM messages ──────────────────────────────────────────────────────────────

async function getOrCreateDmChannel(userId1, userId2) {
  const [u1, u2] = userId1 < userId2 ? [userId1, userId2] : [userId2, userId1];

  const existing = await pool.query(
    'SELECT id FROM dm_channels WHERE user1_id=$1 AND user2_id=$2',
    [u1, u2]
  );
  if (existing.rows.length) return existing.rows[0].id;

  const result = await pool.query(
    'INSERT INTO dm_channels (user1_id, user2_id) VALUES ($1,$2) RETURNING id',
    [u1, u2]
  );
  return result.rows[0].id;
}

async function getDmMessages(req, res) {
  const { userId: otherUserId } = req.params;
  const { before } = req.query;
  const userId = req.session.userId;

  // Check friendship and no ban
  const [friendship, banned] = await Promise.all([
    pool.query(
      `SELECT 1 FROM friendships WHERE ((requester_id=$1 AND addressee_id=$2) OR (requester_id=$2 AND addressee_id=$1)) AND status='accepted'`,
      [userId, otherUserId]
    ),
    pool.query(
      'SELECT 1 FROM user_bans WHERE (banner_id=$1 AND banned_id=$2) OR (banner_id=$2 AND banned_id=$1)',
      [userId, otherUserId]
    ),
  ]);

  if (!friendship.rows.length) return res.status(403).json({ error: 'Not friends' });
  if (banned.rows.length) return res.status(403).json({ error: 'Banned' });

  const channelId = await getOrCreateDmChannel(userId, otherUserId);

  let query = `
    SELECT m.id, m.content, m.created_at, m.edited_at, m.reply_to,
           u.id AS sender_id, u.username AS sender_username, u.avatar_url AS sender_avatar,
           (m.deleted_at IS NOT NULL) AS is_deleted,
           json_agg(json_build_object('id', a.id, 'original_filename', a.original_filename,
             'mime_type', a.mime_type, 'file_size', a.file_size, 'comment', a.comment))
             FILTER (WHERE a.id IS NOT NULL) AS attachments
    FROM messages m
    JOIN users u ON u.id=m.sender_id
    LEFT JOIN attachments a ON a.message_id=m.id
    WHERE m.dm_channel_id=$1
  `;
  const params = [channelId];

  if (before) {
    params.push(before);
    query += ` AND m.created_at < (SELECT created_at FROM messages WHERE id=$${params.length})`;
  }

  query += ` GROUP BY m.id, u.id ORDER BY m.created_at DESC LIMIT ${PAGE_SIZE}`;

  const result = await pool.query(query, params);

  await pool.query(
    `UPDATE unread_counts SET count=0 WHERE user_id=$1 AND dm_channel_id=$2`,
    [userId, channelId]
  );

  return res.json(result.rows.reverse());
}

async function sendDmMessage(req, res) {
  const { userId: otherUserId } = req.params;
  const { content, replyTo, attachmentIds } = req.body;
  const userId = req.session.userId;

  const [friendship, banned] = await Promise.all([
    pool.query(
      `SELECT 1 FROM friendships WHERE ((requester_id=$1 AND addressee_id=$2) OR (requester_id=$2 AND addressee_id=$1)) AND status='accepted'`,
      [userId, otherUserId]
    ),
    pool.query(
      'SELECT 1 FROM user_bans WHERE (banner_id=$1 AND banned_id=$2) OR (banner_id=$2 AND banned_id=$1)',
      [userId, otherUserId]
    ),
  ]);

  if (!friendship.rows.length) return res.status(403).json({ error: 'Not friends' });
  if (banned.rows.length) return res.status(403).json({ error: 'Banned' });

  if (!content?.trim() && !attachmentIds?.length) {
    return res.status(400).json({ error: 'Message cannot be empty' });
  }

  const channelId = await getOrCreateDmChannel(userId, otherUserId);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const msgResult = await client.query(
      `INSERT INTO messages (dm_channel_id, sender_id, content, reply_to)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [channelId, userId, content || '', replyTo || null]
    );
    const message = msgResult.rows[0];

    if (attachmentIds?.length) {
      await client.query(
        `UPDATE attachments SET message_id=$1 WHERE id=ANY($2) AND uploader_id=$3 AND message_id IS NULL`,
        [message.id, attachmentIds, userId]
      );
    }

    // Increment unread for recipient
    await client.query(
      `INSERT INTO unread_counts (user_id, dm_channel_id, count) VALUES ($1, $2, 1)
       ON CONFLICT (user_id, COALESCE(room_id, dm_channel_id)) DO UPDATE SET count = unread_counts.count + 1`,
      [otherUserId, channelId]
    );

    await client.query('COMMIT');

    const full = await getFullMessage(message.id, client);
    broadcast({ type: 'new_dm', channelId, toUserId: otherUserId, fromUserId: userId, message: full });

    return res.status(201).json(full);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ─── Edit / Delete ────────────────────────────────────────────────────────────

async function editMessage(req, res) {
  const { msgId } = req.params;
  const { content } = req.body;
  const userId = req.session.userId;

  if (!content?.trim()) return res.status(400).json({ error: 'Content required' });
  if (Buffer.byteLength(content, 'utf8') > 3072) return res.status(400).json({ error: 'Message too long' });

  const result = await pool.query(
    `UPDATE messages SET content=$1, edited_at=NOW() WHERE id=$2 AND sender_id=$3 AND deleted_at IS NULL RETURNING *`,
    [content, msgId, userId]
  );
  if (!result.rows.length) return res.status(403).json({ error: 'Not allowed' });

  const full = await getFullMessage(msgId);
  const msg = result.rows[0];
  const channelKey = msg.room_id ? { type: 'message_edited', roomId: msg.room_id, message: full }
                                 : { type: 'message_edited', dmChannelId: msg.dm_channel_id, message: full };
  broadcast(channelKey);

  return res.json(full);
}

async function deleteMessage(req, res) {
  const { msgId } = req.params;
  const userId = req.session.userId;

  const msg = await pool.query('SELECT * FROM messages WHERE id=$1 AND deleted_at IS NULL', [msgId]);
  if (!msg.rows.length) return res.status(404).json({ error: 'Not found' });

  const m = msg.rows[0];
  let canDelete = m.sender_id === userId;

  if (!canDelete && m.room_id) {
    const member = await pool.query('SELECT role FROM memberships WHERE room_id=$1 AND user_id=$2', [m.room_id, userId]);
    if (member.rows.length && ['admin', 'owner'].includes(member.rows[0].role)) canDelete = true;
  }

  if (!canDelete) return res.status(403).json({ error: 'Not allowed' });

  await pool.query('UPDATE messages SET deleted_at=NOW(), content=NULL WHERE id=$1', [msgId]);

  const channelKey = m.room_id
    ? { type: 'message_deleted', roomId: m.room_id, messageId: msgId }
    : { type: 'message_deleted', dmChannelId: m.dm_channel_id, messageId: msgId };
  broadcast(channelKey);

  return res.json({ ok: true });
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function getFullMessage(msgId, client) {
  const db = client || pool;
  const result = await db.query(
    `SELECT m.id, m.content, m.created_at, m.edited_at, m.reply_to, m.room_id, m.dm_channel_id,
            u.id AS sender_id, u.username AS sender_username, u.avatar_url AS sender_avatar,
            (m.deleted_at IS NOT NULL) AS is_deleted,
            json_agg(json_build_object('id', a.id, 'original_filename', a.original_filename,
              'mime_type', a.mime_type, 'file_size', a.file_size, 'comment', a.comment))
              FILTER (WHERE a.id IS NOT NULL) AS attachments
     FROM messages m
     JOIN users u ON u.id=m.sender_id
     LEFT JOIN attachments a ON a.message_id=m.id
     WHERE m.id=$1
     GROUP BY m.id, u.id`,
    [msgId]
  );
  return result.rows[0];
}

module.exports = {
  getRoomMessages, sendRoomMessage,
  getDmMessages, sendDmMessage,
  editMessage, deleteMessage,
};
