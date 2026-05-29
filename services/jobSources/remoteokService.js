/**
 * RemoteOK Job Source Service
 * Fetches public remote jobs from RemoteOK's JSON API.
 */

const https = require('https');

function requestJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 JobAutomationSystem' } }, res => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(new Error(`RemoteOK request failed (${res.statusCode}) for ${url}`));
        }

        try {
          resolve(JSON.parse(body));
        } catch (error) {
          reject(new Error(`Unable to parse RemoteOK response for ${url}`));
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
  return [job.position, job.company, job.location, job.tags?.join(' '), job.description]
    .map(normalizeText)
    .some(field => field.includes(search));
}

function matchesLocation(job, locationFilter) {
  if (!locationFilter) return true;
  const search = normalizeText(locationFilter);
  return normalizeText(job.location).includes(search);
}

async function fetchJobsFromRemoteOk(options = {}) {
  const { keywords = '', location = '', limit = 10 } = options;
  const url = 'https://remoteok.com/api';
  console.log(`[RemoteOK] Fetching jobs for keywords="${keywords}" location="${location}" limit=${limit}`);

  try {
    const response = await requestJson(url);
    const jobs = Array.isArray(response) ? response.slice(1) : [];

    const filtered = jobs
      .filter(job => job && job.position && job.company)
      .filter(job => matchesKeyword(job, keywords) && matchesLocation(job, location))
      .map(job => ({
        title: String(job.position || '').trim(),
        company: String(job.company || '').trim(),
        location: String(job.location || 'remote').trim(),
        salary: String(job.salary || '').trim(),
        experience: '',
        skills: Array.isArray(job.tags) ? job.tags.join(', ') : '',
        job_description: extractDescription(job),
        source: 'remoteok',
        apply_link: job.url || job.apply_url || ''
      }));

    console.log(`[RemoteOK] Matched ${filtered.length} jobs`);
    return filtered.slice(0, limit);
  } catch (error) {
    console.error(`[RemoteOK] Fatal error: ${error.message}`);
    return [];
  }
}

module.exports = { fetchJobsFromRemoteOk };