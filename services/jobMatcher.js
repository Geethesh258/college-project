const atsAnalyzer = require('./atsAnalyzer');

const ROLE_HINTS = {
  'Data Analyst': ['sql', 'excel', 'power bi', 'tableau', 'dashboard', 'etl', 'analytics'],
  'BI Analyst': ['power bi', 'tableau', 'excel', 'dashboard', 'reporting'],
  'Reporting Analyst': ['sql', 'excel', 'reporting', 'kpi', 'dashboard'],
  'Frontend Developer': ['react', 'javascript', 'html', 'css', 'api', 'performance'],
  'React Developer': ['react', 'javascript', 'api', 'frontend'],
  'Frontend Engineer': ['react', 'javascript', 'performance', 'ui', 'ux'],
  'AI Engineer': ['python', 'machine learning', 'feature engineering', 'deployment'],
  'Data Engineer': ['etl', 'sql', 'python', 'pipelines', 'postgresql']
};

function normalize(value = '') {
  return String(value).toLowerCase().trim();
}

function normalizeSkillsList(values = []) {
  return (values || []).map(value => normalize(value)).filter(Boolean);
}

function parseJobSkills(job = {}) {
  const fromSkills = String(job.skills || '')
    .split(',')
    .map(part => normalize(part))
    .filter(Boolean);
  const fromDescription = String(job.job_description || '')
    .toLowerCase()
    .split(/[\n,;]+/)
    .map(part => part.trim())
    .filter(Boolean);
  return [...new Set([...fromSkills, ...fromDescription])];
}

function getResumeSkills(resume = {}) {
  const breakdown = resume.skill_breakdown || {};
  if (Array.isArray(breakdown.all) && breakdown.all.length > 0) return normalizeSkillsList(breakdown.all);
  if (Array.isArray(resume.skills)) return normalizeSkillsList(resume.skills);
  return [];
}

function predictRolesFromResume(resume = {}) {
  const skills = getResumeSkills(resume);
  const scores = [];

  Object.entries(ROLE_HINTS).forEach(([role, hints]) => {
    const overlap = hints.filter(hint => skills.some(skill => skill.includes(hint) || hint.includes(skill))).length;
    if (overlap > 0) {
      scores.push({ role, score: overlap });
    }
  });

  return scores.sort((left, right) => right.score - left.score).map(item => item.role).slice(0, 3);
}

function getExperienceYears(resume = {}) {
  if (!Array.isArray(resume.experience) || resume.experience.length === 0) return 0;
  const first = Number(resume.experience[0]);
  return Number.isFinite(first) ? first : 0;
}

function parseSalary(job = {}) {
  const salary = String(job.salary || '').toLowerCase();
  const numbers = salary.match(/\d+/g) || [];
  if (numbers.length === 0) return 0;
  return Number(numbers[numbers.length - 1]) || 0;
}

function computeRecommendationScore(job = {}, resume = {}, options = {}) {
  const analysis = atsAnalyzer.scoreATS(resume, job);
  const jobSkills = parseJobSkills(job);
  const resumeSkills = getResumeSkills(resume);
  const resumeSkillSet = resumeSkills.map(normalize);
  const matchedSkills = jobSkills.filter(skill => resumeSkillSet.some(item => item.includes(skill) || skill.includes(item)));
  const skillOverlap = jobSkills.length > 0 ? Math.round((matchedSkills.length / jobSkills.length) * 100) : 0;
  const atsScore = analysis.atsScore || 0;

  const preferredRole = normalize(options.preferredRole || '');
  const title = normalize(job.title || '');
  const roleSimilarity = preferredRole && title.includes(preferredRole) ? 100 : preferredRole ? Math.max(20, Math.round((matchedSkills.length / Math.max(jobSkills.length, 1)) * 80)) : 50;

  const remotePreference = options.remotePreferred && normalize(job.location || '').includes('remote') ? 100 : 40;
  const fresherMatch = Number(options.experienceYears || 0) <= 1 && /fresher|entry|junior|associate/i.test(String(job.experience || '')) ? 100 : 50;
  const locationPreference = options.locationPreference
    ? (normalize(job.location || '').includes(normalize(options.locationPreference)) ? 100 : 45)
    : 60;

  const trustScore = Number(job.trust_score || 0);
  const highPayScore = parseSalary(job) >= 100000 ? 100 : parseSalary(job) > 0 ? 60 : 40;
  const keywordMatch = Math.min(100, skillOverlap + (analysis.missingSkills.length ? 0 : 10));

  const recommendationScore = Math.round(
    (atsScore * 0.35) +
    (skillOverlap * 0.25) +
    (keywordMatch * 0.15) +
    (roleSimilarity * 0.15) +
    (locationPreference * 0.05) +
    (trustScore * 0.03) +
    (highPayScore * 0.02)
  );

  const reasons = [];
  if (matchedSkills.length > 0) reasons.push(`Strong ${matchedSkills.slice(0, 3).join(', ')} overlap`);
  if (analysis.atsScore >= 70) reasons.push('High ATS compatibility');
  if (/dashboard|bi|analytics/i.test(String(job.job_description || ''))) reasons.push('Dashboard experience detected');
  if (remotePreference >= 90) reasons.push('Matches your remote preference');
  if (fresherMatch >= 90) reasons.push('Fresher-friendly role');
  if (trustScore >= 70) reasons.push('High-trust company/job source');

  const missingSkills = analysis.missingSkills.slice(0, 6);
  const learningSuggestions = missingSkills.slice(0, 3).map(skill => {
    const boost = skill.toLowerCase().includes('tableau') ? 18 : skill.toLowerCase().includes('etl') ? 15 : 10;
    return `Learning ${skill} could increase your match by ${boost}%`;
  });

  const flags = {
    remote: normalize(job.location || '').includes('remote'),
    fresher: /fresher|entry|junior|associate/i.test(String(job.experience || '')),
    highPay: parseSalary(job) >= 100000,
    trending: Number(options.trendingScore || 0) >= 70,
    highTrust: trustScore >= 70
  };

  return {
    jobId: job.id,
    score: Math.max(0, Math.min(100, recommendationScore)),
    atsScore,
    skillOverlap,
    keywordMatch,
    roleSimilarity,
    locationPreference,
    trustScore,
    flags,
    reasons: [...new Set(reasons)].slice(0, 5),
    missingSkills,
    learningSuggestions,
    predictedRoles: predictRolesFromResume(resume),
    matchedSkills,
    jobSkills,
    resumeSkills: resumeSkills.slice(0, 20)
  };
}

function getRecommendedJobs(jobs = [], resume = {}, applications = [], options = {}) {
  const appliedJobIds = new Set((applications || []).map(application => Number(application.job_id)));
  const preferredRole = options.preferredRole || predictRolesFromResume(resume)[0] || '';
  const experienceYears = options.experienceYears || getExperienceYears(resume);

  const recommendations = jobs
    .map(job => {
      const computed = computeRecommendationScore(job, resume, {
        preferredRole,
        experienceYears,
        locationPreference: options.locationPreference || '',
        remotePreferred: options.remotePreferred || false,
        trendingScore: options.trendingScore || 0
      });

      const applicationPenalty = appliedJobIds.has(Number(job.id)) ? 20 : 0;
      const finalScore = Math.max(0, computed.score - applicationPenalty);

      return {
        ...job,
        recommendation_score: finalScore,
        recommendation_label: finalScore >= 80 ? 'Top Match' : finalScore >= 60 ? 'Strong Match' : finalScore >= 40 ? 'Good Match' : 'Low Match',
        recommendation_reasons: computed.reasons,
        recommendation_missing_skills: computed.missingSkills,
        recommendation_learning: computed.learningSuggestions,
        recommended_roles: computeRecommendedRoles(computed.predictedRoles, computed.jobSkills, computed.resumeSkills),
        recommendation_flags: computed.flags,
        ats_score: computed.atsScore,
        skill_overlap: computed.skillOverlap
      };
    })
    .filter(job => job.recommendation_score >= 30)
    .sort((left, right) => right.recommendation_score - left.recommendation_score);

  return recommendations;
}

function computeRecommendedRoles(predictedRoles = [], jobSkills = [], resumeSkills = []) {
  const roles = [...predictedRoles];
  if (jobSkills.some(skill => /sql|power bi|tableau|excel|dashboard|etl/i.test(skill))) {
    roles.push('Data Analyst', 'BI Analyst', 'Reporting Analyst');
  }
  if (jobSkills.some(skill => /react|javascript|api|frontend/i.test(skill))) {
    roles.push('React Developer', 'Frontend Developer', 'Frontend Engineer');
  }
  if (jobSkills.some(skill => /python|machine learning|pipeline/i.test(skill))) {
    roles.push('AI Engineer', 'Data Engineer');
  }
  return [...new Set(roles)].slice(0, 5);
}

module.exports = {
  computeRecommendationScore,
  getRecommendedJobs,
  predictRolesFromResume,
  getResumeSkills,
  parseJobSkills,
  computeRecommendedRoles
};