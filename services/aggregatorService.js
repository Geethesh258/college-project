/**
 * Job Aggregator Service
 * Orchestrates fetching jobs from multiple sources, normalizing, deduplicating, and saving
 */

const Job = require('../models/Job');
const { normalizeJob, isValidJob } = require('./normalizationHelper');
const { getEnabledSourceKeys } = require('./jobSourceConfigService');
const {
  recordSourceSuccess,
  recordSourceFailure
} = require('./jobSourceHealthService');

// Import all job source services
const { fetchJobsFromIndeed } = require('./jobSources/indeedService');
const { fetchJobsFromGreenhouse } = require('./jobSources/greenhouseService');
const { fetchJobsFromLever } = require('./jobSources/leverService');
const { fetchJobsFromRemotive } = require('./jobSources/remotiveService');
const { fetchJobsFromRemoteOk } = require('./jobSources/remoteokService');
const { fetchJobsFromArbeitnow } = require('./jobSources/arbeitnowService');

/**
 * Aggregation result object
 */
class AggregationResult {
  constructor() {
    this.fetched = 0;
    this.normalized = 0;
    this.duplicates = 0;
    this.inserted = 0;
    this.failed = 0;
    this.logs = [];
    this.errors = [];
  }

  log(message) {
    console.log(message);
    this.logs.push(message);
  }

  error(message) {
    console.error(message);
    this.errors.push(message);
  }
}

/**
 * Fetch jobs from all configured sources
 * @param {Object} options - Aggregation options { sources, keywords, location, limit }
 * @returns {Promise<Object[]>} Array of raw jobs from all sources
 */
async function fetchFromAllSources(options = {}) {
  let { sources = [], keywords = '', location = '', limit = 10 } = options;

  if (!Array.isArray(sources) || sources.length === 0) {
    sources = await getEnabledSourceKeys();
  }

  if (!Array.isArray(sources) || sources.length === 0) {
    sources = ['greenhouse', 'remotive', 'remoteok', 'arbeitnow'];
  }

  const sourceFunctions = {
    indeed: fetchJobsFromIndeed,
    greenhouse: fetchJobsFromGreenhouse,
    lever: fetchJobsFromLever,
    remotive: fetchJobsFromRemotive,
    remoteok: fetchJobsFromRemoteOk,
    arbeitnow: fetchJobsFromArbeitnow
  };

  let allJobs = [];
  const perSourceFetched = {};

  for (const source of sources) {
    if (!sourceFunctions[source]) {
      console.warn(`[Aggregator] Unknown source: ${source}`);
      continue;
    }

    try {
      const sourceOptions = {
        keywords,
        location,
        limit
      };

      if (source === 'greenhouse' && options.greenhouseCompanies) {
        sourceOptions.companies = options.greenhouseCompanies;
      }

      const jobs = await sourceFunctions[source](sourceOptions);
      const fetchedCount = Array.isArray(jobs) ? jobs.length : 0;
      perSourceFetched[source] = fetchedCount;
      await recordSourceSuccess(source, {
        lastFetchedCount: fetchedCount,
        lastInsertedCount: 0
      });
      allJobs = allJobs.concat(jobs);
      console.log(`[Aggregator] Fetched ${fetchedCount} jobs from ${source}`);
    } catch (error) {
      await recordSourceFailure(source, error, {
        lastFetchedCount: 0
      });
      console.error(`[Aggregator] Error fetching from ${source}:`, error.message);
    }
  }

  return { allJobs, perSourceFetched };
}

/**
 * Normalize all fetched jobs
 * @param {Object[]} rawJobs - Array of raw job objects
 * @param {AggregationResult} result - Result object for logging
 * @returns {Object[]} Array of normalized jobs
 */
function normalizeJobs(rawJobs, result) {
  const normalized = [];

  for (const rawJob of rawJobs) {
    try {
      const job = normalizeJob(rawJob);

      if (!isValidJob(job)) {
        result.log(`[Normalizer] Skipped invalid job: missing required fields`);
        continue;
      }

      normalized.push(job);
      result.normalized++;
    } catch (error) {
      result.error(`[Normalizer] Error normalizing job: ${error.message}`);
    }
  }

  return normalized;
}

/**
 * Remove duplicate jobs using existing database logic
 * @param {Object[]} jobs - Array of normalized jobs
 * @param {AggregationResult} result - Result object for logging
 * @returns {Promise<Object[]>} Array of unique jobs (not in database)
 */
async function removeDuplicates(jobs, result) {
  const unique = [];

  for (const job of jobs) {
    try {
      // Use existing Job model's duplicate detection
      const duplicate = await Job.findDuplicate(job);

      if (duplicate) {
        result.log(`[Deduplicator] Duplicate found: "${job.title}" at ${job.company}`);
        result.duplicates++;
      } else {
        unique.push(job);
      }
    } catch (error) {
      result.error(`[Deduplicator] Error checking duplicate: ${error.message}`);
    }
  }

  return unique;
}

/**
 * Save jobs to database
 * @param {Object[]} jobs - Array of jobs to save
 * @param {AggregationResult} result - Result object for logging
 * @returns {Promise<void>}
 */
async function saveJobsToDatabase(jobs, result) {
  const perSourceInserted = {};
  const insertedJobs = [];

  for (const job of jobs) {
    try {
      await Job.addJob(job);
      result.inserted++;
      perSourceInserted[job.source] = (perSourceInserted[job.source] || 0) + 1;
      insertedJobs.push(job);
      result.log(`[Database] Inserted: "${job.title}" at ${job.company}`);
    } catch (error) {
      result.failed++;
      result.error(`[Database] Error inserting job: ${error.message}`);
    }
  }

  return { perSourceInserted, insertedJobs };
}

/**
 * Main aggregation orchestration function
 * @param {Object} options - Aggregation options
 * @returns {Promise<AggregationResult>} Result of aggregation process
 */
async function aggregateJobs(options = {}) {
  const result = new AggregationResult();

  result.log('[Aggregator] Starting job aggregation...');
  const startTime = Date.now();

  try {
    // Step 1: Fetch from all sources
    result.log('[Aggregator] Step 1: Fetching jobs from sources...');
    const fetchResponse = await fetchFromAllSources(options);
    const rawJobs = fetchResponse.allJobs || [];
    const perSourceFetched = fetchResponse.perSourceFetched || {};
    result.fetched = rawJobs.length;
    result.log(`[Aggregator] Fetched total: ${result.fetched} jobs`);

    // Step 2: Normalize all jobs
    result.log('[Aggregator] Step 2: Normalizing jobs...');
    const normalizedJobs = normalizeJobs(rawJobs, result);
    result.log(`[Aggregator] Normalized: ${result.normalized} jobs`);

    // Step 3: Remove duplicates
    result.log('[Aggregator] Step 3: Removing duplicates...');
    const uniqueJobs = await removeDuplicates(normalizedJobs, result);
    result.log(`[Aggregator] Unique jobs: ${uniqueJobs.length} (${result.duplicates} duplicates)`);

    // Step 4: Save to database
    result.log('[Aggregator] Step 4: Saving jobs to database...');
    const saveResponse = await saveJobsToDatabase(uniqueJobs, result);
    const perSourceInserted = saveResponse.perSourceInserted || {};
    const insertedJobs = saveResponse.insertedJobs || [];
    result.log(`[Aggregator] Successfully inserted: ${result.inserted} jobs`);

    // Update per-source health with inserted counts
    for (const [sourceKey, insertedCount] of Object.entries(perSourceInserted)) {
      try {
        await recordSourceSuccess(sourceKey, {
          lastFetchedCount: perSourceFetched[sourceKey] || 0,
          lastInsertedCount: insertedCount
        });
      } catch (err) {
        console.error(`[Aggregator] Failed to record health for ${sourceKey}: ${err.message}`);
      }
    }

    if (result.failed > 0) {
      result.log(`[Aggregator] Failed: ${result.failed} jobs`);
    }

    // Final summary
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    result.log(`[Aggregator] ✅ Aggregation completed in ${duration}s`);
    result.log(`Summary: Fetched=${result.fetched}, Normalized=${result.normalized}, Duplicates=${result.duplicates}, Inserted=${result.inserted}, Failed=${result.failed}`);
    // Attach additional info for callers that need the job lists
    result.metadata = {
      perSourceFetched,
      perSourceInserted,
      insertedJobs: insertedJobs || [],
      uniqueJobs
    };
  } catch (error) {
    result.error(`[Aggregator] Fatal error: ${error.message}`);
  }

  return result;
}

module.exports = {
  aggregateJobs,
  fetchFromAllSources,
  normalizeJobs,
  removeDuplicates,
  saveJobsToDatabase,
  AggregationResult
};
