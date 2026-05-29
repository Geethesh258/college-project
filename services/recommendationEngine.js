function unique(values = []) {
  return [...new Set((values || []).filter(Boolean))];
}

function toList(value = '') {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  return String(value)
    .split(/[;,\n]/)
    .map((v) => v.trim())
    .filter(Boolean);
}

function normalizeText(value = '') {
  return String(value).toLowerCase().trim();
}

function safeNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function extractResumeSkills(resume = null) {
  if (!resume) return [];
  if (resume.skill_breakdown && Array.isArray(resume.skill_breakdown.all)) return resume.skill_breakdown.all;
  if (Array.isArray(resume.skills)) return resume.skills;
  return toList(resume.skills || '');
}

function skillOverlapScore(resumeSkills = [], jobSkills = []) {
  const a = resumeSkills.map(normalizeText).filter(Boolean);
  const b = jobSkills.map(normalizeText).filter(Boolean);
  if (!a.length || !b.length) return { score: 0, matches: [] };
  const matches = b.filter((skill) => a.some((rs) => rs.includes(skill) || skill.includes(rs)));
  const score = Math.round((matches.length / Math.max(1, b.length)) * 100);
  return { score, matches: unique(matches) };
}

function parseExperienceYears(value = '') {
  const text = String(value || '').toLowerCase();
  if (!text) return 0;
  if (text.includes('fresher')) return 0;
  const match = text.match(/(\d+)/);
  return match ? Number(match[1]) : 0;
}

function parseSalaryNumber(value = '') {
  const text = String(value || '').replace(/,/g, '');
  const match = text.match(/(\d{4,})/);
  return match ? Number(match[1]) : 0;
}

function hasRemote(job = {}) {
  const location = normalizeText(job.location || '');
  return location.includes('remote') || location.includes('work from home') || location.includes('hybrid');
}

function isFresherFriendly(job = {}) {
  const exp = normalizeText(job.experience || '');
  return exp.includes('fresher') || exp === '0' || exp.includes('0-1');
}

function buildRecommendationLabels({ score, atsScore, remoteFriendly, trendingRole, fresherFriendly }) {
  const labels = [];
  if (score >= 80) labels.push('Strong Match');
  if (score >= 60) labels.push('Recommended For You');
  if (remoteFriendly) labels.push('Remote Friendly');
  if (trendingRole) labels.push('Trending Role');
  if (atsScore >= 75) labels.push('High ATS Fit');
  if (fresherFriendly) labels.push('Fresher Friendly');
  return unique(labels);
}

function buildReasonText({ matchedSkills = [], atsScore = 0, similarHistory = false, remoteFriendly = false }) {
  const reasons = [];
  if (matchedSkills.length > 0) reasons.push(`Matches your ${matchedSkills.slice(0, 3).join(' and ')} skills`);
  if (atsScore >= 70) reasons.push('Strong ATS compatibility');
  if (similarHistory) reasons.push('Similar to previously viewed jobs');
  if (remoteFriendly) reasons.push('Supports remote-friendly preference');
  return reasons.length > 0 ? reasons.join(' • ') : 'Balanced recommendation based on your profile.';
}

function getTrendingSkills(jobs = []) {
  const freq = {};
  jobs.forEach((job) => {
    toList(job.skills || '').map(normalizeText).forEach((s) => {
      if (!s) return;
      freq[s] = (freq[s] || 0) + 1;
    });
  });
  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([skill]) => skill);
}

function scoreJob(job = {}, context = {}) {
  const {
    resume = null,
    viewedJobIds = new Set(),
    appliedJobIds = new Set(),
    remotePreferred = false,
    fresherPreferred = false,
    preferredTitles = [],
    trendingSkills = []
  } = context;

  const resumeSkills = extractResumeSkills(resume);
  const jobSkills = toList(job.skills || '');
  const { score: overlapPct, matches } = skillOverlapScore(resumeSkills, jobSkills);

  const atsScore = safeNumber(job.resume_match && job.resume_match.resume_match_score, 0) || Math.min(100, Math.round(overlapPct * 0.9));
  const remoteFriendly = hasRemote(job);
  const fresherFriendly = isFresherFriendly(job);
  const experienceYears = parseExperienceYears(job.experience);
  const salary = parseSalaryNumber(job.salary);

  const preferredLower = preferredTitles.map(normalizeText).filter(Boolean);
  const titleText = normalizeText(job.title || '');
  const titleMatch = preferredLower.length > 0 && preferredLower.some((t) => titleText.includes(t) || t.includes(titleText));
  const similarHistory = viewedJobIds.has(job.id) || appliedJobIds.has(job.id);
  const trendingRole = trendingSkills.some((s) => titleText.includes(s));

  const skillFactor = Math.round(overlapPct * 0.35);
  const atsFactor = Math.round(atsScore * 0.25);
  const remoteFactor = remotePreferred && remoteFriendly ? 12 : 0;
  const fresherFactor = fresherPreferred && fresherFriendly ? 10 : 0;
  const experienceFactor = experienceYears <= 2 ? 8 : 4;
  const salaryFactor = salary > 0 ? 5 : 2;
  const titleFactor = titleMatch ? 12 : 0;
  const historyFactor = similarHistory ? 8 : 0;

  const recommendationScore = Math.max(
    0,
    Math.min(
      100,
      skillFactor + atsFactor + remoteFactor + fresherFactor + experienceFactor + salaryFactor + titleFactor + historyFactor
    )
  );

  const labels = buildRecommendationLabels({
    score: recommendationScore,
    atsScore,
    remoteFriendly,
    trendingRole,
    fresherFriendly
  });

  return {
    ...job,
    recommendation_score: recommendationScore,
    recommendation_reason: buildReasonText({
      matchedSkills: matches,
      atsScore,
      similarHistory,
      remoteFriendly
    }),
    recommendation_labels: labels,
    ats_fit: atsScore,
    matched_skills: matches
  };
}

function generateRecommendations(jobs = [], context = {}) {
  const trendingSkills = getTrendingSkills(jobs);
  const enrichedContext = { ...context, trendingSkills };

  return (jobs || [])
    .map((job) => scoreJob(job, enrichedContext))
    .sort((a, b) => (b.recommendation_score || 0) - (a.recommendation_score || 0));
}

function buildSectionRecommendations(sectionName, weaknesses = []) {
  const recommendations = [];

  if (sectionName === 'summary') {
    recommendations.push('Write a concise executive summary with role, years of experience, and core tools.');
  }

  if (sectionName === 'skills') {
    recommendations.push('Group skills by category and move the strongest role keywords to the top.');
  }

  if (sectionName === 'projects') {
    recommendations.push('Add measurable outcomes, business impact, and scale to project bullets.');
  }

  if (sectionName === 'education') {
    recommendations.push('Include relevant coursework, honors, or academic projects if work history is limited.');
  }

  if (sectionName === 'certifications') {
    recommendations.push('Highlight high-value certifications that match the target role.');
  }

  if (weaknesses.length > 0) {
    recommendations.push(`Improve the ${sectionName} section with clearer job keywords and stronger action verbs.`);
  }

  return unique(recommendations);
}

function buildRoleSpecificRecommendations(role = '', missingKeywords = [], sectionAnalysis = {}, atsScore = 0) {
  const recs = [];
  const normalizedRole = String(role).toLowerCase();

  if (atsScore < 50) {
    recs.push('Add more role-specific keywords to improve ATS visibility.');
  }

  if (normalizedRole.includes('data analyst')) {
    recs.push('Highlight SQL, Excel, dashboards, KPIs, and reporting in your summary and projects.');
    recs.push('Add measurable business outcomes such as revenue, retention, or efficiency gains.');
  }

  if (normalizedRole.includes('frontend')) {
    recs.push('Show React, API integration, and performance optimization work more prominently.');
    recs.push('Include shipped UI features with measurable user or performance outcomes.');
  }

  if (normalizedRole.includes('ai engineer') || normalizedRole.includes('machine learning')) {
    recs.push('Highlight ML pipelines, feature engineering, deployment, and model evaluation experience.');
    recs.push('Mention production systems, experimentation, and monitoring experience.');
  }

  if ((missingKeywords || []).some(keyword => /sql|query|join|etl|power bi|dashboard|analytics/i.test(keyword))) {
    recs.push('Add more SQL optimization, ETL, dashboarding, and analytics examples.');
  }

  Object.entries(sectionAnalysis || {}).forEach(([section, details]) => {
    if ((details.weaknesses || []).length > 0) {
      recs.push(`Improve the ${section} section with more concrete keywords and measurable outcomes.`);
    }
  });

  return unique(recs).slice(0, 10);
}

module.exports = {
  buildSectionRecommendations,
  buildRoleSpecificRecommendations,
  generateRecommendations,
  scoreJob,
  extractResumeSkills,
  getTrendingSkills
};