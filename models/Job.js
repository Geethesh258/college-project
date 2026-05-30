const pool = require('../config/database');
const helpers = require('../utils/helpers');

class Job {
  // Normalize text for flexible duplicate matching
  static normalizeText(value = '') {
    return String(value)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ');
  }

  // Convert normalized text to LIKE pattern
  static toLikePattern(value = '') {
    if (!value) return '%%';
    return `%${value.split(' ').join('%')}%`;
  }

  // Get all jobs
  static async getAllJobs() {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query('SELECT * FROM jobs');
      return rows;
    } finally {
      connection.release();
    }
  }

  // Get filtered jobs
  static async getFilteredJobs(filters = {}) {
    const connection = await pool.getConnection();

    try {
      const conditions = [];
      const values = [];
      const salaryExpression = `CAST(
        CASE
          WHEN salary REGEXP '[0-9]+-[0-9]+' THEN SUBSTRING_INDEX(REPLACE(REPLACE(REPLACE(LOWER(salary), '$', ''), ',', ''), ' ', ''), '-', 1)
          ELSE SUBSTRING_INDEX(REPLACE(REPLACE(REPLACE(LOWER(salary), '$', ''), ',', ''), ' ', ''), '-', 1)
        END AS UNSIGNED
      )`;

      if (filters.title) {
        conditions.push('LOWER(title) LIKE ?');
        values.push(`%${filters.title}%`);
      }

      if (Array.isArray(filters.skills) && filters.skills.length > 0) {
        const skillConditions = [];

        filters.skills.forEach(skill => {
          skillConditions.push('LOWER(skills) LIKE ?');
          values.push(`%${skill}%`);
        });

        conditions.push(`(${skillConditions.join(' OR ')})`);
      }

      if (filters.experience !== '' && filters.experience !== undefined) {
        const experienceValue = Number(filters.experience);

        if (!Number.isNaN(experienceValue)) {
          conditions.push(`(
            LOWER(experience) LIKE '%fresher%'
            OR CAST(
              SUBSTRING_INDEX(
                REPLACE(
                  REPLACE(
                    REPLACE(
                      REPLACE(LOWER(experience), 'years', ''),
                      'year', ''
                    ),
                    '+', ''
                  ),
                  ' ', ''
                ),
                '-',
                1
              ) AS UNSIGNED
            ) <= ?
          )`);
          values.push(experienceValue);
        }
      }

      if (filters.location) {
        conditions.push('LOWER(location) LIKE ?');
        values.push(`%${filters.location}%`);
      }

      if (filters.min_salary !== '' && filters.min_salary !== undefined) {
        conditions.push(`${salaryExpression} >= ?`);
        values.push(Number(filters.min_salary));
      }

      if (filters.max_salary !== '' && filters.max_salary !== undefined) {
        conditions.push(`${salaryExpression} <= ?`);
        values.push(Number(filters.max_salary));
      }

      let sql = 'SELECT * FROM jobs';

      if (conditions.length > 0) {
        sql += ' WHERE ' + conditions.join(' AND ');
      }

      sql += ' ORDER BY created_at DESC';

      const [rows] = await connection.query(sql, values);
      return rows;
    } finally {
      connection.release();
    }
  }

  // Create new job (normalizes fields before saving)
  static async addJob(jobData) {
    const connection = await pool.getConnection();
    try {
      const displayText = value => helpers.sanitizeUtf8Text(value || '');

      // Normalize inputs
      const title = displayText(jobData.title || '');
      const company = displayText(jobData.company || '');
      const location = displayText(jobData.location || '');
      const salary = displayText(jobData.salary || '');
      const experience = displayText(jobData.experience || '');
      const skillsArr = helpers.normalizeSkills(jobData.skills || '');
      const skills = skillsArr.join(', ');
      const job_description = displayText(jobData.job_description || '');
      const source = displayText(jobData.source || '');
      const apply_link = displayText(jobData.apply_link || '');

      const [result] = await connection.query(
        `INSERT INTO jobs (
          title,
          company,
          location,
          salary,
          experience,
          skills,
          job_description,
          source,
          apply_link
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          title,
          company,
          location,
          salary,
          experience,
          skills,
          job_description,
          source,
          apply_link
        ]
      );

      return result.insertId;
    } finally {
      connection.release();
    }
  }

  // Find duplicate job using normalized title/company/location/experience
  static async findDuplicate(jobData) {
    const normalizedTitle = Job.normalizeText(jobData.title);
    const normalizedCompany = Job.normalizeText(jobData.company);
    const normalizedLocation = Job.normalizeText(jobData.location);
    const normalizedExperience = Job.normalizeText(jobData.experience || '');

    if (!normalizedTitle || !normalizedCompany || !normalizedLocation) {
      return null;
    }

    const connection = await pool.getConnection();

    try {
      const [rows] = await connection.query(
        `SELECT id, title, company, location, experience, source
         FROM jobs
         WHERE LOWER(title) LIKE ?
           AND LOWER(company) LIKE ?
           AND LOWER(location) LIKE ?
           AND LOWER(COALESCE(experience, '')) LIKE ?
         LIMIT 20`,
        [
          Job.toLikePattern(normalizedTitle),
          Job.toLikePattern(normalizedCompany),
          Job.toLikePattern(normalizedLocation),
          Job.toLikePattern(normalizedExperience)
        ]
      );

      const exactDuplicate = rows.find(row => {
        return (
          Job.normalizeText(row.title) === normalizedTitle &&
          Job.normalizeText(row.company) === normalizedCompany &&
          Job.normalizeText(row.location) === normalizedLocation &&
          Job.normalizeText(row.experience || '') === normalizedExperience
        );
      });

      return exactDuplicate || null;
    } finally {
      connection.release();
    }
  }

  // Optional: add new source to existing duplicate job
  static async appendSourceIfMissing(jobId, source = '') {
    const newSource = String(source).trim();
    if (!newSource) return;

    const connection = await pool.getConnection();

    try {
      const [rows] = await connection.query('SELECT source FROM jobs WHERE id = ? LIMIT 1', [jobId]);
      if (!rows[0]) return;

      const existingSource = String(rows[0].source || '').trim();
      if (!existingSource) {
        await connection.query('UPDATE jobs SET source = ? WHERE id = ?', [newSource, jobId]);
        return;
      }

      const sourceList = existingSource.split(',').map(item => item.trim().toLowerCase());
      if (!sourceList.includes(newSource.toLowerCase())) {
        const updatedSource = `${existingSource}, ${newSource}`;
        await connection.query('UPDATE jobs SET source = ? WHERE id = ?', [updatedSource, jobId]);
      }
    } finally {
      connection.release();
    }
  }

  static async searchByCompany(companyName, filters = {}) {
    const connection = await pool.getConnection();
    try {
      let sql = `SELECT * FROM jobs WHERE LOWER(company) LIKE LOWER(?)`;
      const params = [`%${companyName}%`];

      if (filters.remote) {
        sql += ` AND LOWER(location) LIKE LOWER('%remote%')`;
      }

      if (filters.fresher) {
        sql += ` AND LOWER(experience) LIKE LOWER('%fresher%')`;
      }

      let orderSql = '';
      if (filters.sortBy === 'salary') {
        orderSql = ' ORDER BY salary DESC';
      } else if (filters.sortBy === 'highest_match') {
        orderSql = ' ORDER BY title ASC';
      } else {
        orderSql = ' ORDER BY created_at DESC';
      }

      sql += orderSql;
      const [rows] = await connection.query(sql, params);
      return rows || [];
    } finally {
      connection.release();
    }
  }

  static async getTopHiringCompanies(limit = 10) {
    const connection = await pool.getConnection();
    try {
      const sql = `SELECT company, COUNT(*) as job_count FROM jobs GROUP BY company ORDER BY job_count DESC LIMIT ?`;
      const [rows] = await connection.query(sql, [limit]);
      return rows || [];
    } finally {
      connection.release();
    }
  }

  static async getById(id) {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query('SELECT * FROM jobs WHERE id = ? LIMIT 1', [id]);
      return rows[0] || null;
    } finally {
      connection.release();
    }
  }

  // Batch fetch companies by lowercased names
  static async getCompaniesByNames(names = []) {
    if (!Array.isArray(names) || names.length === 0) return [];
    const connection = await pool.getConnection();

    try {
      const placeholders = names.map(() => '?').join(',');
      const lowerNames = names.map(n => String(n).toLowerCase());
      const sql = `SELECT id, name, rating, work_life_balance, description FROM companies WHERE LOWER(name) IN (${placeholders})`;
      const [rows] = await connection.query(sql, lowerNames);
      return rows;
    } finally {
      connection.release();
    }
  }

  // Get company by name
  static async getCompanyByName(companyName = '') {
    if (!companyName || !String(companyName).trim()) {
      return null;
    }

    const connection = await pool.getConnection();

    try {
      const [rows] = await connection.query(
        'SELECT id, name, rating, work_life_balance, description FROM companies WHERE LOWER(name) = LOWER(?) LIMIT 1',
        [companyName]
      );
      return rows[0] || null;
    } finally {
      connection.release();
    }
  }
}

module.exports = Job;
