/**
 * Remotive Job Source Service
 * Fetches public remote jobs from Remotive's API.
 */

const https = require('https');

function requestJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 JobAutomationSystem' } }, res => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(new Error(`Remotive request failed (${res.statusCode}) for ${url}`));
        }

        try {
          resolve(JSON.parse(body));
        } catch (error) {
          reject(new Error(`Unable to parse Remotive response for ${url}`));
        }
      });
    }).on('error', reject);
  });
}

function normalizeText(value = '') {
  return String(value).toLowerCase().trim().replace(/\s+/g, ' ');
}

function extractDescription(job) {
  return String(job.description || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesKeyword(job, keyword) {
  if (!keyword) return true;
  const search = normalizeText(keyword);
  return [job.title, job.company_name, job.candidate_required_location, job.tags?.join(' '), job.description]
    .map(normalizeText)
    .some(field => field.includes(search));
}

function matchesLocation(job, locationFilter) {
  if (!locationFilter) return true;
  const search = normalizeText(locationFilter);
  return normalizeText(job.candidate_required_location).includes(search);
}

async function fetchJobsFromRemotive(options = {}) {
  const { keywords = '', location = '', limit = 10 } = options;
  const url = 'https://remotive.com/api/remote-jobs';
  console.log(`[Remotive] Fetching jobs for keywords="${keywords}" location="${location}" limit=${limit}`);

  try {
    const response = await requestJson(url);
    const jobs = Array.isArray(response.jobs) ? response.jobs : [];

    const filtered = jobs
      .filter(job => matchesKeyword(job, keywords) && matchesLocation(job, location))
      .map(job => ({
        title: String(job.title || '').trim(),
        company: String(job.company_name || '').trim(),
        location: String(job.candidate_required_location || 'remote').trim(),
        salary: String(job.salary || '').trim(),
        experience: '',
        skills: Array.isArray(job.tags) ? job.tags.join(', ') : '',
        job_description: extractDescription(job),
        source: 'remotive',
        apply_link: job.url || job.public_url || ''
      }));

    console.log(`[Remotive] Matched ${filtered.length} jobs`);
    return filtered.slice(0, limit);
  } catch (error) {
    console.error(`[Remotive] Fatal error: ${error.message}`);
    return [];
  }
}

module.exports = { fetchJobsFromRemotive };