require('dotenv').config();
const pool = require('../config/database');
(async ()=>{
  const conn = await pool.getConnection();
  try{
    const [rows] = await conn.query('SELECT id, job_id, status FROM applications ORDER BY id LIMIT 1');
    if (rows.length===0) { console.log('NO_APPLICATIONS'); return; }
    console.log(JSON.stringify(rows[0]));
  }finally{ conn.release(); process.exit(0); }
})();
