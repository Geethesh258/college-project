require('dotenv').config();
const mysql = require('mysql2/promise');
(async () => {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'job_automation'
  });
  try {
    const [rows] = await conn.query("SHOW COLUMNS FROM users");
    console.log('COLUMNS:');
    rows.forEach(r => console.log(`${r.Field} | ${r.Type} | ${r.Null} | ${r.Key}`));
  } catch (e) {
    console.error('ERROR:', e.message);
  } finally {
    await conn.end();
  }
})();
