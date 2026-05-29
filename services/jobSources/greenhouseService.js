/**
 * Greenhouse Job Source Service
 * Fetches real active jobs from public Greenhouse job boards.
 */

const https = require('https');
const { cleanJobDescription } = require('../normalizationHelper');

const DEFAULT_GREENHOUSE_COMPANIES = ['stripe', 'notion', 'coinbase', 'plaid'];

function requestJson(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, res => {
        let body = '';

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
  if (!keyword) return true;

  const search = normalizeText(keyword);
  const title = normalizeText(job.title);
  const location = normalizeText(job.location || '');
  const description = normalizeText(job.job_description || '');
  const skills = normalizeText(job.skills || '');

  return [title, location, description, skills].some(field => field.includes(search));
}

function matchesLocation(job, locationFilter) {
  if (!locationFilter) return true;

  const search = normalizeText(locationFilter);
  const location = normalizeText(job.location || '');
  return location.includes(search);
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
    title: String(job.title || '').trim(),
    company,
    location: String(locationName).trim(),
    salary: '',
    experience: '',
    skills: combinedSkills.join(', '),
    job_description: cleanedDescription,
    source: 'greenhouse',
    apply_link: extractApplyLink(job, company)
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

    if (allJobs.length === 0) {
      console.log('[Greenhouse] Empty response from all companies');
      return [];
    }

    const filteredJobs = allJobs.filter(job => matchesKeyword(job, keywords) && matchesLocation(job, location));

    console.log(`[Greenhouse] Jobs matched filters: ${filteredJobs.length} of ${allJobs.length}`);

    return filteredJobs.slice(0, limit);
  } catch (error) {
    console.error(`[Greenhouse] Fatal error: ${error.message}`);
    return [];
  }
}

module.exports = {
  fetchJobsFromGreenhouse,
  DEFAULT_GREENHOUSE_COMPANIES
};
