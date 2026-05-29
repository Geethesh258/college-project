const pool = require('../config/database');

class SavedJob {
  static async save(userId, jobId) {
    const connection = await pool.getConnection();
    try {
      const [result] = await connection.query(
        'INSERT INTO saved_jobs (user_id, job_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE saved_at = CURRENT_TIMESTAMP',
        [userId, jobId]
      );
      return result.insertId || null;
    } finally {
      connection.release();
    }
  }

  static async unsave(userId, jobId) {
    const connection = await pool.getConnection();
    try {
      const [result] = await connection.query('DELETE FROM saved_jobs WHERE user_id = ? AND job_id = ?', [userId, jobId]);
      return result.affectedRows;
    } finally {
      connection.release();
    }
  }

  static async listForUser(userId) {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query(
        `SELECT s.id, s.job_id, s.saved_at, j.title AS job_title, j.company AS company
         FROM saved_jobs s
         LEFT JOIN jobs j ON j.id = s.job_id
         WHERE s.user_id = ? ORDER BY s.saved_at DESC`,
        [userId]
      );
      return rows;
    } finally {
      connection.release();
    }
  }
}

module.exports = SavedJob;
