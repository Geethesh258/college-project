/**
 * Centralized Helper Functions
 * Provides reusable utilities for skill matching, scoring, validation, and normalization
 */

// ===== TEXT NORMALIZATION =====

function sanitizeUtf8Text(value = '') {
  let text = String(value);

  if (!text) {
    return '';
  }

  text = text.normalize('NFKC').replace(/\uFFFD/g, '');

  const mojibakeMarkers = ['Ã', 'Â', 'â€™', 'â€œ', 'â€', 'é¦', 'å', 'æ', 'ç'];
  const hasMojibake = mojibakeMarkers.some(marker => text.includes(marker));

  if (hasMojibake) {
    try {
      const repaired = Buffer.from(text, 'latin1').toString('utf8').normalize('NFKC').replace(/\uFFFD/g, '');
      if (repaired && repaired.length >= Math.max(1, text.length / 2)) {
        text = repaired;
      }
    } catch (error) {
      // Keep the original text if the repair heuristic fails.
    }
  }

  return text.trim();
}

/**
 * Normalize skills: lowercase, trim, split, and filter
 * @param {string} skillsText - Comma-separated skills
 * @returns {string[]} Array of normalized skill strings
 */
function normalizeSkills(skillsText = '') {
  return String(skillsText)
    .replace(/\uFFFD/g, '')
    .toLowerCase()
    .split(',')
    .map(skill => normalizeSkillToken(skill))
    .filter(Boolean);
}

/**
 * Normalize single string: lowercase and trim
 * @param {string} text - Text to normalize
 * @returns {string} Normalized text
 */
function normalizeText(text = '') {
  return sanitizeUtf8Text(text).toLowerCase().trim();
}

/**
 * Normalize individual skill token: remove punctuation but keep words/spaces
 * e.g. "Node.js" -> "nodejs"
 */
function normalizeSkillToken(skill = '') {
  return String(skill)
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/[\u2019'`]/g, '') // remove quotes
    .replace(/[^\w\s+]/g, '') // remove punctuation except word chars and spaces
    .replace(/\s+/g, ' ') // collapse multiple spaces
    .trim();
}

/**
 * Trim and validate non-empty string
 * @param {string} text - Text to validate
 * @returns {string|null} Text if valid, null otherwise
 */
function validateText(text = '') {
  const trimmed = sanitizeUtf8Text(text);
  return trimmed.length > 0 ? trimmed : null;
}

// ===== JD PARSING & JD-BASED HELPERS =====

/**
 * Extract simple keyword-based skills from a job description
 * @param {string} text - Job description text
 * @returns {string[]} Detected skills
 */
function extractSkillsFromJD(text = '') {
  const jd = String(text).toLowerCase();
  if (!jd) return [];

  const keywords = [
    'python', 'sql', 'mysql', 'postgres', 'react', 'redux', 'java', 'javascript', 'node', 'node.js',
    'excel', 'powerbi', 'aws', 'azure', 'docker', 'kubernetes', 'git', 'c++', 'c#', 'php', 'ruby'
  ];

  const found = new Set();

  for (const kw of keywords) {
    const esc = String(kw).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`\\b${esc}\\b`, 'i');
    if (pattern.test(jd)) {
      // Normalize a few variants
      if (kw === 'node') found.add('node.js');
      else if (kw === 'mysql' || kw === 'postgres') found.add('sql');
      else found.add(kw);
    }
  }

  return Array.from(found);
}

/**
 * Generate interview questions based on extracted JD skills
 * @param {string[]} skills - Extracted skills
 * @returns {string[]} Interview question list
 */
function generateInterviewQuestions(skills = []) {
  const questions = [];
  const s = skills.map(x => String(x).toLowerCase());

  if (s.some(x => x.includes('sql') || x === 'mysql' || x === 'postgres')) {
    questions.push('Explain the difference between INNER JOIN and LEFT JOIN.');
    questions.push('How would you optimize a slow SQL query?');
  }
  if (s.includes('python')) {
    questions.push('Describe how you manage dependencies and virtual environments in Python.');
    questions.push('Explain the difference between lists and tuples in Python.');
  }
  if (s.includes('react')) {
    questions.push('How do you manage state in a React application?');
    questions.push('Explain the purpose of keys in React lists.');
  }
  if (s.includes('java')) {
    questions.push('Explain OOP principles and how Java implements them.');
    questions.push('How does the Java memory model affect application performance?');
  }
  if (s.includes('excel') || s.includes('powerbi')) {
    questions.push('How do you approach data cleaning and transformation in Excel/Power BI?');
    questions.push('Describe a dashboard you built and the key metrics it tracked.');
  }
  if (s.includes('aws') || s.includes('azure')) {
    questions.push('Describe a cloud architecture you have built or worked on.');
    questions.push('How do you approach security and cost optimization in the cloud?');
  }

  // Default fallback question if nothing matched
  if (questions.length === 0) {
    questions.push('Tell me about a challenging project you worked on and the technologies you used.');
  }

  return questions;
}

/**
 * Generate resume suggestions based on JD skills and missing skills
 * @param {string[]} jdSkills - Skills extracted from JD
 * @param {string[]} missingSkills - Skills missing from resume
 * @returns {string[]} Suggestions
 */
function generateJDBasedSuggestions(jdSkills = [], missingSkills = []) {
  const suggestions = [];

  if (missingSkills && missingSkills.length > 0) {
    suggestions.push(`Add these missing skills to your resume: ${missingSkills.join(', ')}`);
  }

  if (jdSkills && jdSkills.length > 0) {
    suggestions.push(`Include ${jdSkills.slice(0, 5).join(', ')} in your summary and keywords section.`);
    suggestions.push('Add 1-2 short projects or bullets that demonstrate these skills with measurable outcomes.');
  }

  return suggestions;
}

// ===== SKILL MATCHING & SCORING =====

/**
 * Calculate skill match between user and job
 * @param {string} jobSkillsText - Job required skills
 * @param {string[]} userSkills - User's skills array
 * @returns {Object} Match data with score, matching skills, missing skills, level
 */
function buildMatchScore(jobSkillsText, userSkills = []) {
  const jobSkills = normalizeSkills(jobSkillsText);
  const normalizedUserSkills = normalizeSkills(userSkills.join(','));

  if (jobSkills.length === 0) {
    return {
      match_score: 0,
      matching_skills: [],
      missing_skills: [],
      match_level: 'low'
    };
  }

  const matchingSkills = jobSkills.filter(skill => normalizedUserSkills.includes(skill));
  const missingSkills = jobSkills.filter(skill => !normalizedUserSkills.includes(skill));
  const matchScore = Math.round((matchingSkills.length / jobSkills.length) * 100);

  let matchLevel = 'low';
  if (matchScore >= 70) matchLevel = 'high';
  else if (matchScore >= 40) matchLevel = 'medium';

  return {
    match_score: matchScore,
    matching_skills: matchingSkills,
    missing_skills: missingSkills,
    match_level: matchLevel
  };
}

/**
 * Calculate trust score for a job listing
 * @param {Object} job - Job object with various fields
 * @returns {Object} Trust score data
 */
function calculateTrust(job) {
  let score = 50;

  const description = String(job.job_description || '').toLowerCase();
  const source = String(job.source || '').toLowerCase();
  const link = String(job.apply_link || '');
  const company = String(job.company || '').trim();

  // Trusted sources
  if (source.includes('naukri') || source.includes('linkedin')) score += 20;
  if (company) score += 20;
  if (isValidUrl(link)) score += 20;

  // Suspicious keywords
  const suspiciousWords = ['earn money', 'registration fee', 'quick money', 'work from home scam'];
  const hasSuspicious = suspiciousWords.some(word => description.includes(word));
  if (hasSuspicious) score -= 40;

  // Suspicious contact methods
  if (link.includes('gmail') || link.includes('yahoo')) score -= 30;
  if (!company) score -= 20;

  score = Math.max(0, Math.min(100, score));

  let trustLabel = 'Medium Trust';
  let trustLevel = 'medium';

  if (score >= 70) {
    trustLabel = 'High Trust';
    trustLevel = 'high';
  } else if (score < 40) {
    trustLabel = 'Risky';
    trustLevel = 'risky';
  }

  return {
    trust_score: score,
    trust_label: trustLabel,
    trust_level: trustLevel
  };
}

// ===== VALIDATION =====

/**
 * Validate URL format
 * @param {string} link - URL to validate
 * @returns {boolean} True if valid URL, false otherwise
 */
function isValidUrl(link = '') {
  const trimmed = String(link).trim();
  if (!trimmed) return false;

  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    return Boolean(parsed.hostname && parsed.hostname.includes('.'));
  } catch (error) {
    return false;
  }
}

/**
 * Validate email format
 * @param {string} email - Email to validate
 * @returns {boolean} True if valid email, false otherwise
 */
function isValidEmail(email = '') {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(String(email).trim());
}

/**
 * Validate number within range
 * @param {number} value - Value to validate
 * @param {number} min - Minimum (inclusive)
 * @param {number} max - Maximum (inclusive)
 * @returns {boolean} True if in range, false otherwise
 */
function isInRange(value, min = 0, max = Infinity) {
  const num = Number(value);
  return !isNaN(num) && num >= min && num <= max;
}

// ===== COMPANY & ROLE CLASSIFICATION =====

/**
 * Classify company as service-based, product-based, or unknown
 * @param {string} companyName - Company name
 * @returns {string} Classification: 'service-based', 'product-based', or 'unknown'
 */
function classifyCompany(companyName = '') {
  const name = normalizeText(companyName);

  const serviceBasedCompanies = ['infosys', 'tcs', 'capgemini', 'accenture', 'wipro', 'hcl', 'ibm', 'dell'];
  const productBasedCompanies = ['google', 'microsoft', 'oracle', 'amazon', 'meta', 'apple', 'netflix', 'uber', 'spotify', 'slack'];

  if (serviceBasedCompanies.some(company => name.includes(company))) {
    return 'service-based';
  }
  if (productBasedCompanies.some(company => name.includes(company))) {
    return 'product-based';
  }
  return 'unknown';
}

/**
 * Detect role type from job title
 * @param {string} jobTitle - Job title
 * @returns {string} Role type identifier
 */
function detectRoleType(jobTitle = '') {
  const title = normalizeText(jobTitle);

  if (title.includes('data analyst') || title.includes('analyst')) {
    return 'data-analyst';
  }
  if (title.includes('developer') || title.includes('engineer')) {
    if (title.includes('frontend') || title.includes('ui')) return 'frontend-developer';
    if (title.includes('backend')) return 'backend-developer';
    if (title.includes('devops')) return 'devops';
    return 'full-stack-developer';
  }
  if (title.includes('qa') || title.includes('tester') || title.includes('test')) {
    return 'qa-engineer';
  }
  if (title.includes('project manager') || title.includes('pm')) {
    return 'project-manager';
  }
  if (title.includes('business analyst') || title.includes('ba')) {
    return 'business-analyst';
  }
  return 'general';
}

// ===== DATE UTILITIES =====

/**
 * Calculate days between two dates
 * @param {Date|string} date1 - First date
 * @param {Date|string} date2 - Second date (default: today)
 * @returns {number} Days difference (positive = date1 is in past)
 */
function daysDifference(date1, date2 = new Date()) {
  const d1 = new Date(date1);
  const d2 = new Date(date2);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.floor((d2 - d1) / msPerDay);
}

/**
 * Check if follow-up is needed
 * @param {Object} application - Application object
 * @returns {Object} Follow-up status and days since applied
 */
function checkFollowUp(application) {
  const result = {
    follow_up_needed: false,
    days_since_applied: null
  };

  if (!application || !application.date_applied) return result;

  const days = daysDifference(application.date_applied);
  result.days_since_applied = days;

  if (days >= 7 && String(application.status).toLowerCase() === 'applied') {
    result.follow_up_needed = true;
  }

  return result;
}

/**
 * Format date to readable string
 * @param {Date|string} date - Date to format
 * @param {string} locale - Locale code (default: 'en-US')
 * @returns {string} Formatted date
 */
function formatDate(date, locale = 'en-US') {
  return new Date(date).toLocaleDateString(locale);
}

// ===== ARRAY UTILITIES =====

/**
 * Remove duplicates from array
 * @param {*[]} arr - Array to deduplicate
 * @returns {*[]} Array with duplicates removed
 */
function removeDuplicates(arr = []) {
  return [...new Set(arr)];
}

/**
 * Sort array of objects by property
 * @param {Object[]} arr - Array to sort
 * @param {string} property - Property to sort by
 * @param {string} order - 'asc' or 'desc' (default: 'asc')
 * @returns {Object[]} Sorted array
 */
function sortBy(arr = [], property, order = 'asc') {
  return [...arr].sort((a, b) => {
    const aVal = a[property];
    const bVal = b[property];

    if (aVal < bVal) return order === 'asc' ? -1 : 1;
    if (aVal > bVal) return order === 'asc' ? 1 : -1;
    return 0;
  });
}

// ===== ERROR HANDLING =====

/**
 * Safely execute async function with error handling
 * @param {Function} fn - Async function to execute
 * @param {Function} errorCallback - Error callback (default: console.error)
 * @returns {Promise<*>} Result or error
 */
async function safeExecute(fn, errorCallback = console.error) {
  try {
    return await fn();
  } catch (error) {
    errorCallback(error);
    throw error;
  }
}

/**
 * Create user-friendly error message
 * @param {Error} error - Error object
 * @param {string} defaultMessage - Fallback message
 * @returns {string} User-friendly message
 */
function getUserFriendlyError(error, defaultMessage = 'An error occurred. Please try again.') {
  if (!error) return defaultMessage;

  const message = String(error.message || '').toLowerCase();

  if (message.includes('duplicate')) {
    return 'This record already exists. Please use different data.';
  }
  if (message.includes('not found')) {
    return 'The requested record was not found.';
  }
  if (message.includes('unauthorized')) {
    return 'You do not have permission to perform this action.';
  }
  if (message.includes('timeout')) {
    return 'The request took too long. Please try again.';
  }

  return defaultMessage;
}

// ===== EXPORTS =====

module.exports = {
  // Text normalization
  normalizeSkills,
  normalizeText,
  sanitizeUtf8Text,
  validateText,

  // Skill & scoring
  buildMatchScore,
  calculateTrust,
  // JD helpers
  extractSkillsFromJD,
  generateInterviewQuestions,
  generateJDBasedSuggestions,

  // Validation
  isValidUrl,
  isValidEmail,
  isInRange,

  // Classification
  classifyCompany,
  detectRoleType,

  // Date utilities
  daysDifference,
  checkFollowUp,
  formatDate,

  // Array utilities
  removeDuplicates,
  sortBy,

  // Error handling
  safeExecute,
  getUserFriendlyError
};
