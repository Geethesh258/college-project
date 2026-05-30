/**
 * Lever Job Source Service
 * Simulates fetching jobs from Lever API
 * In production, this would call real Lever API
 */

/**
 * Fetch jobs from Lever
 * @param {Object} options - Search options { keywords, location, limit }
 * @returns {Promise<Object[]>} Array of jobs in standardized format
 */
const { sanitizeUtf8Text } = require('../../utils/helpers');

async function fetchJobsFromLever(options = {}) {
  const { keywords = '', location = '', limit = 10 } = options;
  const apiUrl = 'mock://lever/jobs';

  console.log(`[Lever] Fetching jobs for: "${keywords}" in "${location}" (limit: ${limit})`);
  console.log(`[Lever] API request: ${apiUrl}`);
  console.log('[Lever] API status: 200 (mock)');

  // Simulate API call with mock data
  const mockJobs = [
    {
      title: 'Machine Learning Engineer',
      company: 'AI Innovations',
      location: 'silicon valley',
      salary: '180000-220000',
      experience: '4+ years',
      skills: 'python, machine learning, tensorflow',
      job_description: 'Develop and deploy machine learning models. Experience with TensorFlow and Python is essential.',
      source: 'lever',
      apply_link: 'https://lever.co/job/lv001'
    },
    {
      title: 'Product Manager',
      company: 'StartupX',
      location: 'remote',
      salary: '150000-190000',
      experience: '5+ years',
      skills: 'product management, analytics, sql',
      job_description: 'Lead product strategy and roadmap. Strong data analysis and SQL skills required.',
      source: 'lever',
      apply_link: 'https://lever.co/job/lv002'
    },
    {
      title: 'Cloud Architect',
      company: 'CloudFirst',
      location: 'seattle',
      salary: '160000-210000',
      experience: '6+ years',
      skills: 'aws, azure, kubernetes, terraform',
      job_description: 'Design cloud infrastructure for enterprise clients. AWS and Kubernetes expertise required.',
      source: 'lever',
      apply_link: 'https://lever.co/job/lv003'
    }
  ];

  // Filter by keywords if provided
  let filtered = mockJobs;
  if (keywords) {
    const kw = keywords.toLowerCase();
    filtered = mockJobs.filter(job =>
      job.title.toLowerCase().includes(kw) ||
      job.skills.toLowerCase().includes(kw)
    );
  }

  if (location) {
    const searchLocation = location.toLowerCase();
    filtered = filtered.filter(job => (job.location || '').toLowerCase().includes(searchLocation));
  }

  console.log(`[Lever] Raw jobs returned: ${mockJobs.length}`);
  console.log(`[Lever] Jobs after filtering: ${filtered.length}`);

  // Limit results
  const output = filtered.slice(0, limit);
  const sanitized = output.map(job => ({
    ...job,
    title: sanitizeUtf8Text(job.title || ''),
    company: sanitizeUtf8Text(job.company || ''),
    location: sanitizeUtf8Text(job.location || ''),
    salary: sanitizeUtf8Text(job.salary || ''),
    experience: sanitizeUtf8Text(job.experience || ''),
    skills: sanitizeUtf8Text(job.skills || ''),
    job_description: sanitizeUtf8Text(job.job_description || ''),
    source: sanitizeUtf8Text(job.source || 'lever'),
    apply_link: sanitizeUtf8Text(job.apply_link || '')
  }));

  sanitized.rawCount = mockJobs.length;
  sanitized.filteredCount = filtered.length;
  sanitized.apiUrl = apiUrl;
  sanitized.status = 'success';
  return sanitized;
}

module.exports = {
  fetchJobsFromLever
};
