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
async function fetchJobsFromLever(options = {}) {
  const { keywords = '', location = '', limit = 10 } = options;

  console.log(`[Lever] Fetching jobs for: "${keywords}" in "${location}" (limit: ${limit})`);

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

  // Limit results
  return filtered.slice(0, limit);
}

module.exports = {
  fetchJobsFromLever
};
