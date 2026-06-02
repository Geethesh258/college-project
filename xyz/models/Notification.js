const pool = require('../config/database');

class Notification {
  static async ensureTable() {
    const conn = await pool.getConnection();
    try {
      await conn.query(`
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

      const [columns] = await conn.query('SHOW COLUMNS FROM notifications');
      const existing = new Set(columns.map(c => c.Field));
      const alters = [];
      if (!existing.has('notification_type')) alters.push('ADD COLUMN notification_type VARCHAR(100) NULL');
      if (!existing.has('job_id')) alters.push('ADD COLUMN job_id INT NULL');
      if (!existing.has('job_title')) alters.push('ADD COLUMN job_title VARCHAR(255) NULL');
      if (!existing.has('company_name')) alters.push('ADD COLUMN company_name VARCHAR(255) NULL');
      if (!existing.has('ats_score')) alters.push('ADD COLUMN ats_score INT NULL');
      if (!existing.has('target_url')) alters.push('ADD COLUMN target_url VARCHAR(500) NULL');
      if (!existing.has('archived')) alters.push('ADD COLUMN archived TINYINT(1) DEFAULT 0');
      if (!existing.has('dismissed')) alters.push('ADD COLUMN dismissed TINYINT(1) DEFAULT 0');
      for (const sql of alters) {
        await conn.query(`ALTER TABLE notifications ${sql}`);
      }
    } finally {
      conn.release();
    }
  }

  static async create({
    user_id = 1,
    type,
    notification_type,
    title,
    message,
    priority = 'informational',
    related_job_id = null,
    job_id = null,
    job_title = null,
    company_name = null,
    ats_score = null,
    target_url = null
  }) {
    await this.ensureTable();
    const conn = await pool.getConnection();
    const [result] = await conn.query(`
      INSERT INTO notifications (
        user_id, type, notification_type, title, message, priority,
        related_job_id, job_id, job_title, company_name, ats_score, target_url,
        read_status, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NOW())
    `, [
      user_id,
      type,
      notification_type || type,
      title,
      message,
      priority,
      related_job_id,
      job_id || related_job_id,
      job_title,
      company_name,
      ats_score,
      target_url
    ]);
    conn.release();
    return { id: result.insertId };
  }

  static async markRead(id) {
    await this.ensureTable();
    const conn = await pool.getConnection();
    await conn.query('UPDATE notifications SET read_status = 1 WHERE id = ?', [id]);
    conn.release();
  }

  static async markAllRead(user_id = 1) {
    await this.ensureTable();
    const conn = await pool.getConnection();
    await conn.query('UPDATE notifications SET read_status = 1 WHERE user_id = ?', [user_id]);
    conn.release();
  }

  static async archive(id) {
    await this.ensureTable();
    const conn = await pool.getConnection();
    await conn.query('UPDATE notifications SET archived = 1 WHERE id = ?', [id]);
    conn.release();
  }

  static async dismiss(id) {
    await this.ensureTable();
    const conn = await pool.getConnection();
    await conn.query('UPDATE notifications SET dismissed = 1 WHERE id = ?', [id]);
    conn.release();
  }

  static async existsRecent({ user_id = 1, notification_type = null, job_id = null, title = '', minutes = 120 }) {
    await this.ensureTable();
    const conn = await pool.getConnection();
    const [rows] = await conn.query(
      `SELECT id
       FROM notifications
       WHERE user_id = ?
         AND (notification_type = ? OR type = ?)
         AND (? IS NULL OR job_id = ? OR related_job_id = ?)
         AND title = ?
         AND created_at >= DATE_SUB(NOW(), INTERVAL ? MINUTE)
       LIMIT 1`,
      [user_id, notification_type, notification_type, job_id, job_id, job_id, String(title || ''), Number(minutes)]
    );
    conn.release();
    return rows.length > 0;
  }

  static async list(user_id = 1, limit = 50) {
    await this.ensureTable();
    const conn = await pool.getConnection();
    const [rows] = await conn.query(`
      SELECT *
      FROM notifications
      WHERE user_id = ? AND archived = 0 AND dismissed = 0
      ORDER BY created_at DESC
      LIMIT ?
    `, [user_id, Number(limit)]);
    conn.release();
    return rows;
  }

  static async unreadCount(user_id = 1) {
    await this.ensureTable();
    const conn = await pool.getConnection();
    const [rows] = await conn.query('SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ? AND read_status = 0', [user_id]);
    conn.release();
    return (rows[0] && rows[0].cnt) || 0;
  }
}

module.exports = Notification;
