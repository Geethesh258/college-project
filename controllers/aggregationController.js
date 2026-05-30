/**
 * Job Aggregation Controller
 * Handles job aggregation endpoints and operations
 */

const { aggregateJobs } = require('../services/aggregatorService');
const { getSourceCatalog, updateEnabledSources } = require('../services/jobSourceConfigService');
const { getSourceHealthSnapshot } = require('../services/jobSourceHealthService');

function resolveSearchKeywords(body = {}) {
  return String(body.keywords || body.title || body.job_title || '').trim();
}

function readBooleanField(body = {}, fieldName) {
  return body[fieldName] === 'on' || body[fieldName] === '1' || body[fieldName] === 'true' || body[fieldName] === true;
}

/**
 * GET /aggregation/status
 * Display aggregation status page
 */
exports.showAggregationStatus = async (req, res, next) => {
  try {
    let sourceCatalog = [];
    let sourceHealth = [];
    let dataNotice = '';

    try {
      sourceCatalog = await getSourceCatalog();
    } catch (catalogError) {
      console.error(catalogError);
      console.error(catalogError.stack);
      dataNotice = 'No aggregation data available yet.';
      sourceCatalog = [];
    }

    let enabledSources = [];
    try {
      enabledSources = (Array.isArray(sourceCatalog) ? sourceCatalog : []).filter(source => Number(source.enabled) === 1).map(source => source.source_key);
    } catch (enabledError) {
      console.error(enabledError);
      console.error(enabledError.stack);
      enabledSources = [];
    }

    try {
      sourceHealth = await getSourceHealthSnapshot();
    } catch (healthError) {
      console.error(healthError);
      console.error(healthError.stack);
      dataNotice = dataNotice || 'No aggregation data available yet.';
      sourceHealth = [];
    }

    const schedulerStatus = req.app && req.app.locals && req.app.locals.scheduler
      ? req.app.locals.scheduler.getStatus()
      : null;

    res.render('aggregation-status', {
      title: 'Job Aggregation',
      activePage: 'aggregation',
      successMessage: req.query.success || '',
      errorMessage: req.query.error || '',
      sourceCatalog: Array.isArray(sourceCatalog) ? sourceCatalog : [],
      enabledSources: Array.isArray(enabledSources) ? enabledSources : [],
      schedulerStatus,
      sourceHealth: Array.isArray(sourceHealth) ? sourceHealth : [],
      dataNotice
    });
  } catch (error) {
    console.error(error);
    console.error(error.stack);
    next(error);
  }
};

exports.updateSourceSettings = async (req, res) => {
  try {
    let enabledSources = req.body.enabled_sources || [];

    if (typeof enabledSources === 'string') {
      enabledSources = [enabledSources];
    }

    enabledSources = enabledSources
      .map(source => String(source).toLowerCase().trim())
      .filter(Boolean);

    if (enabledSources.length === 0) {
      return res.redirect('/aggregation?error=Please enable at least one source before saving');
    }

    await updateEnabledSources(enabledSources);
    return res.redirect('/aggregation?success=Source settings saved successfully');
  } catch (error) {
    console.error('[Controller] Source settings update error:', error);
    return res.redirect('/aggregation?error=Something went wrong');
  }
};

/**
 * POST /aggregation/run
 * Trigger job aggregation from multiple sources
 */
exports.runAggregation = async (req, res, next) => {
  try {
    // Process sources: handle both string and array cases from checkboxes
    let sources = req.body.sources || [];

    // Convert string to array if needed
    if (typeof sources === 'string') {
      sources = sources.split(',');
    }

    // Ensure it's an array
    if (!Array.isArray(sources)) {
      sources = [sources];
    }

    // Trim, lowercase, and filter empty values
    sources = sources
      .map(s => String(s).toLowerCase().trim())
      .filter(s => s.length > 0);

    let greenhouseCompanies = req.body.greenhouse_companies || [];

    if (typeof greenhouseCompanies === 'string') {
      greenhouseCompanies = greenhouseCompanies.split(',');
    }

    if (!Array.isArray(greenhouseCompanies)) {
      greenhouseCompanies = [greenhouseCompanies];
    }

    greenhouseCompanies = greenhouseCompanies
      .map(company => String(company).toLowerCase().trim())
      .filter(company => company.length > 0);

    // Fall back to currently enabled sources if the user leaves selection empty
    if (sources.length === 0) {
      const sourceCatalog = await getSourceCatalog();
      sources = sourceCatalog.filter(source => Number(source.enabled) === 1).map(source => source.source_key);
    }

    if (sources.length === 0) {
      console.log('[Controller] No sources selected');
      return res.redirect('/aggregation?error=Please enable at least one source');
    }

    const options = {
      sources: sources,
      keywords: resolveSearchKeywords(req.body),
      location: String(req.body.location || '').trim(),
      disableTitleFilter: readBooleanField(req.body, 'disable_title_filter'),
      strictMode: readBooleanField(req.body, 'strict_mode'),
      enforceLocation: readBooleanField(req.body, 'enforce_location'),
      disableLocationFilter: readBooleanField(req.body, 'disable_location_filter'),
      includeRemoteJobs: readBooleanField(req.body, 'include_remote_jobs'),
      remoteOnly: readBooleanField(req.body, 'remote_only'),
      ignoreLocationFilter: readBooleanField(req.body, 'ignore_location_filter'),
      limit: parseInt(req.body.limit) || 10
    };

    console.log('[Controller] Aggregation request:', {
      keywords: options.keywords,
      location: options.location,
      sources: options.sources,
      limit: options.limit
    });

    if (greenhouseCompanies.length > 0) {
      options.greenhouseCompanies = greenhouseCompanies;
    }

    console.log('[Controller] Starting aggregation with options:', options);

    // Run aggregation
    const result = await aggregateJobs(options);

    // Log aggregation results
    console.log('[Controller] Aggregation result:', {
      fetched: result.fetched,
      normalized: result.normalized,
      duplicates: result.duplicates,
      inserted: result.inserted,
      failed: result.failed
    });

    // Redirect with success message
    res.redirect(`/aggregation?success=Aggregation completed: ${result.inserted} jobs added, ${result.duplicates} duplicates skipped`);
  } catch (error) {
    console.error('[Controller] Aggregation error:', error);
    res.redirect('/aggregation?error=Something went wrong');
  }
};

/**
 * POST /aggregation/run-json
 * Trigger aggregation and return JSON result with job list and metadata
 */
exports.runAggregationJson = async (req, res) => {
  try {
    // reuse same options parsing as runAggregation
    let sources = req.body.sources || [];

    if (typeof sources === 'string') {
      sources = sources.split(',');
    }

    if (!Array.isArray(sources)) {
      sources = [sources];
    }

    sources = sources
      .map(s => String(s).toLowerCase().trim())
      .filter(s => s.length > 0);

    if (sources.length === 0) {
      const sourceCatalog = await getSourceCatalog();
      sources = sourceCatalog.filter(source => Number(source.enabled) === 1).map(source => source.source_key);
    }

    const options = {
      sources: sources,
      keywords: resolveSearchKeywords(req.body),
      location: String(req.body.location || '').trim(),
      disableTitleFilter: readBooleanField(req.body, 'disable_title_filter'),
      strictMode: readBooleanField(req.body, 'strict_mode'),
      enforceLocation: readBooleanField(req.body, 'enforce_location'),
      disableLocationFilter: readBooleanField(req.body, 'disable_location_filter'),
      includeRemoteJobs: readBooleanField(req.body, 'include_remote_jobs'),
      remoteOnly: readBooleanField(req.body, 'remote_only'),
      ignoreLocationFilter: readBooleanField(req.body, 'ignore_location_filter'),
      limit: parseInt(req.body.limit) || 10
    };

    console.log('[Controller] Aggregation JSON request:', {
      keywords: options.keywords,
      location: options.location,
      sources: options.sources,
      limit: options.limit
    });

    const result = await aggregateJobs(options);

    return res.json({
      status: 'success',
      fetched: result.fetched,
      titleMatched: result.titleMatched,
      locationMatched: result.locationMatched,
      remoteMatched: result.remoteMatched || 0,
      normalized: result.normalized,
      duplicates: result.duplicates,
      inserted: result.inserted,
      failed: result.failed,
      message: result.message || '',
      fetchedJobs: result.fetchedJobs || (result.metadata && result.metadata.fetchedJobs) || [],
      filteredJobs: result.filteredJobs || (result.metadata && result.metadata.filteredJobs) || [],
      stats: result.stats || {
        fetched: result.fetched,
        titleMatched: result.titleMatched,
        locationMatched: result.locationMatched,
        remoteMatched: result.remoteMatched || 0,
        inserted: result.inserted,
        duplicates: result.duplicates,
        failed: result.failed
      },
      jobs: (result.metadata && result.metadata.insertedJobs) || [],
      uniqueJobs: (result.metadata && result.metadata.uniqueJobs) || [],
      metadata: result.metadata || {}
    });
  } catch (error) {
    console.error('[Controller] Aggregation JSON error:', error);
    return res.status(500).json({ status: 'error', message: 'Something went wrong' });
  }
};

/**
 * GET /aggregation/logs
 * Return aggregation logs as JSON (for AJAX)
 */
exports.getLogs = async (req, res) => {
  // In a production app, you'd store logs in a database or file
  // For now, return a placeholder
  res.json({
    status: 'success',
    message: 'Check server console for aggregation logs'
  });
};

exports.debugAggregation = async (req, res) => {
  const pool = require('../config/database');

  const checkTable = async (tableName) => {
    try {
      const [rows] = await pool.query('SHOW TABLES LIKE ?', [tableName]);
      return rows.length > 0 ? 'working' : 'missing';
    } catch (error) {
      console.error(error);
      console.error(error.stack);
      return 'error';
    }
  };

  const [jobsTable, aggregationLogsTable, sourceSettingsTable, sourceCatalog] = await Promise.all([
    checkTable('jobs'),
    checkTable('aggregation_logs'),
    checkTable('source_settings'),
    getSourceCatalog().catch(error => {
      console.error(error);
      console.error(error.stack);
      return [];
    })
  ]);

  let fetchedJobsCount = 0;
  try {
    const [rows] = await pool.query('SELECT COUNT(*) AS count FROM jobs');
    fetchedJobsCount = rows && rows[0] ? Number(rows[0].count || 0) : 0;
  } catch (error) {
    console.error(error);
    console.error(error.stack);
  }

  return res.json({
    route: 'working',
    database: jobsTable === 'working' ? 'working' : 'error',
    sources: Array.isArray(sourceCatalog) && sourceCatalog.length > 0 ? 'working' : 'error',
    fetchedJobs: fetchedJobsCount,
    tables: {
      jobs: jobsTable,
      aggregation_logs: aggregationLogsTable,
      source_settings: sourceSettingsTable
    }
  });
};

module.exports = exports;
