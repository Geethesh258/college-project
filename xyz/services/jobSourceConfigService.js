const pool = require('../config/database');

const DEFAULT_SOURCE_CATALOG = [
  {
    source_key: 'greenhouse',
    display_name: 'Greenhouse',
    description: 'Public ATS boards from companies like Stripe, Notion, Coinbase, and Plaid.',
    enabled: 1,
    sort_order: 1
  },
  {
    source_key: 'remotive',
    display_name: 'Remotive',
    description: 'Remote-first jobs from a live public API.',
    enabled: 1,
    sort_order: 2
  },
  {
    source_key: 'remoteok',
    display_name: 'RemoteOK',
    description: 'Remote job feed with broad startup and tech coverage.',
    enabled: 1,
    sort_order: 3
  },
  {
    source_key: 'arbeitnow',
    display_name: 'Arbeitnow',
    description: 'Curated public job board with remote-friendly listings.',
    enabled: 1,
    sort_order: 4
  },
  {
    source_key: 'indeed',
    display_name: 'Indeed (legacy demo)',
    description: 'Legacy adapter kept for compatibility with demo data.',
    enabled: 0,
    sort_order: 5
  },
  {
    source_key: 'lever',
    display_name: 'Lever (legacy demo)',
    description: 'Legacy adapter kept for compatibility with demo data.',
    enabled: 0,
    sort_order: 6
  }
];

function normalizeSourceKeys(values) {
  return [...new Set((Array.isArray(values) ? values : [values])
    .map(value => String(value || '').toLowerCase().trim())
    .filter(Boolean))];
}

async function ensureSourceCatalogTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS job_sources (
      source_key VARCHAR(50) PRIMARY KEY,
      display_name VARCHAR(120) NOT NULL,
      description TEXT,
      enabled TINYINT(1) DEFAULT 1,
      sort_order INT DEFAULT 0,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  for (const source of DEFAULT_SOURCE_CATALOG) {
    await pool.query(
      `INSERT INTO job_sources (source_key, display_name, description, enabled, sort_order)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         display_name = VALUES(display_name),
         description = VALUES(description),
         sort_order = VALUES(sort_order)`,
      [source.source_key, source.display_name, source.description, source.enabled, source.sort_order]
    );
  }
}

async function getSourceCatalog() {
  try {
    await ensureSourceCatalogTable();
    const [rows] = await pool.query(
      'SELECT source_key, display_name, description, enabled, sort_order FROM job_sources ORDER BY sort_order ASC, display_name ASC'
    );
    return rows;
  } catch (error) {
    console.error('[SourceConfig] Failed to load source catalog:', error.message);
    return DEFAULT_SOURCE_CATALOG;
  }
}

async function getEnabledSourceKeys() {
  try {
    const catalog = await getSourceCatalog();
    const enabled = catalog.filter(source => Number(source.enabled) === 1).map(source => source.source_key);

    if (enabled.length > 0) {
      return enabled;
    }

    return DEFAULT_SOURCE_CATALOG.filter(source => source.enabled === 1).map(source => source.source_key);
  } catch (error) {
    console.error('[SourceConfig] Failed to resolve enabled sources:', error.message);
    return DEFAULT_SOURCE_CATALOG.filter(source => source.enabled === 1).map(source => source.source_key);
  }
}

async function updateEnabledSources(values) {
  const enabledKeys = normalizeSourceKeys(values);

  await ensureSourceCatalogTable();

  for (const source of DEFAULT_SOURCE_CATALOG) {
    await pool.query(
      'UPDATE job_sources SET enabled = ? WHERE source_key = ?',
      [enabledKeys.includes(source.source_key) ? 1 : 0, source.source_key]
    );
  }

  return getSourceCatalog();
}

module.exports = {
  DEFAULT_SOURCE_CATALOG,
  ensureSourceCatalogTable,
  getSourceCatalog,
  getEnabledSourceKeys,
  updateEnabledSources
};