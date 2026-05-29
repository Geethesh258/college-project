/**
 * Diagnostic script to test server startup without full app initialization
 */

require('dotenv').config();

const express = require('express');
const path = require('path');
const app = express();

console.log('1. Express app created');

// Add middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

console.log('2. Middleware added');

// Test database connection
const pool = require(path.join(__dirname, '../config/database'));

async function testConnection() {
  try {
    console.log('3. Testing database connection...');
    const conn = await pool.getConnection();
    console.log('4. ✓ Database connection successful');
    conn.release();
    
    // Now try to start the server
    console.log('5. Starting server...');
    app.get('/', (req, res) => {
      res.json({ status: 'ok', message: 'Server is running' });
    });
    
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
      console.log(`6. ✓ Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('✗ Error:', error.message);
    process.exit(1);
  }
}

testConnection();
