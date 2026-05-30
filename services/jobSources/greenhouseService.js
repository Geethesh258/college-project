/**
 * Greenhouse Job Source Service
 * Fetches real active jobs from public Greenhouse job boards.
 */

const https = require('https');
const { cleanJobDescription, matchesSearchText, matchesLocationText } = require('../normalizationHelper');
const { sanitizeUtf8Text } = require('../../utils/helpers');

const DEFAULT_GREENHOUSE_COMPANIES = ['stripe', 'notion', 'coinbase', 'plaid'];

function requestJson(url) {
  return new Promise((resolve, reject) => {
    console.log(`[Greenhouse] API request: ${url}`);
    https
      .get(url, res => {
        res.setEncoding('utf8');
        let body = '';
        console.log(`[Greenhouse] API status: ${res.statusCode} (${url})`);

        res.on('data', chunk => {
          body += chunk;
        });

        res.on('end', () => {
          // Treat 404 as empty (no public board) rather than a fatal error
          if (res.statusCode === 404) {
            return resolve({ jobs: [] });
          }

          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(new Error(`Greenhouse API request failed (${res.statusCode}) for ${url}`));
          }

          try {
            resolve(JSON.parse(body));
          } catch (error) {
            reject(new Error(`Unable to parse Greenhouse response for ${url}`));
          }
        });
      })
      .on('error', reject);
  });
}

function normalizeText(text = '') {
  return String(text).toLowerCase().trim().replace(/\s+/g, ' ');
}

function normalizeSkillsFromText(text = '') {
  const content = normalizeText(text);
  const keywords = [
    'python', 'sql', 'react', 'java', 'javascript', 'node.js', 'node', 'excel', 'power bi', 'powerbi',
    'aws', 'gcp', 'azure', 'docker', 'kubernetes', 'typescript', 'html', 'css', 'graphql', 'terraform'
  ];

  const found = new Set();

  for (const keyword of keywords) {
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(^|\\W)${escaped}(\\W|$)`, 'i');

    if (pattern.test(content)) {
      found.add(keyword === 'node' ? 'node.js' : keyword);
    }
  }

  return [...found];
}

function matchesKeyword(job, keyword) {
  return matchesSearchText([
    job.title,
    job.location || '',
    job.job_description || '',
    job.skills || ''
  ], keyword);
}

function matchesLocation(job, locationFilter) {
  return matchesLocationText([job.location || ''], locationFilter);
}

function extractApplyLink(job, company) {
  if (job.absolute_url) return job.absolute_url;
  if (job.offices && job.offices.length > 0 && job.url) return job.url;
  return `https://boards-api.greenhouse.io/v1/boards/${company}/jobs/${job.id}`;
}

function extractDescription(job) {
  const rawText = String(job.content || job.description || '');

  return rawText
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeCompanyEntry(entry) {
  if (typeof entry === 'string') {
    const board = entry.toLowerCase().trim();
    return { company: board, board };
  }

  if (entry && typeof entry === 'object') {
    const board = String(entry.board || entry.slug || entry.company || '').toLowerCase().trim();
    const company = String(entry.company || entry.name || board).toLowerCase().trim();
    return { company, board };
  }

  return { company: '', board: '' };
}

function normalizeGreenhouseJob(job, company) {
  const locationName = job.location && job.location.name ? job.location.name : '';
  const rawDescription = extractDescription(job);
  // Apply full cleanup: remove remaining HTML, truncate to 400 chars, add fallback
  const cleanedDescription = cleanJobDescription(rawDescription);
  const combinedSkills = normalizeSkillsFromText(`${job.title || ''} ${cleanedDescription}`);

  return {
    title: sanitizeUtf8Text(job.title || ''),
    company: sanitizeUtf8Text(company || ''),
    location: sanitizeUtf8Text(locationName || ''),
    salary: '',
    experience: '',
    skills: combinedSkills.join(', '),
    job_description: cleanedDescription,
    source: 'greenhouse',
    apply_link: sanitizeUtf8Text(extractApplyLink(job, company) || '')
  };
}

async function fetchCompanyJobs(companyEntry) {
  const { company, board } = normalizeCompanyEntry(companyEntry);

  if (!board) {
    console.log('[Greenhouse] Skipping invalid company entry');
    return [];
  }

  const jobsUrl = `https://boards-api.greenhouse.io/v1/boards/${board}/jobs?content=true`;
  console.log(`[Greenhouse] Fetching jobs from ${board}...`);

  const response = await requestJson(jobsUrl);
  const jobs = Array.isArray(response.jobs) ? response.jobs : [];

  if (jobs.length === 0) {
    console.log(`[Greenhouse] No jobs found for ${board}`);
    return [];
  }

  console.log(`[Greenhouse] Fetched ${jobs.length} jobs from ${board}`);
  return jobs.map(job => normalizeGreenhouseJob(job, company));
}

/**
 * Fetch jobs from Greenhouse boards.
 * @param {Object} options - Search options { keywords, location, limit, companies }
 * @returns {Promise<Object[]>} Array of jobs in standardized format
 */
async function fetchJobsFromGreenhouse(options = {}) {
  const {
    keywords = '',
    location = '',
    limit = 10,
    companies = DEFAULT_GREENHOUSE_COMPANIES
  } = options;

  const companyList = Array.isArray(companies) && companies.length > 0 ? companies : DEFAULT_GREENHOUSE_COMPANIES;
  console.log(
    `[Greenhouse] Fetching jobs for keywords="${keywords}" location="${location}" from companies=${companyList.join(', ')}`
  );

  try {
    const jobsByCompany = await Promise.all(
      companyList.map(async company => {
        try {
          return await fetchCompanyJobs(company);
        } catch (error) {
          const { board } = normalizeCompanyEntry(company);
          console.error(`[Greenhouse] Error fetching ${board || company}: ${error.message}`);
          return [];
        }
      })
    );

    const allJobs = jobsByCompany.flat().filter(Boolean);
    const rawCount = allJobs.length;

    if (allJobs.length === 0) {
      console.log('[Greenhouse] Empty response from all companies');
      const empty = [];
      empty.rawCount = 0;
      empty.filteredCount = 0;
      empty.apiUrl = `https://boards-api.greenhouse.io/v1/boards/${companyList.join(',')}/jobs?content=true`;
      empty.status = 'success';
      return empty;
    }

    const filteredJobs = allJobs.filter(job => matchesKeyword(job, keywords) && matchesLocation(job, location));

    console.log(`[Greenhouse] Jobs matched filters: ${filteredJobs.length} of ${allJobs.length}`);

    const output = filteredJobs.slice(0, limit);
    output.rawCount = rawCount;
    output.filteredCount = filteredJobs.length;
    output.apiUrl = `https://boards-api.greenhouse.io/v1/boards/${companyList.join(',')}/jobs?content=true`;
    output.status = 'success';
    return output;
  } catch (error) {
    console.error(`[Greenhouse] Fatal error: ${error.message}`);
    const empty = [];
    empty.rawCount = 0;
    empty.filteredCount = 0;
    empty.apiUrl = `https://boards-api.greenhouse.io/v1/boards/${companyList.join(',')}/jobs?content=true`;
    empty.status = 'error';
    empty.error = error.message;
    return empty;
  }
}

module.exports = {
  fetchJobsFromGreenhouse,
  DEFAULT_GREENHOUSE_COMPANIES
};
