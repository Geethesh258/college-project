/**
 * Job Data Normalization Helper
 * Standardizes job data from various sources into consistent format
 */

const { sanitizeUtf8Text } = require('../utils/helpers');

/**
 * Normalize job data from external sources
 * @param {Object} rawJob - Raw job object from any source
 * @returns {Object} Normalized job object
 */
function normalizeJob(rawJob) {
  if (!rawJob) return null;

  return {
    title: sanitizeUtf8Text(rawJob.title || ''),
    company: sanitizeUtf8Text(rawJob.company || ''),
    location: sanitizeUtf8Text(rawJob.location || ''),
    salary: normalizeSalary(rawJob.salary),
    experience: sanitizeUtf8Text(rawJob.experience || ''),
    skills: normalizeSkills(rawJob.skills),
    job_description: cleanJobDescription(rawJob.job_description),
    source: sanitizeUtf8Text(rawJob.source || ''),
    apply_link: normalizeLink(sanitizeUtf8Text(rawJob.apply_link || '')),
    created_at: new Date()
  };
}

/**
 * Normalize text: lowercase, trim, remove extra whitespace
 * @param {string} text - Text to normalize
 * @returns {string} Normalized text
 */
function normalizeText(text = '') {
  return sanitizeUtf8Text(text)
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' '); // Collapse multiple spaces
}

function stripLocationNoise(text = '') {
  return normalizeText(text).replace(/[^a-z0-9]+/g, ' ').trim();
}

const LOCATION_ALIASES = [
  { canonical: 'bangalore', aliases: ['bangalore', 'bengaluru', 'banglore', 'bengalore', 'blr'] },
  { canonical: 'mumbai', aliases: ['mumbai', 'bombay'] },
  { canonical: 'delhi', aliases: ['delhi', 'new delhi'] },
  { canonical: 'hyderabad', aliases: ['hyderabad'] },
  { canonical: 'pune', aliases: ['pune'] },
  { canonical: 'remote', aliases: ['remote', 'work from home', 'wfh', 'telecommute'] }
];

function canonicalizeLocation(text = '') {
  const normalized = stripLocationNoise(text);
  if (!normalized) return '';

  for (const group of LOCATION_ALIASES) {
    if (group.aliases.some(alias => normalized.includes(stripLocationNoise(alias)))) {
      return group.canonical;
    }
  }

  return normalized;
}

function calculateSimilarity(left = '', right = '') {
  const a = stripLocationNoise(left);
  const b = stripLocationNoise(right);
  if (!a || !b) return 0;
  if (a === b) return 1;

  const matrix = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }

  const distance = matrix[a.length][b.length];
  return 1 - distance / Math.max(a.length, b.length);
}

function normalizeLocationText(text = '') {
  return canonicalizeLocation(text);
}

function splitTitleTerms(text = '') {
  return normalizeText(text)
    .replace(/[^a-z0-9+.#\-/\s]/g, ' ')
    .split(/[\s,|/]+/)
    .map(term => term.trim())
    .filter(term => term.length > 1);
}

function expandTitleTerm(term = '') {
  const aliases = {
    developer: ['developer', 'engineer', 'programmer', 'software'],
    engineer: ['engineer', 'developer', 'programmer', 'software'],
    software: ['software', 'developer', 'engineer'],
    backend: ['backend', 'back-end', 'server', 'platform'],
    frontend: ['frontend', 'front-end', 'ui', 'web'],
    fullstack: ['fullstack', 'full-stack', 'full stack', 'software'],
    full: ['full'],
    stack: ['stack'],
    analyst: ['analyst', 'analytics'],
    analytics: ['analytics', 'analyst', 'analysis'],
    data: ['data'],
    python: ['python'],
    java: ['java'],
    hr: ['hr', 'human resources', 'recruiter', 'talent'],
    recruiter: ['recruiter', 'talent', 'sourcing']
  };

  return aliases[term] || [term];
}

function matchesTitleText(fields = [], titleFilter = '') {
  const normalizedFields = fields.map(field => normalizeText(field));
  const exact = normalizeText(titleFilter);

  if (!exact) return true;

  if (normalizedFields.some(field => field.includes(exact))) {
    return true;
  }

  const searchTerms = splitTitleTerms(titleFilter);
  if (searchTerms.length === 0) return false;

  const expandedTerms = [...new Set(searchTerms.flatMap(term => expandTitleTerm(term)))];
  const matches = new Set();

  for (const term of expandedTerms) {
    for (const field of normalizedFields) {
      if (field.includes(term)) {
        matches.add(term);
        break;
      }
    }
  }

  if (searchTerms.length === 1) {
    return matches.size > 0;
  }

  return matches.size >= Math.min(2, searchTerms.length);
}

function splitSearchTerms(text = '') {
  return normalizeText(text)
    .split(/[\s,|/]+/)
    .map(term => term.trim())
    .filter(term => term.length > 1);
}

function matchesSearchText(fields = [], keyword = '') {
  const normalizedFields = fields.map(field => normalizeText(field));
  const exact = normalizeText(keyword);

  if (!exact) return true;

  if (normalizedFields.some(field => field.includes(exact))) {
    return true;
  }

  const terms = splitSearchTerms(keyword);
  if (terms.length <= 1) return false;

  return terms.some(term => normalizedFields.some(field => field.includes(term)));
}

function matchesLocationText(fields = [], locationFilter = '') {
  const normalizedFields = fields.map(field => canonicalizeLocation(field));
  const exact = canonicalizeLocation(locationFilter);

  if (!exact) return true;

  if (normalizedFields.some(field => field.includes(exact))) {
    return true;
  }

  return normalizedFields.some(field => calculateSimilarity(field, exact) >= 0.72);
}

function isRemoteLocation(text = '') {
  const normalized = stripLocationNoise(text);
  return LOCATION_ALIASES.find(group => group.canonical === 'remote').aliases.some(alias => normalized.includes(stripLocationNoise(alias)));
}

/**
 * Clean job description text by removing HTML, trimming spaces, and limiting length
 * @param {string} text - Job description text
 * @returns {string} Cleaned description
 */
function cleanJobDescription(text = '') {
  const rawText = sanitizeUtf8Text(text || '');

  if (!rawText) {
    return 'No description available';
  }

  const cleaned = rawText
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return 'No description available';
  }

  if (cleaned.length > 400) {
    return `${cleaned.slice(0, 400).trimEnd()}...`;
  }

  return cleaned;
}

/**
 * Normalize salary field
 * @param {string|number|Object} salary - Salary data
 * @returns {string} Normalized salary string
 */
function normalizeSalary(salary) {
  if (!salary) return '';

  if (typeof salary === 'object') {
    const min = salary.min || salary.minimum || '';
    const max = salary.max || salary.maximum || '';
    if (min && max) {
      return `${min}-${max}`;
    }
    if (min) return String(min);
    if (max) return String(max);
  }

  return sanitizeUtf8Text(String(salary));
}

/**
 * Normalize skills: lowercase, split by comma, remove duplicates
 * @param {string|string[]} skills - Skills data
 * @returns {string} Comma-separated normalized skills
 */
function normalizeSkills(skills) {
  if (!skills) return '';

  let skillList = [];

  if (Array.isArray(skills)) {
    skillList = skills;
  } else if (typeof skills === 'string') {
    skillList = skills.split(',').map(s => s.trim());
  } else {
    return '';
  }

  // Lowercase, trim, remove duplicates
  const normalized = skillList
    .map(skill => sanitizeUtf8Text(skill).toLowerCase())
    .filter(skill => skill.length > 0);

  const unique = [...new Set(normalized)];
  return unique.join(', ');
}

/**
 * Normalize URL/link
 * @param {string} link - URL to normalize
 * @returns {string} Normalized URL
 */
function normalizeLink(link = '') {
  const trimmed = sanitizeUtf8Text(link);
  if (!trimmed) return '';

  // Add https:// if missing
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
    return 'https://' + trimmed;
  }

  return trimmed;
}

/**
 * Validate normalized job has required fields
 * @param {Object} job - Normalized job object
 * @returns {boolean} True if valid, false otherwise
 */
function isValidJob(job) {
  if (!job) return false;

  const required = ['title', 'company', 'source'];
  return required.every(field => job[field] && String(job[field]).trim().length > 0);
}

module.exports = {
  normalizeJob,
  normalizeText,
  stripLocationNoise,
  normalizeLocationText,
  canonicalizeLocation,
  calculateSimilarity,
  isRemoteLocation,
  splitTitleTerms,
  expandTitleTerm,
  matchesTitleText,
  splitSearchTerms,
  matchesSearchText,
  matchesLocationText,
  cleanJobDescription,
  normalizeSalary,
  normalizeSkills,
  normalizeLink,
  isValidJob
};
