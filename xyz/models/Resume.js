const pool = require('../config/database');
const resumeParser = require('../utils/resumeParser');

function safeParseJSON(value, fallback = []) {
  try {
    if (Array.isArray(value)) return value;
    if (value === null || typeof value === 'undefined' || value === '') return fallback;
    return JSON.parse(value || JSON.stringify(fallback));
  } catch (error) {
    return fallback;
  }
}

function safeJSONStringify(value, fallback = []) {
  try {
    if (typeof value === 'string') {
      // keep valid JSON strings as-is to avoid double encoding
      JSON.parse(value);
      return value;
    }
    return JSON.stringify(value || fallback);
  } catch (error) {
    return JSON.stringify(fallback);
  }
}

function safeParseSkillPayload(value) {
  const empty = { all: [], technical: [], soft: [], bySection: {}, details: [], detectedSections: [] };

  try {
    if (value === null || typeof value === 'undefined' || value === '') {
      return { ...empty };
    }

    const parsed = typeof value === 'string' ? JSON.parse(value) : value;

    if (Array.isArray(parsed)) {
      return { ...empty, all: parsed };
    }

    if (parsed && typeof parsed === 'object') {
      const all = Array.isArray(parsed.all)
        ? parsed.all
        : Array.isArray(parsed.skills)
          ? parsed.skills
          : [];
      const technical = Array.isArray(parsed.technical)
        ? parsed.technical
        : Array.isArray(parsed.technicalSkills)
          ? parsed.technicalSkills
          : [];
      const soft = Array.isArray(parsed.soft)
        ? parsed.soft
        : Array.isArray(parsed.softSkills)
          ? parsed.softSkills
          : [];

      return {
        ...empty,
        ...parsed,
        all,
        technical,
        soft,
        technicalSkills: technical,
        softSkills: soft
      };
    }

    return { ...empty };
  } catch (error) {
    return { ...empty };
  }
}

async function hydrateResumeRow(row) {
  if (!row) return null;

  const skillBreakdown = safeParseSkillPayload(row.extracted_skills || row.skills);
  const filePath = row.file_path || row.filepath || null;

  if ((!skillBreakdown.all || skillBreakdown.all.length === 0) && filePath) {
    try {
      const parsed = await resumeParser.parseResumeFromFile(filePath, row.filename, 'application/pdf');
      if (parsed && parsed.success && Array.isArray(parsed.skills) && parsed.skills.length > 0) {
        return {
          ...row,
          file_path: filePath,
          skills: parsed.skills,
          skill_breakdown: parsed.skillBreakdown,
          education: parsed.education,
          experience: parsed.experience,
          certifications: parsed.certifications,
          extracted_text: parsed.text || row.extracted_text || '',
          parsing_confidence: parsed.parsing_confidence || row.parsing_confidence || null,
          parsing_confidence_score: parsed.parsing_confidence_score || row.parsing_confidence_score || null
        };
      }
    } catch (error) {
      // Fall through to the stored row if live hydration fails.
    }
  }

  return {
    ...row,
    file_path: filePath,
    skills: skillBreakdown.all,
    skill_breakdown: skillBreakdown,
    education: safeParseJSON(row.education),
    experience: safeParseJSON(row.experience),
    certifications: safeParseJSON(row.certifications),
    parsing_confidence: row.parsing_confidence || null,
    parsing_confidence_score: row.parsing_confidence_score || null
  };
}

class Resume {
  static async createTable() {
    const connection = await pool.getConnection();
    try {
      await connection.query(`
        CREATE TABLE IF NOT EXISTS resumes (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id INT NULL,
          source VARCHAR(200) NULL,
          filename VARCHAR(255) NOT NULL,
          file_path VARCHAR(500),
          filepath VARCHAR(500),
          extracted_skills LONGTEXT,
          education LONGTEXT,
          experience LONGTEXT,
          certifications LONGTEXT,
          resume_score INT DEFAULT 0,
          extracted_text LONGTEXT,
          parsing_confidence VARCHAR(50) NULL,
          parsing_confidence_score INT NULL,
          uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
      `);

      // Best-effort migration for existing tables
      const migrations = [
        'ALTER TABLE resumes ADD COLUMN user_id INT NULL',
        'ALTER TABLE resumes ADD COLUMN source VARCHAR(200) NULL',
        'ALTER TABLE resumes ADD COLUMN filepath VARCHAR(500) NULL',
        'ALTER TABLE resumes ADD COLUMN uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP',
        'ALTER TABLE resumes ADD COLUMN extracted_skills LONGTEXT NULL',
        'ALTER TABLE resumes ADD COLUMN parsing_confidence VARCHAR(50) NULL',
        'ALTER TABLE resumes ADD COLUMN parsing_confidence_score INT NULL',
        'ALTER TABLE resumes ADD COLUMN resume_score INT DEFAULT 0',
        'ALTER TABLE resumes ADD COLUMN extracted_text LONGTEXT NULL',
        // Type-fix migrations for persistence errors like: Incorrect integer value: [] for experience
        'ALTER TABLE resumes MODIFY COLUMN education LONGTEXT NULL',
        'ALTER TABLE resumes MODIFY COLUMN experience LONGTEXT NULL',
        'ALTER TABLE resumes MODIFY COLUMN certifications LONGTEXT NULL',
        // Keep legacy skills column in text-safe form if it exists
        'ALTER TABLE resumes MODIFY COLUMN skills LONGTEXT NULL'
      ];
      for (const sql of migrations) {
        try {
          await connection.query(sql);
          console.log('[DB] Migration applied:', sql);
        } catch (migrationErr) {
          // Ignore duplicate-column / missing-column errors in best-effort mode.
        }
      }

      // Backfill alias fields where possible
      await connection.query('UPDATE resumes SET filepath = file_path WHERE (filepath IS NULL OR filepath = "") AND file_path IS NOT NULL').catch(() => {});
      await connection.query('UPDATE resumes SET extracted_skills = skills WHERE (extracted_skills IS NULL OR extracted_skills = "") AND skills IS NOT NULL').catch(() => {});
      await connection.query('UPDATE resumes SET uploaded_at = created_at WHERE uploaded_at IS NULL AND created_at IS NOT NULL').catch(() => {});

      console.log('[DB] Resumes table created/verified');

      // Log current schema for debugging
      try {
        const [cols] = await connection.query("SHOW COLUMNS FROM resumes");
        console.log('[DB] resumes schema:');
        cols.forEach(c => console.log(`  - ${c.Field} : ${c.Type} ${c.Null === 'NO' ? 'NOT NULL' : 'NULL'}`));
      } catch (schemaErr) {
        console.warn('[DB] Could not read resumes schema:', schemaErr && schemaErr.message);
      }
    } finally {
      connection.release();
    }
  }

  static async save(data) {
    const connection = await pool.getConnection();
    try {
      // Detailed logging before insert for debugging
      try {
        console.log('[Resume.save] Preparing to insert resume:', {
          filename: data.filename,
          source: data.source || null,
          user_id: data.user_id || null,
          file_path: data.file_path || null,
          skills_count: Array.isArray(data.skills) ? data.skills.length : 0,
          sample_skills: Array.isArray(data.skills) ? (data.skills.slice(0,5)) : [],
          extracted_text_len: data.extracted_text ? String(data.extracted_text).length : 0,
          resume_score: data.resume_score || 0
        });
      } catch (logErr) {
        console.warn('[Resume.save] Logging failed:', logErr && logErr.message);
      }

      const sql = `INSERT INTO resumes (user_id, source, filename, file_path, skills, education, experience, certifications, resume_score, extracted_text)\n         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
      const params = [
        data.user_id || null,
        data.source || null,
        data.filename,
        data.file_path,
        JSON.stringify(data.skills || []),
        JSON.stringify(data.education || []),
        JSON.stringify(data.experience || []),
        JSON.stringify(data.certifications || []),
        data.resume_score || 0,
        data.extracted_text || ''
      ];

      const sqlV2 = `INSERT INTO resumes (user_id, source, filename, file_path, filepath, extracted_skills, education, experience, certifications, resume_score, extracted_text, parsing_confidence, parsing_confidence_score, uploaded_at)\n         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`;
      const paramsV2 = [
        data.user_id || null,
        data.source || null,
        data.filename || '',
        data.file_path || null,
        data.file_path || null,
        safeJSONStringify(data.skill_breakdown || data.skillBreakdown || { all: data.skills || [], technical: [], soft: [], bySection: {}, details: [], detectedSections: [] }, []),
        safeJSONStringify(data.education, []),
        safeJSONStringify(data.experience, []),
        safeJSONStringify(data.certifications, []),
        data.resume_score || 0,
        data.extracted_text || '',
        data.parsing_confidence || null,
        data.parsing_confidence_score || null
      ];

      try {
        // Prefer new text-safe schema first.
        let result;
        try {
          [result] = await connection.query(sqlV2, paramsV2);
          console.log('[Resume.save] Insert success (V2 schema):', result && result.insertId);
        } catch (v2Err) {
          console.warn('[Resume.save] V2 insert failed, falling back to legacy insert:', v2Err && v2Err.message);
          [result] = await connection.query(sql, params);
          console.log('[Resume.save] Insert success (legacy schema):', result && result.insertId);
        }
        return result && result.insertId ? result.insertId : null;
      } catch (insertErr) {
        console.error('[Resume.save] Insert failed:', insertErr && insertErr.message);
        console.error('[Resume.save] SQL (legacy):', sql);
        console.error('[Resume.save] Params (legacy):', params);
        console.error('[Resume.save] SQL (V2):', sqlV2);
        console.error('[Resume.save] Params (V2):', paramsV2);
        throw insertErr;
      }
    } finally {
      connection.release();
    }
  }

  static async getLatest() {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query(
        'SELECT * FROM resumes ORDER BY created_at DESC LIMIT 1'
      );
      if (rows.length > 0) {
        return await hydrateResumeRow(rows[0]);
      }
      return null;
    } finally {
      connection.release();
    }
  }

  static async getById(id) {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query('SELECT * FROM resumes WHERE id = ?', [id]);
      if (rows.length > 0) {
        return await hydrateResumeRow(rows[0]);
      }
      return null;
    } finally {
      connection.release();
    }
  }

  static async getAll() {
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query('SELECT * FROM resumes ORDER BY created_at DESC');
      const hydrated = [];
      for (const row of rows) {
        hydrated.push(await hydrateResumeRow(row));
      }
      return hydrated;
    } finally {
      connection.release();
    }
  }
}

module.exports = Resume;
