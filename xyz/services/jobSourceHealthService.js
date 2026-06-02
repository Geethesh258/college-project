const pool = require('../config/database');
const { getSourceCatalog } = require('./jobSourceConfigService');

async function ensureHealthTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS job_source_health (
      source_key VARCHAR(50) PRIMARY KEY,
      last_status VARCHAR(20) DEFAULT 'idle',
      last_success_at DATETIME NULL,
      last_failure_at DATETIME NULL,
      last_fetched_count INT DEFAULT 0,
      last_inserted_count INT DEFAULT 0,
      last_error_count INT DEFAULT 0,
      last_error_message TEXT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
}

async function seedSourceHealthRows() {
  const catalog = await getSourceCatalog();

  for (const source of catalog) {
    await pool.query(
      `INSERT INTO job_source_health (source_key)
       VALUES (?)
       ON DUPLICATE KEY UPDATE source_key = VALUES(source_key)`,
      [source.source_key]
    );
  }
}

async function ensureHealthState() {
  await ensureHealthTable();
  await seedSourceHealthRows();
}

function normalizeErrorMessage(error) {
  if (!error) return '';
  if (typeof error === 'string') return error;
  return error.message || String(error);
}

async function recordSourceSuccess(sourceKey, details = {}) {
  await ensureHealthState();
  const lastFetchedCount = Number(details.lastFetchedCount || 0);
  const lastInsertedCount = Number(details.lastInsertedCount || 0);

  await pool.query(
    `INSERT INTO job_source_health
      (source_key, last_status, last_success_at, last_fetched_count, last_inserted_count, last_error_count, last_error_message)
     VALUES (?, 'healthy', NOW(), ?, ?, 0, NULL)
     ON DUPLICATE KEY UPDATE
      last_status = 'healthy',
      last_success_at = NOW(),
      last_fetched_count = VALUES(last_fetched_count),
      last_inserted_count = VALUES(last_inserted_count),
      last_error_count = 0,
      last_error_message = NULL`,
    [sourceKey, lastFetchedCount, lastInsertedCount]
  );
}

async function recordSourceFailure(sourceKey, error, details = {}) {
  await ensureHealthState();
  const lastFetchedCount = Number(details.lastFetchedCount || 0);
  const message = normalizeErrorMessage(error).slice(0, 1000);

  await pool.query(
    `INSERT INTO job_source_health
      (source_key, last_status, last_failure_at, last_fetched_count, last_inserted_count, last_error_count, last_error_message)
     VALUES (?, 'error', NOW(), ?, 0, 1, ?)
     ON DUPLICATE KEY UPDATE
      last_status = 'error',
      last_failure_at = NOW(),
      last_fetched_count = VALUES(last_fetched_count),
      last_inserted_count = 0,
      last_error_count = last_error_count + 1,
      last_error_message = VALUES(last_error_message)`,
    [sourceKey, lastFetchedCount, message]
  );
}

async function getSourceHealthSnapshot() {
  await ensureHealthState();
  const [rows] = await pool.query(`
    SELECT
      c.source_key,
      c.display_name,
      c.description,
      c.enabled,
      c.sort_order,
      h.last_status,
      h.last_success_at,
      h.last_failure_at,
      h.last_fetched_count,
      h.last_inserted_count,
      h.last_error_count,
      h.last_error_message,
      h.updated_at AS health_updated_at
    FROM job_sources c
    LEFT JOIN job_source_health h ON h.source_key = c.source_key
    ORDER BY c.sort_order ASC, c.display_name ASC
  `);

  return rows;
}

module.exports = {
  ensureHealthTable,
  ensureHealthState,
  recordSourceSuccess,
  recordSourceFailure,
  getSourceHealthSnapshot
};