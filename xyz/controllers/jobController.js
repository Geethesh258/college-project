const Job = require('../models/Job');
const Resume = require('../models/Resume');
const helpers = require('../utils/helpers');
const similarityHelper = require('../utils/similarityHelper');
const rankingHelper = require('../utils/rankingHelper');
const locationHelper = require('../utils/locationHelper');
const { cleanJobDescription } = require('../services/normalizationHelper');
const recommendationController = require('./recommendationController');

// Static user skills for now. Can be replaced with DB-driven user profile skills later.
const USER_SKILLS = ['javascript', 'node.js', 'express', 'mysql', 'python', 'html', 'css'];

function normalizeSkills(skillsText = '') {
  return helpers.normalizeSkills(skillsText);
}

function buildMatchScore(jobSkillsText, userSkills = USER_SKILLS) {
  return helpers.buildMatchScore(jobSkillsText, userSkills);
}

function buildResumeMatch(jobSkillsText = '', resumeSkills = []) {
  const required = helpers.normalizeSkills(jobSkillsText);
  const resume = helpers.normalizeSkills((resumeSkills || []).join(','));
  if (!resume.length || !required.length) {
    return {
      hasResume: resume.length > 0,
      resume_match_score: 0,
      matching_skills: [],
      missing_skills: required
    };
  }

  const matchingSkills = required.filter(skill => resume.some(rs => rs.includes(skill) || skill.includes(rs)));
  const missingSkills = required.filter(skill => !matchingSkills.includes(skill));
  return {
    hasResume: true,
    resume_match_score: Math.round((matchingSkills.length / required.length) * 100),
    matching_skills: matchingSkills,
    missing_skills: missingSkills
  };
}

function hasValidDomain(link = '') {
  const trimmed = String(link).trim();
  if (!trimmed) return false;

  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    return Boolean(parsed.hostname && parsed.hostname.includes('.'));
  } catch (error) {
    return false;
  }
}

// Classify company as service-based or product-based
function classifyCompany(companyName = '') {
  const name = String(companyName).toLowerCase().trim();
  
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

// Detect role type from job title
function detectRoleType(jobTitle = '') {
  const title = String(jobTitle).toLowerCase();
  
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

// Generate role-based workday insight
function getWorkdayInsight(jobTitle = '', companyName = '') {
  const roleType = detectRoleType(jobTitle);
  const companyType = classifyCompany(companyName);
  const company = String(companyName).trim() || 'your company';
  
  const insights = {
    'data-analyst': {
      'service-based': `At ${company}, a Data Analyst typically works on client-driven projects. Your day involves cleaning and transforming datasets, building reports using SQL and Power BI, and attending stakeholder meetings to understand business requirements. Work follows structured processes with defined timelines. You'll collaborate with business teams to translate complex data into actionable insights.`,
      'product-based': `At ${company}, a Data Analyst focuses on product metrics and user behavior. Your day includes analyzing user data, building dashboards, conducting A/B testing, and presenting insights to product teams. Work is fast-paced with focus on data-driven decision making. You'll use Python, SQL, and advanced analytics tools to uncover growth opportunities.`,
      'unknown': `As a Data Analyst, your day involves data cleaning, report building, and presenting findings to stakeholders. You'll work with SQL, Excel, or Python to analyze datasets and create visualizations. Collaboration with different teams is essential to understand business needs and deliver actionable insights.`
    },
    'frontend-developer': {
      'service-based': `At ${company}, a Frontend Developer typically works on client web applications. Your day includes building responsive UIs, conducting code reviews, and attending daily standups. You'll use frameworks like React or Angular and work closely with backend teams. Work follows Agile sprints with regular client updates and testing cycles.`,
      'product-based': `At ${company}, a Frontend Developer focuses on building scalable, high-performance user interfaces. Your day involves component development, performance optimization, and collaborating with designers and product teams. Work is innovative with emphasis on user experience. You'll use modern tooling and deploy regularly to production.`,
      'unknown': `As a Frontend Developer, your day involves building and maintaining user interfaces using HTML, CSS, and JavaScript. You'll work on responsive design, component development, and cross-browser compatibility. Collaboration with designers and backend developers is key to delivering quality experiences.`
    },
    'backend-developer': {
      'service-based': `At ${company}, a Backend Developer works on server-side logic for client projects. Your day includes API development, database optimization, and code reviews. You'll follow architectural guidelines and work with technologies like Node.js, Python, or Java. Testing and documentation are emphasized for long-term maintenance.`,
      'product-based': `At ${company}, a Backend Developer focuses on scalable, high-availability systems. Your day involves designing microservices, optimizing performance, and managing distributed systems. Work emphasizes reliability and speed. You'll use cloud technologies, containerization, and modern development practices with frequent deployments.`,
      'unknown': `As a Backend Developer, your day involves writing server-side code, building APIs, and working with databases. You'll optimize performance, implement security measures, and collaborate with frontend developers. Problem-solving and system design are core to your role.`
    },
    'full-stack-developer': {
      'service-based': `At ${company}, a Full-Stack Developer works on complete web applications for clients. Your day spans frontend UI development, backend API work, and database management. You'll follow established patterns and collaborate across teams. Work involves client communication, testing, and maintaining deployed applications.`,
      'product-based': `At ${company}, a Full-Stack Developer owns end-to-end features. Your day includes frontend development, backend services, and database design. Work is autonomous with focus on rapid iteration and innovation. You'll use modern tech stacks and have autonomy in architectural decisions.`,
      'unknown': `As a Full-Stack Developer, your day involves working across the entire application stack from frontend to backend. You'll handle user interface design, server-side logic, and database management. Your role requires versatility and collaboration with various teams.`
    },
    'qa-engineer': {
      'service-based': `At ${company}, a QA Engineer ensures quality for client deliverables. Your day includes manual testing, writing test cases, and documenting bugs. You'll work closely with developers and follow documented test plans. Work is methodical with emphasis on thoroughness and attention to detail.`,
      'product-based': `At ${company}, a QA Engineer focuses on automation and continuous testing. Your day involves writing automated tests, analyzing test coverage, and collaborating with developers on CI/CD pipelines. Work is agile with rapid feedback cycles. You'll use modern testing frameworks and contribute to test infrastructure.`,
      'unknown': `As a QA Engineer, your day involves testing software applications for bugs and issues. You'll write test cases, perform manual and automated testing, and document findings. Your role is critical in ensuring product quality before release.`
    },
    'devops': {
      'service-based': `At ${company}, a DevOps Engineer manages infrastructure for multiple client projects. Your day includes deployment management, monitoring systems, and troubleshooting issues. You'll work with CI/CD pipelines and cloud infrastructure. Work involves coordination with development teams and maintaining uptime.`,
      'product-based': `At ${company}, a DevOps Engineer focuses on scalable, reliable infrastructure. Your day includes optimizing deployments, managing cloud resources, and automating operational tasks. Work is fast-paced with focus on reliability and performance. You'll use Kubernetes, containerization, and infrastructure-as-code practices.`,
      'unknown': `As a DevOps Engineer, your day involves managing infrastructure, automating deployments, and monitoring systems. You'll work with cloud platforms and CI/CD tools. Your role is critical for ensuring smooth application delivery and operational stability.`
    },
    'project-manager': {
      'service-based': `At ${company}, a Project Manager oversees client projects. Your day involves tracking timelines, managing team coordination, and communicating with stakeholders. You'll handle resource allocation and risk management. Work follows established methodologies like Agile or Waterfall with regular status reports.`,
      'product-based': `At ${company}, a Project Manager owns product roadmaps and feature launches. Your day includes prioritization, team alignment, and stakeholder communication. Work is dynamic with focus on delivering value. You'll collaborate with product, engineering, and business teams.`,
      'unknown': `As a Project Manager, your day involves planning, coordinating, and monitoring project progress. You'll manage timelines, budgets, and team resources. Communication and stakeholder management are critical to your success.`
    },
    'general': {
      'service-based': `At ${company}, you typically work on well-defined projects with clear requirements. Your day involves collaboration with team members, following established processes, and delivering quality work. You'll participate in meetings, code reviews, and regular standups. Work emphasizes structured workflows and documentation.`,
      'product-based': `At ${company}, you work on innovative products with fast-paced iterations. Your day involves problem-solving, collaboration, and ownership of your work. You'll use modern technologies and have autonomy in your approach. Work emphasizes innovation and rapid delivery.`,
      'unknown': `Your typical workday involves collaborating with team members, working on assigned tasks, and contributing to organizational goals. You'll participate in meetings, provide updates, and maintain professional communication. Continuous learning and teamwork are key to success.`
    }
  };
  
  return insights[roleType]?.[companyType] || insights[roleType]?.['unknown'] || insights['general']['unknown'];
}

// Generate resume optimization suggestions
function generateResumeOptimization(matchScore, matchingSkills, missingSkills) {
  const suggestions = [];
  
  // Rule 1: Missing skills - suggest adding them
  if (missingSkills.length > 0) {
    suggestions.push(`Consider adding these skills to your resume: ${missingSkills.join(', ')}`);
  }
  
  // Rule 2: Low match score
  if (matchScore < 40) {
    suggestions.push('Your profile has low match with this role. Improve by adding relevant projects and certifications.');
  }
  
  // Rule 3: Medium match score
  if (matchScore >= 40 && matchScore < 70) {
    suggestions.push('Your profile has moderate alignment. Enhance your resume by highlighting projects that showcase your existing skills.');
  }
  
  // Rule 4: High match score
  if (matchScore >= 70) {
    suggestions.push('Your resume is well aligned with this role. Highlight these matching skills prominently in your resume.');
  }
  
  // Rule 5: Project improvement suggestions
  if (missingSkills.length > 0) {
    const skillCategories = {
      'data': 'data visualization or analytics',
      'design': 'UI/UX design',
      'devops': 'CI/CD or infrastructure automation',
      'cloud': 'cloud architecture',
      'mobile': 'mobile app development',
      'api': 'API development or integration',
      'security': 'security or authentication'
    };
    
    for (const [keyword, description] of Object.entries(skillCategories)) {
      if (missingSkills.some(skill => skill.includes(keyword))) {
        suggestions.push(`Add a project related to ${description} to strengthen your candidacy.`);
        break;
      }
    }
  }
  
  return suggestions;
}

function calculateTrust(job) {
  let score = 50;

  const description = String(job.job_description || '').toLowerCase();
  const source = String(job.source || '').toLowerCase();
  const link = String(job.apply_link || '').toLowerCase();
  const company = String(job.company || '').trim();

  if (source.includes('naukri') || source.includes('linkedin')) score += 20;
  if (company) score += 20;
  if (hasValidDomain(link)) score += 20;

  const suspiciousWords = [
    'earn money',
    'registration fee',
    'quick money',
    'work from home scam'
  ];

  const hasSuspiciousContent = suspiciousWords.some(word => description.includes(word));
  if (hasSuspiciousContent) score -= 40;

  if (link.includes('gmail') || link.includes('yahoo')) score -= 30;
  if (!company) score -= 20;

  score = Math.max(0, Math.min(100, score));

  let trustLabel = 'Medium';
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

exports.getAllJobs = async (req, res, next) => {
  try {
    const filters = {
      title: req.query.title || '',
      skills: req.query.skills || '',
      experience: req.query.experience || '',
      location: req.query.location || '',
      min_salary: req.query.min_salary || '',
      max_salary: req.query.max_salary || ''
    };

    const searchFilters = {
      title: filters.title.trim().toLowerCase(),
      skills: filters.skills
        .split(',')
        .map(skill => skill.trim().toLowerCase())
        .filter(Boolean),
      experience: filters.experience.trim().toLowerCase(),
      location: filters.location.trim().toLowerCase(),
      min_salary: filters.min_salary.trim(),
      max_salary: filters.max_salary.trim()
    };

    const hasFilters =
      searchFilters.title !== '' ||
      searchFilters.skills.length > 0 ||
      searchFilters.experience !== '' ||
      searchFilters.location !== '' ||
      searchFilters.min_salary !== '' ||
      searchFilters.max_salary !== '';

    let jobs = hasFilters ? await Job.getFilteredJobs(searchFilters) : await Job.getAllJobs();
    
    // If location filter yields no results, try fallback with smart matching
    if (searchFilters.location && jobs.length === 0) {
      console.log(`[Fallback] No jobs found for location: ${searchFilters.location}. Searching all jobs for smart match...`);
      jobs = await Job.getAllJobs();
    }

    const latestResume = await Resume.getLatest().catch(() => null);
    const recommendationContext = await recommendationController.getRecommendationBlocks(req).catch(() => ({
      latestResume: null,
      recommendations: [],
      rolePredictions: [],
      usageMap: {},
      appliedCount: 0,
      jobsCount: 0
    }));

    // Batch fetch supporting data to avoid N+1 queries
    const Application = require('../models/Application');
    const jobIds = jobs.map(j => j.id).filter(Boolean);
    const applications = jobIds.length > 0 ? await Application.findByJobIds(jobIds) : [];
    const appliedByJob = {};
    applications.forEach(a => {
      if (!appliedByJob[a.job_id]) appliedByJob[a.job_id] = [];
      appliedByJob[a.job_id].push(a);
    });

    const companyNames = [...new Set(jobs.map(j => String(j.company || '').toLowerCase()).filter(Boolean))];
    const companies = companyNames.length > 0 ? await Job.getCompaniesByNames(companyNames) : [];
    const companiesByName = {};
    companies.forEach(c => { companiesByName[String(c.name).toLowerCase()] = c; });

    const jobsWithScore = await Promise.all(jobs.map(async job => {
      // Extract skills directly from job description when available
      const jdSkills = helpers.extractSkillsFromJD(job.job_description || '');
      const jobSkillText = jdSkills.length > 0 ? jdSkills.join(',') : (job.skills || '');

      const trustData = calculateTrust(job);

      // Use batch-fetched company insights
      const companyData = companiesByName[String(job.company || '').toLowerCase()];
      const company_insights = companyData ? {
        rating: companyData.rating,
        work_life_balance: companyData.work_life_balance,
        description: companyData.description
      } : {
        rating: 'N/A',
        work_life_balance: 'N/A',
        description: 'No data available'
      };

      // Generate workday insight
      const workday_insight = getWorkdayInsight(job.title, job.company);

      // JD-based insights: interview questions and resume suggestions
      const interview_questions = helpers.generateInterviewQuestions(jdSkills);
      const jd_suggestions = helpers.generateJDBasedSuggestions(jdSkills, []);

      // Compute final ranking with smart location matching
      const userPrefs = {
        skills: USER_SKILLS,
        preferredLocation: req.query.location || '',
        title: req.query.title || '',
        experience: req.query.experience || '',
        isFresher: (req.query.experience === '0' || req.query.experience === '0' ),
        remotePreferred: req.query.location && req.query.location.toLowerCase().includes('remote'),
        skillWeights: { python: 2, 'machine learning': 2, javascript: 1.5 }
      };

      const ranking = rankingHelper.calculateFinalScore({
        ...job,
        trust_score: trustData.trust_score
      }, userPrefs);

      const resumeMatch = buildResumeMatch(jobSkillText, latestResume ? latestResume.skills : []);

      // Get location badge
      const locationBadge = locationHelper.getLocationBadge(job.location || '');
      const locationMatch = searchFilters.location ? locationHelper.isLocationMatch(searchFilters.location, job.location || '') : null;

      const mergedJob = {
        ...job,
        job_description: cleanJobDescription(job.job_description),
        ...trustData,
        company_insights,
        workday_insight,
        jd_insights: {
          extracted_skills: jdSkills,
          interview_questions,
          jd_suggestions
        },
        final_score: ranking.final_score,
        ranking_label: ranking.ranking_label,
        location_badge: locationBadge,
        location_match: locationMatch,
        ranking_details: ranking.details,
        resume_cta: latestResume ? '' : 'Upload your resume to unlock AI matching insights.',
        resume_match: resumeMatch,
        has_resume: Boolean(latestResume),
        alreadyApplied: Array.isArray(appliedByJob[job.id]) && appliedByJob[job.id].length > 0,
        application_status: Array.isArray(appliedByJob[job.id]) && appliedByJob[job.id].length > 0 ? appliedByJob[job.id][0].status : null
      };

      return mergedJob;
    }));

    // Deduplicate jobs by similarity and merge sources
    const deduped = [];
    for (const job of jobsWithScore) {
      const found = deduped.find(j => similarityHelper.isDuplicate(j, job));
      if (found) {
        // merge sources and prefer higher final_score
        console.log('[Dedup] Duplicate found:', job.id, 'merged into', found.id);
        found.source = [found.source, job.source].filter(Boolean).join(', ');
        if ((job.final_score || 0) > (found.final_score || 0)) {
          Object.assign(found, job);
        }
      } else {
        deduped.push(job);
      }
    }

    // Filter low-quality jobs
    let filtered = deduped.filter(j => (j.final_score || 0) >= 25);

    // If we have location filter but few results, use fallback scoring with lower threshold
    if (searchFilters.location && filtered.length === 0) {
      console.log(`[Fallback] Lowering threshold for location filter: ${searchFilters.location}`);
      filtered = deduped.filter(j => (j.final_score || 0) >= 15);
    }

    // Sort by final score desc
    filtered.sort((a, b) => (b.final_score || 0) - (a.final_score || 0));

    res.render('jobs', {
      title: 'Jobs',
      activePage: 'jobs',
      jobs: filtered,
      filters,
      successMessage: req.query.success || '',
      applicationSuccessMessage: req.query.appSuccess || '',
      applicationErrorMessage: req.query.appError || '',
      recommendedJobs: recommendationContext.recommendations.slice(0, 4),
      recommendedRoles: recommendationContext.rolePredictions,
      recommendationMessage: recommendationContext.latestResume ? '' : 'Upload your resume to unlock AI recommendations.',
      usageMap: recommendationContext.usageMap
    });
  } catch (error) {
    next(error);
  }
};

exports.showAddJobForm = (req, res) => {
  res.render('add-job', {
    title: 'Add Job',
    activePage: 'jobs',
    errors: [],
    formData: {},
    duplicateMessage: '',
    successMessage: ''
  });
};

exports.addJob = async (req, res, next) => {
  try {
    const { title, company, location } = req.body;
    const errors = [];

    if (!title || !title.trim()) errors.push('Title is required.');
    if (!company || !company.trim()) errors.push('Company is required.');
    if (!location || !location.trim()) errors.push('Location is required.');

    if (errors.length > 0) {
      return res.status(400).render('add-job', {
        title: 'Add Job',
        activePage: 'jobs',
        errors,
        formData: req.body,
        duplicateMessage: '',
        successMessage: ''
      });
    }

    const duplicateJob = await Job.findDuplicate(req.body);

    if (duplicateJob) {
      // Optional source merge for duplicates
      await Job.appendSourceIfMissing(duplicateJob.id, req.body.source);

      return res.status(200).render('add-job', {
        title: 'Add Job',
        activePage: 'jobs',
        errors: [],
        formData: req.body,
        duplicateMessage: 'Job already exists',
        successMessage: ''
      });
    }

    await Job.addJob(req.body);
    res.redirect('/jobs?success=Job added successfully');
  } catch (error) {
    next(error);
  }
};

exports.getJobDetails = async (req, res, next) => {
  try {
    const jobId = Number(req.params.id);
    if (Number.isNaN(jobId) || jobId <= 0) {
      return res.status(404).render('error', { message: 'Page Not Found', error: { status: 404 } });
    }

    const job = await Job.getById(jobId);
    if (!job) {
      return res.status(404).render('error', { message: 'Job not found', error: { status: 404 } });
    }

    const jdSkills = helpers.extractSkillsFromJD(job.job_description || '');
    const jobSkillText = jdSkills.length > 0 ? jdSkills.join(',') : (job.skills || '');
    const trustData = calculateTrust(job);
    const latestResume = await Resume.getLatest().catch(() => null);
    const ranking = rankingHelper.calculateFinalScore({ ...job, trust_score: trustData.trust_score }, {
      title: job.title,
      location: job.location,
      skills: latestResume ? latestResume.skills : USER_SKILLS
    });
    const resumeMatch = buildResumeMatch(jobSkillText, latestResume ? latestResume.skills : []);
    const companyData = await Job.getCompanyByName(job.company);
    const company_insights = companyData ? {
      rating: companyData.rating,
      work_life_balance: companyData.work_life_balance,
      description: companyData.description
    } : { rating: 'N/A', work_life_balance: 'N/A', description: 'No data available' };

    const interview_questions = helpers.generateInterviewQuestions(jdSkills);
    const jd_suggestions = helpers.generateJDBasedSuggestions(jdSkills, resumeMatch.missing_skills || []);

    const renderedJob = {
      ...job,
      job_description: cleanJobDescription(job.job_description),
      ...trustData,
      final_score: ranking.final_score,
      ranking_label: ranking.ranking_label,
      company_insights,
      resume_match: resumeMatch,
      has_resume: Boolean(latestResume),
      resume_cta: latestResume ? '' : 'Upload your resume to unlock AI matching insights.',
      jd_insights: {
        extracted_skills: jdSkills,
        interview_questions,
        jd_suggestions
      }
    };

    res.render('job-details', {
      title: `${job.title} at ${job.company}`,
      activePage: 'jobs',
      job: renderedJob
    });
  } catch (error) {
    next(error);
  }
};
