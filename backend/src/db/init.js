const fs = require('fs');
const path = require('path');
const pool = require('./pool');

async function initDb() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  const client = await pool.connect();
  try {
    await client.query(schema);
    console.log('Database schema initialized');
  } catch (err) {
    // If tables already exist, that's fine
    if (!err.message.includes('already exists')) {
      throw err;
    }
  } finally {
    client.release();
  }
}

module.exports = initDb;
