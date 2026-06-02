const pool = require('../config/database');

class Application {
  static async findByJobId(jobId) {
    const connection = await pool.getConnection();

    try {
      const [rows] = await connection.query(
        `SELECT id, job_id, company, role, date_applied, status, ats_score, resume_id, priority, interview_date, company_logo, salary, recruiter_info, user_id, updated_at
         FROM applications WHERE job_id = ? LIMIT 1`,
        [jobId]
      );
      return rows[0] || null;
    } finally {
      connection.release();
    }
  }

  static async findByJobIds(jobIds = []) {
    if (!Array.isArray(jobIds) || jobIds.length === 0) return [];
    const connection = await pool.getConnection();

    try {
      const placeholders = jobIds.map(() => '?').join(',');
      const sql = `SELECT id, job_id, company, role, date_applied, status, ats_score, resume_id, priority, interview_date
                   FROM applications WHERE job_id IN (${placeholders})`;
      const [rows] = await connection.query(sql, jobIds);
      return rows;
    } finally {
      connection.release();
    }
  }

  static async findById(id) {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query(
        `SELECT id, job_id, company, role, date_applied, status, ats_score, resume_id, priority, interview_date, company_logo, salary, recruiter_info, user_id, updated_at
         FROM applications WHERE id = ? LIMIT 1`,
        [id]
      );
      return rows[0] || null;
    } finally {
      connection.release();
    }
  }

  static async addApplication(applicationData) {
    const connection = await pool.getConnection();

    try {
      const [result] = await connection.query(
        `INSERT INTO applications (
          job_id, company, role, date_applied, status, ats_score, resume_id, priority, interview_date, company_logo, salary, recruiter_info, user_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          applicationData.job_id,
          applicationData.company,
          applicationData.role,
          applicationData.date_applied,
          applicationData.status || 'Applied',
          applicationData.ats_score || null,
          applicationData.resume_id || null,
          applicationData.priority || 'medium',
          applicationData.interview_date || null,
          applicationData.company_logo || null,
          applicationData.salary || null,
          applicationData.recruiter_info ? JSON.stringify(applicationData.recruiter_info) : null,
          applicationData.user_id || null
        ]
      );

      return result.insertId;
    } finally {
      connection.release();
    }
  }

  static async getApplications(filter = {}) {
    const connection = await pool.getConnection();

    try {
      const conditions = [];
      const values = [];

      if (filter.status) {
        conditions.push('status = ?');
        values.push(filter.status);
      }

      if (filter.user_id) {
        conditions.push('user_id = ?');
        values.push(filter.user_id);
      }

      let sql = `SELECT id, job_id, company, role, date_applied, status, ats_score, priority, interview_date, updated_at
         FROM applications`;

      if (conditions.length > 0) sql += ' WHERE ' + conditions.join(' AND ');

      sql += ' ORDER BY date_applied DESC, id DESC';

      const [rows] = await connection.query(sql, values);

      return rows;
    } finally {
      connection.release();
    }
  }

  static async updateStatus(id, status) {
    const connection = await pool.getConnection();

    try {
      const [result] = await connection.query(
        'UPDATE applications SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [status, id]
      );
      return result.affectedRows;
    } finally {
      connection.release();
    }
  }

  static async updateFields(id, fields = {}) {
    if (!id || Object.keys(fields).length === 0) return 0;
    const connection = await pool.getConnection();
    try {
      const sets = [];
      const values = [];
      for (const key of Object.keys(fields)) {
        sets.push(`${key} = ?`);
        values.push(fields[key]);
      }
      values.push(id);
      const sql = `UPDATE applications SET ${sets.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`;
      const [result] = await connection.query(sql, values);
      return result.affectedRows;
    } finally {
      connection.release();
    }
  }
}

module.exports = Application;