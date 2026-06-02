const pool = require('../config/database');

class RecentlyViewed {
  static async add(userId, jobId) {
    const connection = await pool.getConnection();
    try {
      await connection.query('INSERT INTO recently_viewed (user_id, job_id, viewed_at) VALUES (?, ?, CURRENT_TIMESTAMP)', [userId, jobId]);
      // optionally trim to last N entries
      return true;
    } finally {
      connection.release();
    }
  }

  static async listForUser(userId, limit = 10) {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query(
        `SELECT rv.job_id, rv.viewed_at, j.title, j.company
         FROM recently_viewed rv
         LEFT JOIN jobs j ON j.id = rv.job_id
         WHERE rv.user_id = ?
         GROUP BY rv.job_id
         ORDER BY MAX(rv.viewed_at) DESC
         LIMIT ?`,
        [userId, limit]
      );
      return rows;
    } finally {
      connection.release();
    }
  }
}

module.exports = RecentlyViewed;
