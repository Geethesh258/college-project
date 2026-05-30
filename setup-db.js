require('dotenv').config();
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

async function setupDatabase() {
  let connection;
  
  try {
    // Connect to MySQL server without specifying a database
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || 'root123'
    });

    console.log('✓ Connected to MySQL server');

    // Create database
    const dbName = process.env.DB_NAME || 'job_automation';
    await connection.query(`CREATE DATABASE IF NOT EXISTS ${dbName}`);
    console.log(`✓ Database '${dbName}' created or already exists`);

    // Select the database
    await connection.query(`USE ${dbName}`);
    console.log(`✓ Selected database '${dbName}'`);

    // Create users table (extended for auth & profile)
    await connection.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) DEFAULT '',
        email VARCHAR(255) UNIQUE,
        password VARCHAR(255),
        avatar VARCHAR(255) DEFAULT '',
        bio TEXT,
        headline VARCHAR(255),
        phone VARCHAR(20),
        linkedin VARCHAR(255) DEFAULT '',
        github VARCHAR(255) DEFAULT '',
        portfolio VARCHAR(255) DEFAULT '',
        role_preferences TEXT,
        skills TEXT,
        experience INT,
        salary_range VARCHAR(255),
        location VARCHAR(255),
        resume_file VARCHAR(500),
        resume_uploaded_at TIMESTAMP NULL DEFAULT NULL,
        provider VARCHAR(50) DEFAULT 'local',
        google_id VARCHAR(255) DEFAULT NULL,
        github_id VARCHAR(255) DEFAULT NULL,
        reset_token VARCHAR(255) DEFAULT NULL,
        reset_expires DATETIME DEFAULT NULL,
        timezone VARCHAR(50) DEFAULT 'UTC',
        notification_preferences TEXT,
        theme_preference VARCHAR(20) DEFAULT 'light',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    console.log('✓ Table "users" created or already exists');

    // Create jobs table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS jobs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255),
        company VARCHAR(255),
        location VARCHAR(255),
        salary VARCHAR(255),
        experience VARCHAR(255),
        skills TEXT,
        job_description TEXT,
        source VARCHAR(255),
        apply_link TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✓ Table "jobs" created or already exists');

    // Create job sources table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS job_sources (
        source_key VARCHAR(50) PRIMARY KEY,
        display_name VARCHAR(120) NOT NULL,
        description TEXT,
        enabled TINYINT(1) DEFAULT 1,
        sort_order INT DEFAULT 0,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    console.log('✓ Table "job_sources" created or already exists');

    await connection.query(`
      CREATE TABLE IF NOT EXISTS job_source_health (
        source_key VARCHAR(50) PRIMARY KEY,
        last_status VARCHAR(20) DEFAULT 'idle',
        last_success_at DATETIME NULL,
        last_failure_at DATETIME NULL,
        last_fetched_count INT DEFAULT 0,
        last_inserted_count INT DEFAULT 0,
        last_error_count INT DEFAULT 0,
        last_error_message TEXT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    console.log('✓ Table "job_source_health" created or already exists');

    const sourceSeeds = [
      ['greenhouse', 'Greenhouse', 'Public ATS boards from leading companies.', 1, 1],
      ['remotive', 'Remotive', 'Remote-first jobs from a live public API.', 1, 2],
      ['remoteok', 'RemoteOK', 'Remote job feed with broad coverage.', 1, 3],
      ['arbeitnow', 'Arbeitnow', 'Curated public job board with remote-friendly listings.', 1, 4],
      ['indeed', 'Indeed (legacy demo)', 'Legacy adapter kept for compatibility with demo data.', 0, 5],
      ['lever', 'Lever (legacy demo)', 'Legacy adapter kept for compatibility with demo data.', 0, 6]
    ];

    for (const [sourceKey, displayName, description, enabled, sortOrder] of sourceSeeds) {
      await connection.query(
        `INSERT INTO job_sources (source_key, display_name, description, enabled, sort_order)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           display_name = VALUES(display_name),
           description = VALUES(description),
           sort_order = VALUES(sort_order)`,
        [sourceKey, displayName, description, enabled, sortOrder]
      );
    }
    console.log('✓ Seeded job source catalog');

    for (const sourceKey of sourceSeeds.map(source => source[0])) {
      await connection.query(
        `INSERT INTO job_source_health (source_key)
         VALUES (?)
         ON DUPLICATE KEY UPDATE source_key = VALUES(source_key)`,
        [sourceKey]
      );
    }
    console.log('✓ Seeded job source health rows');

    // Create companies table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS companies (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255),
        rating FLOAT,
        work_life_balance FLOAT,
        description TEXT
      )
    `);
    console.log('✓ Table "companies" created or already exists');

    // Create applications table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS applications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        job_id INT,
        company VARCHAR(255),
        role VARCHAR(255),
        date_applied DATE,
        status VARCHAR(255),
        CONSTRAINT fk_applications_job
          FOREIGN KEY (job_id) REFERENCES jobs(id)
          ON DELETE CASCADE
          ON UPDATE CASCADE
      )
    `);
    console.log('✓ Table "applications" created or already exists');

    // Create notifications table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT DEFAULT 1,
        type VARCHAR(100),
        notification_type VARCHAR(100),
        title VARCHAR(255),
        message TEXT,
        priority VARCHAR(50) DEFAULT 'informational',
        related_job_id INT NULL,
        job_id INT NULL,
        job_title VARCHAR(255) NULL,
        company_name VARCHAR(255) NULL,
        ats_score INT NULL,
        target_url VARCHAR(500) NULL,
        archived TINYINT(1) DEFAULT 0,
        dismissed TINYINT(1) DEFAULT 0,
        read_status TINYINT(1) DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✓ Table "notifications" created or already exists');

    // Apply SQL migrations from scripts/migrations
    const migrationsDir = path.join(__dirname, 'scripts', 'migrations');
    if (fs.existsSync(migrationsDir)) {
      const files = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql')).sort();
      for (const file of files) {
        const filePath = path.join(migrationsDir, file);
        try {
          const sql = fs.readFileSync(filePath, 'utf8');
          if (sql && sql.trim().length > 0) {
            console.log(`Applying migration: ${file}`);
            // Split on semicolon to run statements; simple approach
            const statements = sql.split(/;\s*\n/).map(s => s.trim()).filter(Boolean);
            for (const stmt of statements) {
              try {
                await connection.query(stmt);
              } catch (stmtErr) {
                const msg = String(stmtErr && stmtErr.message ? stmtErr.message : stmtErr);
                // Ignore duplicate column/field errors to make migrations idempotent
                if (msg.includes('Duplicate column') || msg.includes('Duplicate column name') || (stmtErr && stmtErr.code === 'ER_DUP_FIELDNAME')) {
                  console.warn(`! Skipping duplicate-column error for statement: ${stmtErr.message}`);
                  continue;
                }

                // Ignore PREPARE/EXECUTE syntax issues that may arise on older MySQL versions
                if (msg.includes('PREPARE') || msg.includes('EXECUTE') || msg.includes('You have an error in your SQL syntax')) {
                  console.warn(`! Migration statement skipped due to SQL compatibility: ${msg}`);
                  continue;
                }

                // Re-throw other errors so the migration can report failure
                throw stmtErr;
              }
            }
            console.log(`✓ Migration applied: ${file}`);
          }
        } catch (migErr) {
          console.error(`✗ Failed applying migration ${file}:`, migErr.message);
          // continue to next migration without exiting so we can report
        }
      }
    }

    console.log('\n✓ Database setup completed successfully!');
    console.log('You can now start your server with: npm start');

  } catch (error) {
    console.error('✗ Database setup failed:', error.message);
    console.error('\nMake sure MySQL is running and your credentials are correct in .env file');
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

setupDatabase();
