/**
 * Job Aggregator Service
 * Orchestrates fetching jobs from multiple sources, normalizing, deduplicating, and saving
 */

const Job = require('../models/Job');
const {
  normalizeJob,
  isValidJob,
  normalizeText,
  normalizeLocationText,
  canonicalizeLocation,
  calculateSimilarity,
  isRemoteLocation,
  matchesTitleText,
  matchesLocationText,
  matchesSearchText
} = require('./normalizationHelper');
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
    this.titleMatched = 0;
    this.locationMatched = 0;
    this.remoteMatched = 0;
    this.normalized = 0;
    this.duplicates = 0;
    this.inserted = 0;
    this.failed = 0;
    this.logs = [];
    this.errors = [];
    this.sourceDiagnostics = [];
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
  const sourceDiagnostics = [];

  for (const source of sources) {
    if (!sourceFunctions[source]) {
      console.warn(`[Aggregator] Unknown source: ${source}`);
      continue;
    }

    try {
      const sourceFetchLimit = Math.max(Number(limit) * 10, 50);
      const sourceOptions = {
        keywords,
        location,
        limit: sourceFetchLimit
      };

      if (source === 'greenhouse' && options.greenhouseCompanies) {
        sourceOptions.companies = options.greenhouseCompanies;
      }

      const jobs = await sourceFunctions[source](sourceOptions);
      const fetchedCount = Array.isArray(jobs) ? jobs.length : 0;
      const rawCount = Number(jobs && jobs.rawCount != null ? jobs.rawCount : fetchedCount);
      const filteredCount = Number(jobs && jobs.filteredCount != null ? jobs.filteredCount : fetchedCount);
      const apiUrl = jobs && jobs.apiUrl ? jobs.apiUrl : '';
      const status = jobs && jobs.status ? jobs.status : 'success';
      const errorMessage = jobs && jobs.error ? String(jobs.error) : '';
      perSourceFetched[source] = fetchedCount;
      sourceDiagnostics.push({
        source,
        status,
        apiUrl,
        rawCount,
        filteredCount,
        titleMatchedCount: 0,
        locationMatchedCount: 0,
        remoteMatchedCount: 0,
        locationMatchReason: '',
        insertedCount: 0,
        errorMessage
      });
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
      sourceDiagnostics.push({
        source,
        status: 'error',
        apiUrl: '',
        rawCount: 0,
        filteredCount: 0,
        titleMatchedCount: 0,
        locationMatchedCount: 0,
        remoteMatchedCount: 0,
        locationMatchReason: '',
        insertedCount: 0,
        errorMessage: error.message
      });
      console.error(`[Aggregator] Error fetching from ${source}:`, error.message);
    }
  }

  return { allJobs, perSourceFetched, sourceDiagnostics };
}

function getJobText(job) {
  return {
    title: job && job.title ? String(job.title) : '',
    location: job && job.location ? String(job.location) : '',
    description: job && (job.job_description || job.description) ? String(job.job_description || job.description) : '',
    skills: job && job.skills ? String(job.skills) : '',
    company: job && job.company ? String(job.company) : '',
    salary: job && job.salary ? String(job.salary) : '',
    source: job && job.source ? String(job.source) : '',
    apply_link: job && job.apply_link ? String(job.apply_link) : '',
    company_logo: job && (job.company_logo || job.logo || job.image) ? String(job.company_logo || job.logo || job.image) : '',
    posted_time: job && (job.posted_time || job.posted_at || job.created_at || job.updated_at) ? String(job.posted_time || job.posted_at || job.created_at || job.updated_at) : '',
    remote: Boolean(job && (job.remote === true || String(job.remote).toLowerCase() === 'true' || String(job.location || '').toLowerCase().includes('remote')))
  };
}

function buildJobPreview(job, index = 0) {
  const jobText = getJobText(job);
  return {
    index,
    title: jobText.title,
    company: jobText.company,
    location: jobText.location,
    salary: jobText.salary,
    source: jobText.source || (job && job.source ? String(job.source) : ''),
    apply_link: jobText.apply_link || '',
    company_logo: jobText.company_logo || '',
    posted_time: jobText.posted_time || '',
    remote: jobText.remote,
    titleMatch: Boolean(job && job.titleMatch),
    locationMatch: Boolean(job && job.locationMatch),
    rejectionReason: job && job.rejectionReason ? String(job.rejectionReason) : ''
  };
}

function getRejectionReason(titleMatch, locationMatch) {
  if (titleMatch && locationMatch) {
    return '';
  }

  if (!titleMatch && !locationMatch) {
    return 'Title mismatch; Location mismatch';
  }

  if (!titleMatch) {
    return 'Title mismatch';
  }

  return 'Location mismatch';
}

function tokenizeTitle(text = '') {
  return normalizeText(text)
    .replace(/[^a-z0-9\s+.#\-/]/g, ' ')
    .split(/[\s,|/]+/)
    .map(token => token.trim())
    .filter(token => token.length > 1);
}

function titleContainsAllTerms(jobTitle = '', searchTitle = '') {
  const jobTokens = tokenizeTitle(jobTitle);
  const searchTokens = tokenizeTitle(searchTitle).filter(token => !['senior', 'junior', 'lead', 'sr', 'jr'].includes(token));

  if (searchTokens.length === 0) return false;

  return searchTokens.every(token => jobTokens.includes(token));
}

function getRelatedTitleGroups(searchTitle = '') {
  const normalized = normalizeText(searchTitle);

  if (!normalized) return [];

  if (/(^|\s)data\s+analyst(\s|$)/.test(normalized) || /\banalyst\b/.test(normalized)) {
    return [
      'business analyst',
      'bi analyst',
      'reporting analyst',
      'analytics associate',
      'data reporting specialist',
      'data analyst'
    ];
  }

  if (/python/.test(normalized) || /developer|engineer|programmer|software/.test(normalized)) {
    return [
      'python developer',
      'python engineer',
      'software developer',
      'software engineer',
      'full stack developer',
      'backend developer',
      'frontend developer',
      'platform engineer'
    ];
  }

  if (/data scientist|machine learning|ml engineer/.test(normalized)) {
    return [
      'data scientist',
      'machine learning engineer',
      'ml engineer',
      'ai engineer'
    ];
  }

  return [];
}

function getTitleMatchType(jobTitle = '', searchTitle = '', strictMode = false) {
  const normalizedJobTitle = normalizeText(jobTitle);
  const normalizedSearchTitle = normalizeText(searchTitle);

  if (!normalizedSearchTitle) {
    return 'none';
  }

  if (normalizedJobTitle.includes(normalizedSearchTitle) || titleContainsAllTerms(normalizedJobTitle, normalizedSearchTitle)) {
    return 'exact';
  }

  if (strictMode) {
    return 'none';
  }

  const relatedGroups = getRelatedTitleGroups(normalizedSearchTitle);
  if (relatedGroups.some(phrase => normalizedJobTitle.includes(phrase))) {
    return 'related';
  }

  return 'none';
}

function filterFetchedJobs(rawJobs, options, result) {
  const searchTitle = normalizeText(options.keywords || options.title || options.job_title || '');
  const searchLocation = canonicalizeLocation(options.location || '');
  const hasLocationSearch = Boolean(searchLocation);
  const disableTitleFilter = Boolean(options.disableTitleFilter);
  const disableLocationFilter = Boolean(options.disableLocationFilter);
  const ignoreLocationFilter = Boolean(options.ignoreLocationFilter);
  const includeRemoteJobs = Boolean(options.includeRemoteJobs);
  const sourceStats = new Map();
  let titleMatchedTotal = 0;
  let locationMatchedTotal = 0;
  let remoteMatchedTotal = 0;
  const rawJobPreviews = [];
  const filteredJobPreviews = [];
  const rejectedJobPreviews = [];
  const exactMatchPreviews = [];
  const relatedMatchPreviews = [];
  const rejectionCounts = {
    titleMismatch: 0,
    locationMismatch: 0,
    bothMismatch: 0
  };

  const ensureStats = (source) => {
    if (!sourceStats.has(source)) {
      sourceStats.set(source, {
        titleMatchedCount: 0,
        locationMatchedCount: 0,
        remoteMatchedCount: 0,
        filteredCount: 0,
        locationMatchReason: ''
      });
    }
    return sourceStats.get(source);
  };

  const filteredJobs = [];

  rawJobs.forEach((job, index) => {
    const source = job && job.source ? String(job.source).toLowerCase() : 'unknown';
    const stats = ensureStats(source);
    const jobText = getJobText(job);
    const normalizedJobLocation = canonicalizeLocation(jobText.location);
    const normalizedDescription = normalizeText(jobText.description);
    const remoteMatch = isRemoteLocation(jobText.location) || isRemoteLocation(jobText.description);
    const strictMode = Boolean(options && options.strictMode);
    const enforceLocation = Boolean(options && options.enforceLocation);
    const remoteOnly = Boolean(options && options.remoteOnly);

    // Title matching is role-based, not fuzzy-random.
    const titleMatchType = disableTitleFilter ? 'exact' : getTitleMatchType(jobText.title, searchTitle, strictMode);
    const titleMatch = disableTitleFilter || titleMatchType === 'exact' || titleMatchType === 'related';
    const titleScore = titleMatchType === 'exact' ? 70 : titleMatchType === 'related' ? 52 : 0;

    const locationSim = searchLocation ? calculateSimilarity(normalizedJobLocation || '', searchLocation) : 1;
    let locationMatch = true;
    let locationReason = 'No location filter';
    let locationScore = 0;

    if (remoteOnly) {
      locationMatch = remoteMatch;
      locationReason = remoteMatch ? 'Remote only match' : 'Rejected non-remote job';
      locationScore = remoteMatch ? 20 : 0;
    } else if (disableLocationFilter || ignoreLocationFilter || !searchLocation) {
      locationMatch = true;
      locationReason = disableLocationFilter ? 'Location filter disabled' : (ignoreLocationFilter ? 'Ignored location filter' : 'No location filter');
      locationScore = searchLocation ? 0 : 20;
    } else if (remoteMatch && includeRemoteJobs) {
      locationMatch = true;
      locationReason = 'Matched remote job';
      locationScore = 20;
    } else {
      const exactMatch = normalizedJobLocation === searchLocation;
      const aliasMatch = normalizedJobLocation === searchLocation || searchLocation === normalizedJobLocation;
      const fuzzyMatch = locationSim >= 0.85;

      locationMatch = exactMatch || aliasMatch || fuzzyMatch || normalizedDescription.includes(searchLocation);
      locationScore = Math.round(Math.min(1, locationSim) * 20);

      if (locationMatch) {
        if (aliasMatch) {
          locationReason = 'Matched by normalized city alias';
        } else if (exactMatch) {
          locationReason = 'Matched by normalized city text';
        } else if (fuzzyMatch) {
          locationReason = 'Matched by fuzzy location similarity';
        } else {
          locationReason = 'Matched in job description';
        }
      } else {
        locationReason = 'No location match';
      }
    }

    // Skills / description match provides a small boost
    const skillsMatch = matchesSearchText([jobText.skills || '', jobText.description || ''], searchTitle);
    const skillsScore = skillsMatch && (titleMatchType !== 'none') ? 10 : 0;

    // Total score and thresholding
    const totalScore = titleScore + locationScore + skillsScore;
    const rejectionReason = getRejectionReason(titleMatch, locationMatch);
    const shouldLogPreview = index < 20;

    if (shouldLogPreview) {
      result.log(`[Filter] Search Title: ${options.keywords || ''}`);
      result.log(`[Filter] Search Location: ${options.location || ''}`);
      result.log(`[Filter] Job Title: ${jobText.title}`);
      result.log(`[Filter] Job Location: ${jobText.location}`);
      result.log(`[Filter] Title Match Type: ${titleMatchType} Title Score: ${titleScore} Location Score: ${locationScore} Skills Score: ${skillsScore} Total: ${totalScore}`);
    }

    // Update stats counters
    if (titleMatchType !== 'none') {
      titleMatchedTotal++;
      stats.titleMatchedCount++;
    }

    const shouldCountLocation = hasLocationSearch || remoteOnly || enforceLocation;

    if (locationScore > 0 && shouldCountLocation) {
      locationMatchedTotal++;
      stats.locationMatchedCount++;
      if (remoteMatch) {
        remoteMatchedTotal++;
        stats.remoteMatchedCount++;
      }
      stats.locationMatchReason = locationReason;
    }

    // Apply scoring thresholds
    const threshold = strictMode ? 85 : 60;
    if (totalScore >= threshold) {
      filteredJobs.push(job);
      const filteredPreview = buildJobPreview({ ...job, titleMatch, locationMatch, score: totalScore, rejectionReason }, index);
      filteredJobPreviews.push(filteredPreview);
      if (titleMatchType === 'exact' && locationMatch) {
        exactMatchPreviews.push(filteredPreview);
      } else if (titleMatchType === 'related') {
        relatedMatchPreviews.push(filteredPreview);
      }
      stats.filteredCount++;
      stats.locationMatchReason = locationReason;
    } else if (shouldLogPreview) {
      rejectedJobPreviews.push({
        ...buildJobPreview(job, index),
        rejectionReason: rejectionReason || 'Rejected',
        score: totalScore
      });
    }

    if (!titleMatch && !locationMatch) {
      rejectionCounts.bothMismatch++;
    } else if (!titleMatch) {
      rejectionCounts.titleMismatch++;
    } else if (!locationMatch) {
      rejectionCounts.locationMismatch++;
    }

    if (shouldLogPreview) {
      const rawPreview = {
        ...buildJobPreview({ ...job, titleMatch, locationMatch, rejectionReason }, index),
        titleMatch,
        locationMatch,
        rejectionReason: rejectionReason || '',
        score: totalScore
      };
      rawJobPreviews.push(rawPreview);
    }
  });

  return {
    filteredJobs,
    sourceStats,
    titleMatchedTotal,
    locationMatchedTotal,
    remoteMatchedTotal,
    rawJobPreviews,
    filteredJobPreviews,
    rejectedJobPreviews,
    exactMatchPreviews,
    relatedMatchPreviews,
    rejectionCounts
  };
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
  const duplicateJobs = [];

  for (const job of jobs) {
    try {
      // Use existing Job model's duplicate detection
      const duplicate = await Job.findDuplicate(job);

      if (duplicate) {
        result.log(`[Deduplicator] Duplicate found: "${job.title}" at ${job.company}`);
        result.duplicates++;
        duplicateJobs.push({ ...job, id: duplicate.id });
      } else {
        unique.push(job);
      }
    } catch (error) {
      result.error(`[Deduplicator] Error checking duplicate: ${error.message}`);
    }
  }

  return { uniqueJobs: unique, duplicateJobs };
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
      const insertedId = await Job.addJob(job);
      result.inserted++;
      perSourceInserted[job.source] = (perSourceInserted[job.source] || 0) + 1;
      insertedJobs.push({ ...job, id: insertedId });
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
    const sourceDiagnostics = fetchResponse.sourceDiagnostics || [];
    result.fetched = rawJobs.length;
    result.sourceDiagnostics = sourceDiagnostics;
    result.log(`[Aggregator] Fetched total: ${result.fetched} jobs`);

    // Step 1b: Apply title/location filters before normalization and insert
    result.log('[Aggregator] Step 1b: Filtering jobs...');
    const { filteredJobs, sourceStats, titleMatchedTotal, locationMatchedTotal, remoteMatchedTotal, rawJobPreviews, filteredJobPreviews, rejectedJobPreviews, exactMatchPreviews, relatedMatchPreviews, rejectionCounts } = filterFetchedJobs(rawJobs, options, result);
    result.titleMatched = titleMatchedTotal;
    result.locationMatched = locationMatchedTotal;
    result.remoteMatched = remoteMatchedTotal;

    result.sourceDiagnostics = result.sourceDiagnostics.map(diagnostic => {
      const stats = sourceStats.get(diagnostic.source) || { titleMatchedCount: 0, locationMatchedCount: 0, remoteMatchedCount: 0, filteredCount: 0, locationMatchReason: '' };
      return {
        ...diagnostic,
        titleMatchedCount: stats.titleMatchedCount,
        locationMatchedCount: stats.locationMatchedCount,
        remoteMatchedCount: stats.remoteMatchedCount,
        filteredCount: stats.filteredCount,
        locationMatchReason: stats.locationMatchReason
      };
    });

    result.log(`[Aggregator] Title matched: ${result.titleMatched}`);
    result.log(`[Aggregator] Location matched: ${result.locationMatched}`);
    result.log(`[Aggregator] Remote matched: ${result.remoteMatched || 0}`);
    result.log(`[Aggregator] Filtered jobs: ${filteredJobs.length}`);

    // Step 2: Normalize all jobs
    result.log('[Aggregator] Step 2: Normalizing jobs...');
    const normalizedJobs = normalizeJobs(filteredJobs, result);
    result.log(`[Aggregator] Normalized: ${result.normalized} jobs`);

    // Step 3: Remove duplicates
    result.log('[Aggregator] Step 3: Removing duplicates...');
    const duplicateResponse = await removeDuplicates(normalizedJobs, result);
    const uniqueJobs = duplicateResponse.uniqueJobs || [];
    const duplicateJobs = duplicateResponse.duplicateJobs || [];
    result.log(`[Aggregator] Unique jobs: ${uniqueJobs.length} (${result.duplicates} duplicates)`);

    // Step 4: Save to database
    result.log('[Aggregator] Step 4: Saving jobs to database...');
    const saveResponse = await saveJobsToDatabase(uniqueJobs, result);
    const perSourceInserted = saveResponse.perSourceInserted || {};
    const insertedJobs = saveResponse.insertedJobs || [];
    const insertedJobMap = new Map();
    const duplicateJobMap = new Map();

    const buildJobKey = (job) => [
      Job.normalizeText(job && job.title),
      Job.normalizeText(job && job.company),
      Job.normalizeText(job && job.location),
      Job.normalizeText(job && job.experience || '')
    ].join('::');

    insertedJobs.forEach(job => {
      insertedJobMap.set(buildJobKey(job), job);
    });

    duplicateJobs.forEach(job => {
      duplicateJobMap.set(buildJobKey(job), job);
    });

    const displayJobs = normalizedJobs.map((job, index) => {
      const preview = filteredJobPreviews[index] || buildJobPreview(job, index);
      const key = buildJobKey(job);
      const resolved = insertedJobMap.get(key) || duplicateJobMap.get(key) || job;
      return {
        ...preview,
        id: resolved.id || null,
        job_id: resolved.id || null,
        apply_link: resolved.apply_link || preview.apply_link,
        company_logo: resolved.company_logo || preview.company_logo,
        source: resolved.source || preview.source,
        salary: resolved.salary || preview.salary,
        posted_time: resolved.posted_time || preview.posted_time
      };
    });

    result.sourceDiagnostics = result.sourceDiagnostics.map(diagnostic => ({
      ...diagnostic,
      insertedCount: perSourceInserted[diagnostic.source] || 0
    }));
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
    result.log(`Summary: Fetched=${result.fetched}, Title matched=${result.titleMatched}, Location matched=${result.locationMatched}, Remote matched=${result.remoteMatched || 0}, Inserted=${result.inserted}, Duplicates=${result.duplicates}, Failed=${result.failed}`);
    // Attach additional info for callers that need the job lists
    result.metadata = {
      perSourceFetched,
      perSourceInserted,
      sourceDiagnostics: result.sourceDiagnostics,
      searchTitle: String(options.keywords || options.title || options.job_title || ''),
      searchLocation: String(options.location || ''),
      ignoreLocationFilter: Boolean(options.ignoreLocationFilter),
      includeRemoteJobs: Boolean(options.includeRemoteJobs),
      insertedJobs: insertedJobs || [],
      displayJobs,
      uniqueJobs,
      rawJobs: rawJobs.map((job, index) => buildJobPreview(job, index)),
      rawJobsPreview: rawJobPreviews,
      filteredJobsPreview: filteredJobPreviews,
      rejectedJobPreviews,
      fetchedJobs: rawJobs.map((job, index) => buildJobPreview(job, index)),
      filteredJobs: displayJobs,
      exactMatchPreviews: displayJobs.filter(job => job.titleMatch && job.locationMatch),
      relatedMatchPreviews: displayJobs.filter(job => (job.titleMatch || job.locationMatch) && !(job.titleMatch && job.locationMatch)),
      rejectionCounts
    };

    result.fetchedJobs = result.metadata.fetchedJobs;
    result.filteredJobs = result.metadata.filteredJobs;
    result.stats = {
      fetched: result.fetched,
      titleMatched: result.titleMatched,
      locationMatched: result.locationMatched,
      remoteMatched: result.remoteMatched,
      normalized: result.normalized,
      duplicates: result.duplicates,
      inserted: result.inserted,
      failed: result.failed,
      rejectionCounts,
      noResults: filteredJobs.length === 0
    };

    if (filteredJobs.length === 0) {
      const titleText = String(options.keywords || options.title || options.job_title || 'your search');
      const locationText = String(options.location || '').trim();
      if (result.fetched > 0) {
        result.message = `We fetched ${result.fetched} jobs but none matched the current filters.`;
      } else if (titleMatchedTotal > 0 && locationText) {
        result.message = `We found ${titleMatchedTotal} ${titleText} job${titleMatchedTotal === 1 ? '' : 's'} but none in ${locationText}. Would you like to see nearby or remote jobs?`;
      } else if (locationText) {
        result.message = `No jobs found for ${titleText} in ${locationText}`;
      } else {
        result.message = `No jobs found for ${titleText}`;
      }
      result.metadata.noResults = true;
      result.metadata.noResultsMessage = result.message;
      result.metadata.rejectionSummary = rejectionCounts;
    }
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
