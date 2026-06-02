require('dotenv').config();
const pool = require('../config/database');
(async () => {
  const connection = await pool.getConnection();
  try {
    const requiredCols = [
      {name:'full_name', type: 'VARCHAR(255) DEFAULT ""'},
      {name:'name', type: 'VARCHAR(255) DEFAULT ""'},
      {name:'email', type: 'VARCHAR(255) NULL'},
      {name:'password', type: 'VARCHAR(255) NULL'},
      {name:'provider', type: "VARCHAR(50) DEFAULT 'local'"},
      {name:'google_id', type: 'VARCHAR(255) NULL'},
      {name:'github_id', type: 'VARCHAR(255) NULL'},
      {name:'avatar', type: 'VARCHAR(255) DEFAULT ""'},
      {name:'linkedin', type: 'VARCHAR(255) DEFAULT ""'},
      {name:'github', type: 'VARCHAR(255) DEFAULT ""'},
      {name:'portfolio', type: 'VARCHAR(255) DEFAULT ""'},
      {name:'role_preferences', type: 'TEXT DEFAULT ""'},
      {name:'skills', type: 'TEXT DEFAULT ""'},
      {name:'experience', type: 'INT NULL'},
      {name:'salary_range', type: 'VARCHAR(100) DEFAULT ""'},
      {name:'location', type: 'VARCHAR(255) DEFAULT ""'},
      {name:'reset_token', type: 'VARCHAR(255) NULL'},
      {name:'reset_expires', type: 'DATETIME NULL'},
      {name:'created_at', type: 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP'}
    ];

    for (const col of requiredCols) {
      const [rows] = await connection.query(
        `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users' AND COLUMN_NAME = ?`,
        [process.env.DB_NAME || 'job_automation', col.name]
      );
      if (rows[0].cnt === 0) {
        console.log(`Adding column ${col.name}`);
        await connection.query(`ALTER TABLE users ADD COLUMN ${col.name} ${col.type}`);
      } else {
        console.log(`Column ${col.name} already exists`);
      }
    }

    // Add unique index on email if not exists
    const [idx] = await connection.query(`SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users' AND INDEX_NAME = 'idx_users_email'`, [process.env.DB_NAME || 'job_automation']);
    if (idx[0].cnt === 0) {
      try {
        await connection.query('ALTER TABLE users ADD UNIQUE INDEX idx_users_email (email)');
        console.log('Added unique index on email');
      } catch (e) {
        console.warn('Could not add unique index on email:', e.message);
      }
    } else {
      console.log('Unique index on email exists');
    }

    console.log('Migration completed');
  } catch (e) {
    console.error('Migration error:', e.message);
  } finally {
    connection.release();
    process.exit(0);
  }
})();
