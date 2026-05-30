/**
 * Remotive Job Source Service
 * Fetches public remote jobs from Remotive's API.
 */

const https = require('https');
const { matchesSearchText, matchesLocationText } = require('../normalizationHelper');
const { sanitizeUtf8Text } = require('../../utils/helpers');

function requestJson(url) {
  return new Promise((resolve, reject) => {
    console.log(`[Remotive] API request: ${url}`);
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 JobAutomationSystem' } }, res => {
      res.setEncoding('utf8');
      let body = '';
      console.log(`[Remotive] API status: ${res.statusCode} (${url})`);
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
  return matchesSearchText([
    job.title,
    job.company_name,
    job.candidate_required_location,
    job.tags?.join(' '),
    job.description
  ], keyword);
}

function matchesLocation(job, locationFilter) {
  return matchesLocationText([job.candidate_required_location], locationFilter);
}

async function fetchJobsFromRemotive(options = {}) {
  const { keywords = '', location = '', limit = 10 } = options;
  const url = 'https://remotive.com/api/remote-jobs';
  console.log(`[Remotive] Fetching jobs for keywords="${keywords}" location="${location}" limit=${limit}`);

  try {
    const response = await requestJson(url);
    const jobs = Array.isArray(response.jobs) ? response.jobs : [];
    console.log(`[Remotive] Raw jobs returned: ${jobs.length}`);

    const filtered = jobs
      .filter(job => matchesKeyword(job, keywords) && matchesLocation(job, location))
      .map(job => ({
        title: sanitizeUtf8Text(job.title || ''),
        company: sanitizeUtf8Text(job.company_name || ''),
        location: sanitizeUtf8Text(job.candidate_required_location || 'remote'),
        salary: sanitizeUtf8Text(job.salary || ''),
        experience: '',
        skills: Array.isArray(job.tags) ? job.tags.map(tag => sanitizeUtf8Text(tag || '')).join(', ') : '',
        job_description: sanitizeUtf8Text(extractDescription(job)),
        source: 'remotive',
        apply_link: sanitizeUtf8Text(job.url || job.public_url || '')
      }));

    console.log(`[Remotive] Matched ${filtered.length} jobs`);
    const output = filtered.slice(0, limit);
    output.rawCount = jobs.length;
    output.filteredCount = filtered.length;
    output.apiUrl = url;
    output.status = 'success';
    return output;
  } catch (error) {
    console.error(`[Remotive] Fatal error: ${error.message}`);
    const empty = [];
    empty.rawCount = 0;
    empty.filteredCount = 0;
    empty.apiUrl = url;
    empty.status = 'error';
    empty.error = error.message;
    return empty;
  }
}

module.exports = { fetchJobsFromRemotive };