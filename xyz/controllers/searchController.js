const pool = require('../config/database');

exports.searchAll = async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) return res.json({ results: [] });
    const conn = await pool.getConnection();
    try {
      const like = `%${q}%`;
      // Search jobs
      const [jobs] = await conn.query('SELECT id, title, company, location FROM jobs WHERE title LIKE ? OR company LIKE ? LIMIT 6', [like, like]);
      // Search companies (from jobs table)
      const [companies] = await conn.query('SELECT DISTINCT company FROM jobs WHERE company LIKE ? LIMIT 6', [like]);
      // Search applications
      const [applications] = await conn.query('SELECT id, job_title, company_name FROM applications WHERE job_title LIKE ? OR company_name LIKE ? LIMIT 6', [like, like]);

      res.json({ results: { jobs, companies, applications } });
    } finally { conn.release(); }
  } catch (e) { next(e); }
};

module.exports = exports;
