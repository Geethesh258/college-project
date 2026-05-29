require('dotenv').config();
const mysql = require('mysql2/promise');

async function run() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'root123',
    database: process.env.DB_NAME || 'job_automation'
  });

  console.log('Connected to DB for JS migration');

  // Helper to check column existence
  async function hasColumn(table, column) {
    const [rows] = await conn.execute(
      `SELECT COUNT(*) as cnt FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [table, column]
    );
    return rows[0].cnt > 0;
  }

  async function addColumnIfMissing(table, columnDef) {
    const col = columnDef.split(' ')[0];
    const exists = await hasColumn(table, col);
    if (exists) {
      console.log(`- Column ${col} already exists on ${table}`);
      return;
    }
    console.log(`- Adding column ${col} to ${table}`);
    await conn.query(`ALTER TABLE ${table} ADD COLUMN ${columnDef}`);
  }

  try {
    // Columns to add
    await addColumnIfMissing('applications', 'ats_score FLOAT NULL');
    await addColumnIfMissing('applications', 'resume_id INT NULL');
    await addColumnIfMissing('applications', "priority ENUM('low','medium','high') DEFAULT 'medium'");
    await addColumnIfMissing('applications', 'interview_date DATETIME NULL');
    await addColumnIfMissing('applications', "company_logo VARCHAR(512) NULL");
    await addColumnIfMissing('applications', "salary VARCHAR(255) NULL");
    // JSON column may not be supported on older MySQL; fall back to TEXT
    try {
      await addColumnIfMissing('applications', "recruiter_info JSON NULL");
    } catch (e) {
      console.warn('JSON column failed, trying TEXT:', e.message);
      await addColumnIfMissing('applications', "recruiter_info TEXT NULL");
    }
    await addColumnIfMissing('applications', 'user_id INT NULL');
    await addColumnIfMissing('applications', "updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP");

    // Create tables if missing
    await conn.query(`
      CREATE TABLE IF NOT EXISTS saved_jobs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        job_id INT NOT NULL,
        saved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_user_job (user_id, job_id),
        INDEX (user_id),
        INDEX (job_id)
      )
    `);
    console.log('- Ensured table saved_jobs');

    await conn.query(`
      CREATE TABLE IF NOT EXISTS application_notes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        application_id INT NOT NULL,
        user_id INT NULL,
        note TEXT,
        type VARCHAR(50) DEFAULT 'note',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX (application_id)
      )
    `);
    console.log('- Ensured table application_notes');

    await conn.query(`
      CREATE TABLE IF NOT EXISTS reminders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        application_id INT NULL,
        user_id INT NOT NULL,
        title VARCHAR(255),
        message TEXT,
        remind_at DATETIME NOT NULL,
        delivered TINYINT(1) DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX (application_id),
        INDEX (user_id)
      )
    `);
    console.log('- Ensured table reminders');

    await conn.query(`
      CREATE TABLE IF NOT EXISTS recently_viewed (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        job_id INT NOT NULL,
        viewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX (user_id),
        INDEX (job_id)
      )
    `);
    console.log('- Ensured table recently_viewed');

    console.log('\nJS migration completed successfully');
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exitCode = 2;
  } finally {
    await conn.end();
  }
}

run();
