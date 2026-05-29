/**
 * Ensure all required user columns exist in the database
 * Run this script to set up/fix the users table
 */
const pool = require('../config/database');

async function ensureColumns() {
  const conn = await pool.getConnection();
  try {
    console.log('Checking and creating users table columns...');

    // Get existing columns
    const [columns] = await conn.query('SHOW COLUMNS FROM users');
    const existing = new Set(columns.map(c => c.Field));

    // Define required columns
    const requiredColumns = [
      { name: 'full_name', type: 'VARCHAR(255)', default: 'NULL' },
      { name: 'name', type: 'VARCHAR(255)', default: 'NULL' },
      { name: 'email', type: 'VARCHAR(255)', default: 'NULL' },
      { name: 'password', type: 'VARCHAR(255)', default: 'NULL' },
      { name: 'bio', type: 'TEXT', default: 'NULL' },
      { name: 'headline', type: 'VARCHAR(255)', default: 'NULL' },
      { name: 'phone', type: 'VARCHAR(20)', default: 'NULL' },
      { name: 'linkedin', type: 'VARCHAR(255)', default: 'NULL' },
      { name: 'github', type: 'VARCHAR(255)', default: 'NULL' },
      { name: 'portfolio', type: 'VARCHAR(255)', default: 'NULL' },
      { name: 'location', type: 'VARCHAR(255)', default: 'NULL' },
      { name: 'role_preferences', type: 'TEXT', default: 'NULL' },
      { name: 'skills', type: 'TEXT', default: 'NULL' },
      { name: 'experience', type: 'INT', default: 'NULL' },
      { name: 'salary_range', type: 'VARCHAR(255)', default: 'NULL' },
      { name: 'resume_file', type: 'VARCHAR(500)', default: 'NULL' },
      { name: 'resume_uploaded_at', type: 'TIMESTAMP', default: 'NULL' },
      { name: 'avatar', type: 'VARCHAR(500)', default: 'NULL' },
      { name: 'provider', type: 'VARCHAR(50)', default: "'local'" },
      { name: 'google_id', type: 'VARCHAR(255)', default: 'NULL' },
      { name: 'github_id', type: 'VARCHAR(255)', default: 'NULL' },
      { name: 'reset_token', type: 'VARCHAR(255)', default: 'NULL' },
      { name: 'reset_expires', type: 'TIMESTAMP', default: 'NULL' },
      { name: 'timezone', type: 'VARCHAR(50)', default: "'UTC'" },
      { name: 'notification_preferences', type: 'TEXT', default: 'NULL' },
      { name: 'theme_preference', type: 'VARCHAR(20)', default: "'light'" },
      { name: 'created_at', type: 'TIMESTAMP', default: 'CURRENT_TIMESTAMP' },
      { name: 'updated_at', type: 'TIMESTAMP', default: 'CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP' }
    ];

    // Add missing columns
    for (const col of requiredColumns) {
      if (!existing.has(col.name)) {
        const sql = `ALTER TABLE users ADD COLUMN ${col.name} ${col.type} DEFAULT ${col.default}`;
        try {
          await conn.query(sql);
          console.log(`✓ Added column: ${col.name}`);
        } catch (e) {
          console.log(`✗ Failed to add column ${col.name}:`, e.message);
        }
      } else {
        console.log(`✓ Column exists: ${col.name}`);
      }
    }

    // Ensure unique index on email
    const [indexes] = await conn.query("SHOW INDEXES FROM users WHERE Column_name = 'email' AND Key_name != 'PRIMARY'");
    if (indexes.length === 0) {
      try {
        await conn.query('ALTER TABLE users ADD UNIQUE INDEX idx_email_unique (email)');
        console.log('✓ Added unique index on email');
      } catch (e) {
        if (e.code !== 'ER_DUP_KEYNAME') {
          console.log('✗ Failed to add email index:', e.message);
        } else {
          console.log('✓ Email index already exists');
        }
      }
    }

    console.log('\n✓ User columns migration complete!');
  } catch (e) {
    console.error('Error:', e.message);
  } finally {
    conn.release();
    process.exit(0);
  }
}

ensureColumns();
