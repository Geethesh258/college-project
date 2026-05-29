/**
 * Indeed Job Source Service
 * Simulates fetching jobs from Indeed API
 * In production, this would call real Indeed API
 */

/**
 * Fetch jobs from Indeed
 * @param {Object} options - Search options { keywords, location, limit }
 * @returns {Promise<Object[]>} Array of jobs in standardized format
 */
async function fetchJobsFromIndeed(options = {}) {
  const { keywords = '', location = '', limit = 10 } = options;

  console.log(`[Indeed] Fetching jobs for: "${keywords}" in "${location}" (limit: ${limit})`);

  // Simulate API call with mock data
  const mockJobs = [
    {
      title: 'Senior Full Stack Developer',
      company: 'TechCorp',
      location: 'remote',
      salary: '120000-150000',
      experience: '5+ years',
      skills: 'javascript, react, node.js, mysql',
      job_description: 'We are looking for a senior full stack developer to build scalable web applications. Must have strong JavaScript and React experience.',
      source: 'indeed',
      apply_link: 'https://indeed.com/job/123456'
    },
    {
      title: 'Data Analyst',
      company: 'DataSys Inc',
      location: 'mumbai',
      salary: '800000-1200000',
      experience: '2-3 years',
      skills: 'sql, python, excel, powerbi',
      job_description: 'Analyze large datasets and build dashboards. Experience with SQL and Power BI required.',
      source: 'indeed',
      apply_link: 'https://indeed.com/job/789012'
    },
    {
      title: 'DevOps Engineer',
      company: 'CloudNine',
      location: 'bangalore',
      salary: '1000000-1500000',
      experience: '3-5 years',
      skills: 'docker, kubernetes, aws, ci/cd',
      job_description: 'Manage cloud infrastructure and deployment pipelines. AWS and Kubernetes experience mandatory.',
      source: 'indeed',
      apply_link: 'https://indeed.com/job/345678'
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
  fetchJobsFromIndeed
};
