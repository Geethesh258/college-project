require('dotenv').config();
const pool = require('../config/database');
(async () => {
  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.query('SHOW COLUMNS FROM users');
    console.log('COLUMNS:');
    rows.forEach(r => console.log(`${r.Field} | ${r.Type} | ${r.Null} | ${r.Key}`));
    conn.release();
  } catch (e) {
    console.error('ERROR:', e.message);
  } finally {
    process.exit(0);
  }
})();
