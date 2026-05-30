require('dotenv').config();
const mysql = require('mysql2/promise');

(async function(){
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'root123',
    database: process.env.DB_NAME || 'job_automation'
  });

  try {
    console.log('Connected to DB');
    // Add google_id and github_id if missing (check information_schema for compatibility)
    const [cols] = await conn.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = ? AND table_name = 'users' AND column_name IN ('google_id','github_id')",
      [process.env.DB_NAME || 'job_automation']
    );
    const existing = cols.map(r => r.COLUMN_NAME || r.column_name);

    if (!existing.includes('google_id')) {
      await conn.query("ALTER TABLE users ADD COLUMN google_id VARCHAR(255) DEFAULT NULL");
      console.log('Added column: google_id');
    } else {
      console.log('Column exists: google_id');
    }

    if (!existing.includes('github_id')) {
      await conn.query("ALTER TABLE users ADD COLUMN github_id VARCHAR(255) DEFAULT NULL");
      console.log('Added column: github_id');
    } else {
      console.log('Column exists: github_id');
    }
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  } finally {
    await conn.end();
  }
})();
