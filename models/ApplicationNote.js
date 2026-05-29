const pool = require('../config/database');

class ApplicationNote {
  static async add(applicationId, userId, note, type = 'note') {
    const connection = await pool.getConnection();
    try {
      const [result] = await connection.query(
        'INSERT INTO application_notes (application_id, user_id, note, type) VALUES (?, ?, ?, ?)',
        [applicationId, userId || null, note || '', type]
      );
      return result.insertId;
    } finally {
      connection.release();
    }
  }

  static async list(applicationId) {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query(
        'SELECT id, application_id, user_id, note, type, created_at FROM application_notes WHERE application_id = ? ORDER BY created_at DESC',
        [applicationId]
      );
      return rows;
    } finally {
      connection.release();
    }
  }
}

module.exports = ApplicationNote;
