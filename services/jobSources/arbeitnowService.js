/**
 * Arbeitnow Job Source Service
 * Fetches public jobs from Arbeitnow's API.
 */

const https = require('https');
const { matchesSearchText, matchesLocationText } = require('../normalizationHelper');
const { sanitizeUtf8Text } = require('../../utils/helpers');

function requestJson(url) {
  return new Promise((resolve, reject) => {
    console.log(`[Arbeitnow] API request: ${url}`);
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 JobAutomationSystem' } }, res => {
      res.setEncoding('utf8');
      let body = '';
      console.log(`[Arbeitnow] API status: ${res.statusCode} (${url})`);
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(new Error(`Arbeitnow request failed (${res.statusCode}) for ${url}`));
        }

        try {
          resolve(JSON.parse(body));
        } catch (error) {
          reject(new Error(`Unable to parse Arbeitnow response for ${url}`));
        }
      });
    }).on('error', reject);
  });
}

function normalizeText(value = '') {
  return String(value).toLowerCase().trim().replace(/\s+/g, ' ');
}

function extractDescription(job) {
  return String(job.description || job.job_description || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesKeyword(job, keyword) {
  return matchesSearchText([
    job.title,
    job.company_name,
    job.location,
    job.tags?.join(' '),
    job.description
  ], keyword);
}

function matchesLocation(job, locationFilter) {
  return matchesLocationText([job.location], locationFilter);
}

async function fetchJobsFromArbeitnow(options = {}) {
  const { keywords = '', location = '', limit = 10 } = options;
  const url = 'https://www.arbeitnow.com/api/job-board-api';
  console.log(`[Arbeitnow] Fetching jobs for keywords="${keywords}" location="${location}" limit=${limit}`);

  try {
    const response = await requestJson(url);
    const jobs = Array.isArray(response.data) ? response.data : [];
    console.log(`[Arbeitnow] Raw jobs returned: ${jobs.length}`);

    const filtered = jobs
      .filter(job => matchesKeyword(job, keywords) && matchesLocation(job, location))
      .map(job => ({
        title: sanitizeUtf8Text(job.title || ''),
        company: sanitizeUtf8Text(job.company_name || 'unknown company'),
        location: sanitizeUtf8Text(job.location || 'remote'),
        salary: sanitizeUtf8Text(job.salary || ''),
        experience: '',
        skills: Array.isArray(job.tags) ? job.tags.map(tag => sanitizeUtf8Text(tag || '')).join(', ') : '',
        job_description: sanitizeUtf8Text(extractDescription(job)),
        source: 'arbeitnow',
        apply_link: sanitizeUtf8Text(job.url || job.apply_url || '')
      }));

    console.log(`[Arbeitnow] Matched ${filtered.length} jobs`);
    const output = filtered.slice(0, limit);
    output.rawCount = jobs.length;
    output.filteredCount = filtered.length;
    output.apiUrl = url;
    output.status = 'success';
    return output;
  } catch (error) {
    console.error(`[Arbeitnow] Fatal error: ${error.message}`);
    const empty = [];
    empty.rawCount = 0;
    empty.filteredCount = 0;
    empty.apiUrl = url;
    empty.status = 'error';
    empty.error = error.message;
    return empty;
  }
}

module.exports = { fetchJobsFromArbeitnow };