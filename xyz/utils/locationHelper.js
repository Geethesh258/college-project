/**
 * Location Matching Helper
 * Normalizes and matches job locations intelligently
 */

const LOCATION_MAPPINGS = {
  'bangalore': 'bengaluru',
  'bengaluru': 'bangalore',
  'remote': 'work from home',
  'wfh': 'work from home',
  'work from home': 'remote',
  'hybrid': 'hybrid remote',
  'hybrid remote': 'hybrid',
};

const REMOTE_KEYWORDS = ['remote', 'work from home', 'wfh', 'fully remote', 'hybrid remote', 'hybrid'];
const NEARBY_CITIES = {
  'bangalore': ['bengaluru', 'whitefield', 'koramangala', 'indiranagar'],
  'bengaluru': ['bangalore', 'whitefield', 'koramangala', 'indiranagar'],
};

/**
 * Normalize location string
 * @param {string} location - Raw location string
 * @returns {string} Normalized location
 */
function normalizeLocation(location) {
  if (!location || typeof location !== 'string') return '';
  
  let normalized = location
    .toLowerCase()
    .trim()
    .replace(/[^\w\s]/g, '') // Remove special chars
    .replace(/\s+/g, ' '); // Normalize spaces
  
  // Apply location mappings
  if (LOCATION_MAPPINGS[normalized]) {
    normalized = LOCATION_MAPPINGS[normalized];
  }
  
  console.log(`[Location] Normalized: "${location}" → "${normalized}"`);
  return normalized;
}

/**
 * Check if user location matches job location
 * @param {string} userLocation - User's search location
 * @param {string} jobLocation - Job's location
 * @returns {object} Match result with type and score
 */
function isLocationMatch(userLocation, jobLocation) {
  if (!userLocation || !jobLocation) return { matched: false, type: 'none', score: 0 };

  const normalizedUser = normalizeLocation(userLocation);
  const normalizedJob = normalizeLocation(jobLocation);

  // Exact match
  if (normalizedUser === normalizedJob) {
    return { matched: true, type: 'exact', score: 100 };
  }

  // Remote matching
  const userIsRemote = REMOTE_KEYWORDS.includes(normalizedUser);
  const jobIsRemote = REMOTE_KEYWORDS.some(kw => normalizedJob.includes(kw));
  
  if (userIsRemote && jobIsRemote) {
    return { matched: true, type: 'remote', score: 90 };
  }

  // Partial/contains matching
  if (normalizedJob.includes(normalizedUser) || normalizedUser.includes(normalizedJob)) {
    return { matched: true, type: 'partial', score: 75 };
  }

  // Nearby cities
  const baseCity = normalizedUser.split(' ')[0];
  const nearbyList = NEARBY_CITIES[baseCity] || [];
  if (nearbyList.some(city => normalizedJob.includes(city))) {
    return { matched: true, type: 'nearby', score: 60 };
  }

  return { matched: false, type: 'none', score: 0 };
}

/**
 * Get badge label for location
 * @param {string} location - Normalized location
 * @returns {string} Badge label
 */
function getLocationBadge(location) {
  const normalized = normalizeLocation(location);
  if (REMOTE_KEYWORDS.some(kw => normalized.includes(kw))) {
    return 'Remote Friendly';
  }
  if (normalized.includes('hybrid')) {
    return 'Hybrid';
  }
  return null;
}

module.exports = {
  normalizeLocation,
  isLocationMatch,
  getLocationBadge,
  REMOTE_KEYWORDS,
  LOCATION_MAPPINGS,
};
