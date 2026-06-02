const pool = require('../config/database');

class Reminder {
  static async add(reminder) {
    const connection = await pool.getConnection();
    try {
      const [result] = await connection.query(
        `INSERT INTO reminders (application_id, user_id, title, message, remind_at) VALUES (?, ?, ?, ?, ?)`,
        [
          reminder.application_id || null,
          reminder.user_id,
          reminder.title || null,
          reminder.message || null,
          reminder.remind_at
        ]
      );
      return result.insertId;
    } finally {
      connection.release();
    }
  }

  static async listForUser(userId) {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query(
        'SELECT id, application_id, title, message, remind_at, delivered FROM reminders WHERE user_id = ? ORDER BY remind_at ASC',
        [userId]
      );
      return rows;
    } finally {
      connection.release();
    }
  }

  static async listDue(limit = 50) {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query(
        'SELECT id, application_id, user_id, title, message, remind_at FROM reminders WHERE delivered = 0 AND remind_at <= NOW() ORDER BY remind_at ASC LIMIT ?',
        [limit]
      );
      return rows;
    } finally {
      connection.release();
    }
  }

  static async markDelivered(id) {
    const connection = await pool.getConnection();
    try {
      const [result] = await connection.query('UPDATE reminders SET delivered = 1 WHERE id = ?', [id]);
      return result.affectedRows;
    } finally {
      connection.release();
    }
  }
}

module.exports = Reminder;
