const { WebSocketServer } = require('ws');
const pool = require('../db/pool');

// Map: userId -> Set of ws clients
const userConnections = new Map();

function setup(server, sessionMiddleware) {
  const wss = new WebSocketServer({ server });

  wss.on('connection', (ws, req) => {
    // Inject session into the WebSocket request
    sessionMiddleware(req, {}, async () => {
      const userId = req.session?.userId;
      if (!userId) {
        ws.close(1008, 'Unauthorized');
        return;
      }

      ws.userId = userId;

      if (!userConnections.has(userId)) {
        userConnections.set(userId, new Set());
      }
      userConnections.get(userId).add(ws);

      await setPresence(userId, 'online');

      ws.on('message', async (data) => {
        try {
          const msg = JSON.parse(data);
          if (msg.type === 'afk') {
            const allAfk = [...userConnections.get(userId)].every(c => c.isAfk);
            if (allAfk) await setPresence(userId, 'afk');
          } else if (msg.type === 'active') {
            ws.isAfk = false;
            await setPresence(userId, 'online');
          } else if (msg.type === 'mark_afk') {
            ws.isAfk = true;
            const allAfk = [...userConnections.get(userId)].every(c => c.isAfk);
            if (allAfk) await setPresence(userId, 'afk');
          }
        } catch (_) {}
      });

      ws.on('close', async () => {
        const conns = userConnections.get(userId);
        if (conns) {
          conns.delete(ws);
          if (conns.size === 0) {
            userConnections.delete(userId);
            await setPresence(userId, 'offline');
          } else {
            const allAfk = [...conns].every(c => c.isAfk);
            if (allAfk) await setPresence(userId, 'afk');
            else await setPresence(userId, 'online');
          }
        }
      });

      ws.on('error', () => {});
    });
  });

  return wss;
}

async function setPresence(userId, status) {
  await pool.query(
    `INSERT INTO presence (user_id, status, last_seen) VALUES ($1, $2, NOW())
     ON CONFLICT (user_id) DO UPDATE SET status=$2, last_seen=NOW()`,
    [userId, status]
  );

  // Get the user's rooms to notify members
  const rooms = await pool.query(
    'SELECT room_id FROM memberships WHERE user_id=$1',
    [userId]
  );

  const payload = JSON.stringify({ type: 'presence', userId, status });

  for (const row of rooms.rows) {
    const members = await pool.query(
      'SELECT user_id FROM memberships WHERE room_id=$1 AND user_id <> $2',
      [row.room_id, userId]
    );
    for (const member of members.rows) {
      sendToUser(member.user_id, payload);
    }
  }

  // Also notify friends
  const friends = await pool.query(
    `SELECT CASE WHEN requester_id=$1 THEN addressee_id ELSE requester_id END AS friend_id
     FROM friendships WHERE (requester_id=$1 OR addressee_id=$1) AND status='accepted'`,
    [userId]
  );
  for (const row of friends.rows) {
    sendToUser(row.friend_id, payload);
  }
}

function sendToUser(userId, payload) {
  const conns = userConnections.get(userId);
  if (!conns) return;
  for (const ws of conns) {
    try {
      if (ws.readyState === ws.OPEN) ws.send(payload);
    } catch (_) {}
  }
}

function broadcast(data) {
  const payload = JSON.stringify(data);

  if (data.type === 'new_message' || data.type === 'message_edited' || data.type === 'message_deleted') {
    const roomId = data.roomId;
    if (roomId) {
      // Send to all connected users in that room
      pool.query('SELECT user_id FROM memberships WHERE room_id=$1', [roomId])
        .then(result => {
          for (const row of result.rows) {
            sendToUser(row.user_id, payload);
          }
        })
        .catch(() => {});
    }
  } else if (data.type === 'new_dm' || data.type === 'message_edited' || data.type === 'message_deleted') {
    if (data.toUserId) sendToUser(data.toUserId, payload);
    if (data.fromUserId) sendToUser(data.fromUserId, payload);
    if (data.dmChannelId && !data.toUserId) {
      // message edit/delete in DM channel
      pool.query('SELECT user1_id, user2_id FROM dm_channels WHERE id=$1', [data.dmChannelId])
        .then(result => {
          if (result.rows.length) {
            sendToUser(result.rows[0].user1_id, payload);
            sendToUser(result.rows[0].user2_id, payload);
          }
        })
        .catch(() => {});
    }
  }
}

function notifyUser(userId, data) {
  sendToUser(userId, JSON.stringify(data));
}

module.exports = { setup, broadcast, notifyUser, sendToUser };
