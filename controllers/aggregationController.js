/**
 * Job Aggregation Controller
 * Handles job aggregation endpoints and operations
 */

const { aggregateJobs } = require('../services/aggregatorService');
const { getSourceCatalog, updateEnabledSources } = require('../services/jobSourceConfigService');
const { getSourceHealthSnapshot } = require('../services/jobSourceHealthService');

/**
 * GET /aggregation/status
 * Display aggregation status page
 */
exports.showAggregationStatus = async (req, res, next) => {
  try {
    const sourceCatalog = await getSourceCatalog();
    const enabledSources = sourceCatalog.filter(source => Number(source.enabled) === 1).map(source => source.source_key);
    const sourceHealth = await getSourceHealthSnapshot();
    const schedulerStatus = req.app && req.app.locals && req.app.locals.scheduler
      ? req.app.locals.scheduler.getStatus()
      : null;

    res.render('aggregation-status', {
      title: 'Job Aggregation',
      activePage: 'aggregation',
      successMessage: req.query.success || '',
      errorMessage: req.query.error || '',
      sourceCatalog,
      enabledSources,
      schedulerStatus,
      sourceHealth
    });
  } catch (error) {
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
    return res.redirect(`/aggregation?error=Unable to save source settings: ${error.message}`);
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
      keywords: String(req.body.keywords || '').trim(),
      location: String(req.body.location || '').trim(),
      limit: parseInt(req.body.limit) || 10
    };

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
    res.redirect(`/aggregation?error=Aggregation failed: ${error.message}`);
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
      keywords: String(req.body.keywords || '').trim(),
      location: String(req.body.location || '').trim(),
      limit: parseInt(req.body.limit) || 10
    };

    const result = await aggregateJobs(options);

    return res.json({
      status: 'success',
      fetched: result.fetched,
      normalized: result.normalized,
      duplicates: result.duplicates,
      inserted: result.inserted,
      failed: result.failed,
      jobs: (result.metadata && result.metadata.insertedJobs) || [],
      uniqueJobs: (result.metadata && result.metadata.uniqueJobs) || [],
      metadata: result.metadata || {}
    });
  } catch (error) {
    console.error('[Controller] Aggregation JSON error:', error);
    return res.status(500).json({ status: 'error', message: error.message });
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

module.exports = exports;
