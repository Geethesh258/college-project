const Job = require('../models/Job');
const helpers = require('../utils/helpers');

// Static user skills - can be replaced with DB-driven profile later
const DEFAULT_USER_SKILLS = ['javascript', 'node.js', 'express', 'mysql', 'python', 'html', 'css'];

/**
 * Generate resume optimization suggestions
 * @param {number} matchScore - Match percentage
 * @param {string[]} matchingSkills - Skills user already has
 * @param {string[]} missingSkills - Skills user is missing
 * @returns {string[]} Array of suggestions
 */
function generateResumeOptimization(matchScore, matchingSkills, missingSkills) {
  const suggestions = [];

  // Rule 1: Missing skills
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

/**
 * Get workday insight for a role at a company
 * Provides role-specific and company-contextual description of typical workday
 * @param {string} jobTitle - Job title
 * @param {string} companyName - Company name
 * @returns {string} Workday description
 */
function getWorkdayInsight(jobTitle = '', companyName = '') {
  const roleType = helpers.detectRoleType(jobTitle);
  const companyType = helpers.classifyCompany(companyName);
  const company = helpers.validateText(companyName) || 'your company';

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

/**
 * Get all jobs with enriched data (match score, trust, insights)
 * Optionally filtered by user input
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Express next middleware
 */
exports.getAllJobs = async (req, res, next) => {
  try {
    // Extract and normalize filter inputs
    const filters = {
      title: helpers.validateText(req.query.title) || '',
      skills: helpers.normalizeSkills(req.query.skills || ''),
      experience: helpers.validateText(req.query.experience) || '',
      location: helpers.validateText(req.query.location) || '',
      min_salary: helpers.validateText(req.query.min_salary) || '',
      max_salary: helpers.validateText(req.query.max_salary) || ''
    };

    // Check if any filters are applied
    const hasFilters = Object.values(filters).some(val => {
      if (Array.isArray(val)) return val.length > 0;
      return val !== '';
    });

    // Fetch jobs (filtered or all)
    const jobs = hasFilters ? await Job.getFilteredJobs(filters) : await Job.getAllJobs();

    // Enrich jobs with scoring and insights
    const enrichedJobs = await Promise.all(
      jobs.map(async job => {
        const matchData = helpers.buildMatchScore(job.skills || '', DEFAULT_USER_SKILLS);
        const trustData = helpers.calculateTrust(job);

        // Fetch company insights
        const companyData = await Job.getCompanyByName(job.company);
        const company_insights = companyData
          ? {
              rating: companyData.rating,
              work_life_balance: companyData.work_life_balance,
              description: companyData.description
            }
          : {
              rating: 'N/A',
              work_life_balance: 'N/A',
              description: 'No data available'
            };

        // Generate workday insight
        const workday_insight = getWorkdayInsight(job.title, job.company);

        // Generate resume suggestions
        const resume_optimization = {
          matching_skills: matchData.matching_skills,
          missing_skills: matchData.missing_skills,
          suggestions: generateResumeOptimization(
            matchData.match_score,
            matchData.matching_skills,
            matchData.missing_skills
          )
        };

        return {
          ...job,
          ...matchData,
          ...trustData,
          company_insights,
          workday_insight,
          resume_optimization
        };
      })
    );

    // Sort by match score (highest first)
    const sortedJobs = helpers.sortBy(enrichedJobs, 'match_score', 'desc');

    res.render('jobs', {
      title: 'Jobs',
      activePage: 'jobs',
      jobs: sortedJobs,
      filters,
      successMessage: req.query.success || '',
      applicationSuccessMessage: req.query.appSuccess || '',
      applicationErrorMessage: req.query.appError || ''
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Show add job form
 */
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

/**
 * Add a new job with validation
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Express next middleware
 */
exports.addJob = async (req, res, next) => {
  try {
    const { title, company, location } = req.body;
    const errors = [];

    // Validate required fields
    if (!helpers.validateText(title)) {
      errors.push('Title is required.');
    }
    if (!helpers.validateText(company)) {
      errors.push('Company is required.');
    }
    if (!helpers.validateText(location)) {
      errors.push('Location is required.');
    }

    // Validate optional URL if provided
    if (req.body.apply_link && !helpers.isValidUrl(req.body.apply_link)) {
      errors.push('Apply link must be a valid URL.');
    }

    // Return early if validation failed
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

    // Check for duplicates
    const duplicateJob = await Job.findDuplicate(req.body);
    if (duplicateJob) {
      return res.status(400).render('add-job', {
        title: 'Add Job',
        activePage: 'jobs',
        errors: [],
        formData: req.body,
        duplicateMessage: 'A job with the same title, company, and location already exists.',
        successMessage: ''
      });
    }

    // Normalize and add job
    const normalizedData = {
      ...req.body,
      title: helpers.validateText(req.body.title),
      company: helpers.validateText(req.body.company),
      location: helpers.validateText(req.body.location),
      skills: helpers.normalizeSkills(req.body.skills || '').join(', '),
      apply_link: helpers.validateText(req.body.apply_link) || null
    };

    await Job.addJob(normalizedData);

    res.redirect('/jobs?success=Job added successfully.');
  } catch (error) {
    next(error);
  }
};

/**
 * Update job status
 */
exports.updateStatus = async (req, res, next) => {
  try {
    const id = Number(req.body.id);
    const status = helpers.validateText(req.body.status);
    const validStatuses = ['Applied', 'Pending', 'Interview', 'Rejected'];

    if (!id || !status || !validStatuses.includes(status)) {
      return res.redirect('/jobs?error=Invalid status update request.');
    }

    const affectedRows = await Job.updateStatus(id, status);

    if (!affectedRows) {
      return res.redirect('/jobs?error=Job not found.');
    }

    res.redirect('/jobs?success=Job status updated.');
  } catch (error) {
    next(error);
  }
};
