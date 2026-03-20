const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const pool = require('../db/pool');

const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, uuidv4() + ext);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE || '20971520'),
  },
  fileFilter: (req, file, cb) => {
    // Allow all reasonable types
    cb(null, true);
  },
});

async function uploadFile(req, res) {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  const { comment } = req.body;
  const userId = req.session.userId;

  // Check image size limit separately
  const isImage = req.file.mimetype.startsWith('image/');
  const maxImageSize = parseInt(process.env.MAX_IMAGE_SIZE || '3145728');
  if (isImage && req.file.size > maxImageSize) {
    fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: 'Image too large (max 3MB)' });
  }

  const result = await pool.query(
    `INSERT INTO attachments (uploader_id, original_filename, stored_filename, mime_type, file_size, comment)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [userId, req.file.originalname, req.file.filename, req.file.mimetype, req.file.size, comment || null]
  );

  return res.status(201).json(result.rows[0]);
}

async function serveFile(req, res) {
  const { id } = req.params;
  const userId = req.session.userId;

  const result = await pool.query(
    `SELECT a.*, m.room_id, m.dm_channel_id FROM attachments a
     JOIN messages m ON m.id=a.message_id
     WHERE a.id=$1`,
    [id]
  );
  if (!result.rows.length) return res.status(404).json({ error: 'File not found' });

  const att = result.rows[0];

  // Access control
  if (att.room_id) {
    const member = await pool.query('SELECT 1 FROM memberships WHERE room_id=$1 AND user_id=$2', [att.room_id, userId]);
    if (!member.rows.length) return res.status(403).json({ error: 'Access denied' });
  } else if (att.dm_channel_id) {
    const chan = await pool.query('SELECT * FROM dm_channels WHERE id=$1', [att.dm_channel_id]);
    if (!chan.rows.length) return res.status(404).json({ error: 'Not found' });
    const c = chan.rows[0];
    if (c.user1_id !== userId && c.user2_id !== userId) return res.status(403).json({ error: 'Access denied' });
  } else {
    return res.status(403).json({ error: 'Access denied' });
  }

  const filePath = path.join(UPLOAD_DIR, att.stored_filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File not on disk' });

  res.setHeader('Content-Disposition', `attachment; filename="${att.original_filename}"`);
  res.setHeader('Content-Type', att.mime_type);
  return res.sendFile(path.resolve(filePath));
}

module.exports = { upload, uploadFile, serveFile };
