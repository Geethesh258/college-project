const pool = require('../config/database');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

function isValidEmail(email) {
  if (!email) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

class User {
  static getDisplayName(user) {
    return user?.full_name || user?.name || 'User';
  }

  static decorateUser(user) {
    if (!user) return null;
    return {
      ...user,
      display_name: User.getDisplayName(user)
    };
  }

  static async getAllUsers() {
    try {
      const connection = await pool.getConnection();
      const [users] = await connection.query('SELECT * FROM users LIMIT 10');
      connection.release();
      return users.map(user => User.decorateUser(user));
    } catch (error) {
      if (error.code === 'ER_NO_SUCH_TABLE') return [];
      throw error;
    }
  }

  static async findById(id) {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
      return User.decorateUser(rows[0] || null);
    } finally {
      connection.release();
    }
  }

  static async findByEmail(email) {
    if (!email) return null;
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query('SELECT * FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1', [email]);
      return User.decorateUser(rows[0] || null);
    } finally {
      connection.release();
    }
  }

  static async findByGoogleId(googleId) {
    if (!googleId) return null;
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query('SELECT * FROM users WHERE google_id = ? LIMIT 1', [googleId]);
      return User.decorateUser(rows[0] || null);
    } finally {
      connection.release();
    }
  }

  static async findByGithubId(githubId) {
    if (!githubId) return null;
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query('SELECT * FROM users WHERE github_id = ? LIMIT 1', [githubId]);
      return User.decorateUser(rows[0] || null);
    } finally {
      connection.release();
    }
  }

  static async create(user) {
    const connection = await pool.getConnection();
    try {
      if (!user.email || !isValidEmail(user.email)) throw new Error('Invalid email');
      const existing = await this.findByEmail(user.email);
      if (existing) throw new Error('Email already registered');

      // allow creating oauth users without a real password
      const rawPassword = user.password || Math.random().toString(36).slice(2);
      const hashed = await bcrypt.hash(rawPassword, 12);

      const [result] = await connection.query(
        `INSERT INTO users (
          name, email, password, provider, google_id, github_id, avatar, linkedin, github, portfolio, role_preferences, skills, experience, salary_range, location, reset_token, reset_expires, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, CURRENT_TIMESTAMP)`,
        [
          user.name || user.full_name || '',
          user.email,
          hashed,
          user.provider || 'local',
          user.google_id || null,
          user.github_id || null,
          user.avatar || '',
          user.linkedin || '',
          user.github || '',
          user.portfolio || '',
          user.role_preferences || '',
          user.skills || '',
          user.experience || null,
          user.salary_range || '',
          user.location || ''
        ]
      );
      return { id: result.insertId };
    } finally {
      connection.release();
    }
  }

  static async comparePassword(plain, hashed) {
    return bcrypt.compare(plain, hashed);
  }

  static async setResetToken(email) {
    const token = crypto.randomBytes(24).toString('hex');
    const expires = new Date(Date.now() + 3600 * 1000); // 1 hour
    const connection = await pool.getConnection();
    try {
      await connection.query('UPDATE users SET reset_token = ?, reset_expires = ? WHERE LOWER(email) = LOWER(?)', [token, expires, email]);
      return token;
    } finally {
      connection.release();
    }
  }

  static async findByResetToken(token) {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query('SELECT * FROM users WHERE reset_token = ? AND reset_expires > NOW() LIMIT 1', [token]);
      return User.decorateUser(rows[0] || null);
    } finally {
      connection.release();
    }
  }

  static async updatePassword(id, newPassword) {
    const connection = await pool.getConnection();
    try {
      const hashed = await bcrypt.hash(newPassword, 12);
      await connection.query('UPDATE users SET password = ?, reset_token = NULL, reset_expires = NULL WHERE id = ?', [hashed, id]);
      return true;
    } finally {
      connection.release();
    }
  }

  static async updateProfile(id, profile) {
    const connection = await pool.getConnection();
    try {
      // Build dynamic UPDATE query based on provided fields
      const allowedFields = [
        'name', 'bio', 'headline', 'phone',
        'linkedin', 'github', 'portfolio', 'role_preferences', 'skills',
        'experience', 'salary_range', 'location', 'resume_file', 'resume_uploaded_at',
        'avatar', 'timezone', 'notification_preferences', 'theme_preference'
      ];
      const updates = [];
      const values = [];
      
      allowedFields.forEach(field => {
        if (profile.hasOwnProperty(field)) {
          updates.push(`${field} = ?`);
          values.push(profile[field] || null);
        }
      });

      if (updates.length === 0) return true;
      values.push(id);
      
      const sql = `UPDATE users SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`;
      await connection.query(sql, values);
      return true;
    } finally {
      connection.release();
    }
  }

  static async linkOAuth(id, fields) {
    const connection = await pool.getConnection();
    try {
      const sets = [];
      const values = [];
      Object.keys(fields).forEach(k => {
        sets.push(`${k} = ?`);
        values.push(fields[k]);
      });
      if (sets.length === 0) return false;
      values.push(id);
      const sql = `UPDATE users SET ${sets.join(', ')} WHERE id = ?`;
      await connection.query(sql, values);
      return true;
    } finally {
      connection.release();
    }
  }
}

module.exports = User;
