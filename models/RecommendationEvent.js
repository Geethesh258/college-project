const pool = require('../config/database');

class RecommendationEvent {
  static async createTable() {
    const connection = await pool.getConnection();
    try {
      await connection.query(`
        CREATE TABLE IF NOT EXISTS recommendation_events (
          id INT AUTO_INCREMENT PRIMARY KEY,
          event_type VARCHAR(80) NOT NULL,
          job_id INT NULL,
          metadata LONGTEXT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
    } finally {
      connection.release();
    }
  }

  static async logEvent(eventType, jobId = null, metadata = {}) {
    const connection = await pool.getConnection();
    try {
      await connection.query(
        'INSERT INTO recommendation_events (event_type, job_id, metadata) VALUES (?, ?, ?)',
        [eventType, jobId || null, JSON.stringify(metadata || {})]
      );
    } finally {
      connection.release();
    }
  }

  static async getUsageSummary() {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query(`
        SELECT event_type, job_id, COUNT(*) as event_count
        FROM recommendation_events
        GROUP BY event_type, job_id
        ORDER BY event_count DESC, MAX(created_at) DESC
      `);
      return rows;
    } finally {
      connection.release();
    }
  }
}

module.exports = RecommendationEvent;