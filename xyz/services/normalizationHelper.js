/**
 * Job Data Normalization Helper
 * Standardizes job data from various sources into consistent format
 */

/**
 * Normalize job data from external sources
 * @param {Object} rawJob - Raw job object from any source
 * @returns {Object} Normalized job object
 */
function normalizeJob(rawJob) {
  if (!rawJob) return null;

  return {
    title: normalizeText(rawJob.title),
    company: normalizeText(rawJob.company),
    location: normalizeText(rawJob.location || ''),
    salary: normalizeSalary(rawJob.salary),
    experience: normalizeText(rawJob.experience || ''),
    skills: normalizeSkills(rawJob.skills),
    job_description: cleanJobDescription(rawJob.job_description),
    source: normalizeText(rawJob.source || 'unknown'),
    apply_link: normalizeLink(rawJob.apply_link || ''),
    created_at: new Date()
  };
}

/**
 * Normalize text: lowercase, trim, remove extra whitespace
 * @param {string} text - Text to normalize
 * @returns {string} Normalized text
 */
function normalizeText(text = '') {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' '); // Collapse multiple spaces
}

/**
 * Clean job description text by removing HTML, trimming spaces, and limiting length
 * @param {string} text - Job description text
 * @returns {string} Cleaned description
 */
function cleanJobDescription(text = '') {
  const rawText = String(text || '').trim();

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

  return normalizeText(String(salary));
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
    .map(skill => normalizeText(skill))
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
  const trimmed = String(link).trim();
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

  const required = ['title', 'company', 'location'];
  return required.every(field => job[field] && String(job[field]).trim().length > 0);
}

module.exports = {
  normalizeJob,
  normalizeText,
  cleanJobDescription,
  normalizeSalary,
  normalizeSkills,
  normalizeLink,
  isValidJob
};
