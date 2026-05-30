const mysql = require('mysql2/promise');

// Create connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'root123',
  database: process.env.DB_NAME || 'job_automation',
  charset: 'utf8mb4',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true
});

// Test the connection
pool.getConnection()
  .then(connection => {
    console.log('✓ MySQL Database connected successfully');
    connection.release();
  })
  .catch(error => {
    console.warn('⚠ Database connection warning:', error.message);
    console.warn('Please ensure the database exists. Run:');
    console.warn('CREATE DATABASE job_automation;');
  });

module.exports = pool;
