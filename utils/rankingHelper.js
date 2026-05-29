const { calculateSimilarity } = require('./similarityHelper');
const { isLocationMatch, normalizeLocation } = require('./locationHelper');

const WEIGHTS = {
  skills: 0.40,
  title: 0.25,
  location: 0.15,
  experience: 0.10,
  salary: 0.05,
  trust: 0.05,
};

function parseSalary(salary = '') {
  const text = String(salary || '').replace(/[,\$]/g, '').toLowerCase();
  const nums = text.match(/\d{2,}/g);
  if (!nums || nums.length === 0) return null;
  const numbers = nums.map(n => Number(n));
  if (numbers.length === 1) return { min: numbers[0], max: numbers[0] };
  return { min: Math.min(...numbers), max: Math.max(...numbers) };
}

function computeSkillsScore(jobSkillsText = '', userSkills = [], skillWeights = {}) {
  const jobTokens = String(jobSkillsText || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  if (jobTokens.length === 0) return 30;

  let totalWeight = 0;
  let matchedWeight = 0;

  jobTokens.forEach(skill => {
    const base = skillWeights[skill] || 1;
    totalWeight += base;
    if (userSkills.map(s => s.toLowerCase()).includes(skill)) {
      matchedWeight += base;
    }
  });

  return totalWeight === 0 ? 30 : Math.round((matchedWeight / totalWeight) * 100);
}

function calculateLocationScore(jobLocation = '', userLocation = '') {
  if (!userLocation) return 50;
  const match = isLocationMatch(userLocation, jobLocation);
  return match.score;
}

function fresherScore(job = {}, userIsFresher = false) {
  const exp = String(job.experience || '').toLowerCase();
  if (userIsFresher && exp.includes('fresher')) return 100;
  if (userIsFresher && exp === '') return 80;
  if (userIsFresher) return 40;
  return 60;
}

function salaryScore(job = {}, preferMin = 0, preferMax = Infinity) {
  const s = parseSalary(job.salary_max || job.salary || '');
  if (!s) return 50;
  if (s.max / Math.max(1, s.min) > 10) return 20;
  const mid = (s.min + s.max) / 2;
  if (mid >= preferMin && mid <= preferMax) return 100;
  if (mid >= preferMin * 0.8 && mid <= preferMax * 1.2) return 70;
  return 40;
}

function calculateTitleScore(jobTitle = '', userTitle = '') {
  if (!userTitle || !jobTitle) return 50;
  const jobTitleNorm = String(jobTitle).toLowerCase().trim();
  const userTitleNorm = String(userTitle).toLowerCase().trim();
  if (jobTitleNorm === userTitleNorm) return 100;
  if (jobTitleNorm.includes(userTitleNorm) || userTitleNorm.includes(jobTitleNorm)) return 85;
  const sim = calculateSimilarity(jobTitleNorm, userTitleNorm);
  return Math.round(sim * 100);
}

function calculateExperienceScore(jobExp = '', userExp = '') {
  if (!userExp && !jobExp) return 60;
  if (!jobExp) return 50;
  if (!userExp) return 40;
  const userExpNum = parseInt(userExp) || 0;
  const jobExpNum = parseInt(jobExp) || 0;
  if (userExpNum === 0 && jobExpNum <= 1) return 100;
  if (userExpNum === 0 && jobExpNum > 3) return 30;
  const diff = Math.abs(userExpNum - jobExpNum);
  if (diff === 0) return 100;
  if (diff <= 2) return 80;
  if (diff <= 4) return 60;
  return 40;
}

function calculateTrustScore(job = {}) {
  let score = 50;
  if (job.company_rating && job.company_rating >= 4.0) score += 30;
  else if (job.company_rating && job.company_rating >= 3.5) score += 15;
  if (job.application_count && job.application_count > 100) score += 15;
  return Math.min(score, 100);
}

function calculateFinalScore(job = {}, userPrefs = {}) {
  const userSkills = userPrefs.skills || [];
  const skillWeights = userPrefs.skillWeights || {};
  const userLocation = userPrefs.preferredLocation || userPrefs.location || '';
  const userTitle = userPrefs.title || '';
  const userIsFresher = Boolean(userPrefs.isFresher);
  const preferMin = Number(userPrefs.preferMinSalary || 0);
  const preferMax = Number(userPrefs.preferMaxSalary || Infinity);
  const userExp = userPrefs.experience || '';

  const scores = {
    skills: computeSkillsScore(job.skills || job.job_description || '', userSkills, skillWeights),
    title: calculateTitleScore(job.title || '', userTitle),
    location: calculateLocationScore(job.location || '', userLocation),
    experience: calculateExperienceScore(job.experience_level || job.experience || '', userExp),
    salary: salaryScore(job, preferMin, preferMax),
    trust: calculateTrustScore(job),
  };

  const final = (
    scores.skills * WEIGHTS.skills +
    scores.title * WEIGHTS.title +
    scores.location * WEIGHTS.location +
    scores.experience * WEIGHTS.experience +
    scores.salary * WEIGHTS.salary +
    scores.trust * WEIGHTS.trust
  );

  const finalScore = Math.round(final);
  let label = 'Low Match';
  if (finalScore >= 85) label = 'Highly Recommended';
  else if (finalScore >= 60) label = 'Good Match';

  console.log(`[Ranking] Job: ${job.title} | Score: ${finalScore} | Label: ${label}`);

  return {
    final_score: finalScore,
    ranking_label: label,
    details: scores,
  };
}

function sortJobsByRanking(jobs = [], userPrefs = {}) {
  return jobs
    .map(job => ({
      ...job,
      ranking: calculateFinalScore(job, userPrefs),
    }))
    .sort((a, b) => b.ranking.final_score - a.ranking.final_score);
}

function getFallbackMatches(allJobs = [], userPrefs = {}, threshold = 50) {
  return allJobs
    .map(job => ({
      ...job,
      ranking: calculateFinalScore(job, userPrefs),
    }))
    .filter(job => job.ranking.final_score >= threshold)
    .sort((a, b) => b.ranking.final_score - a.ranking.final_score);
}

module.exports = {
  calculateFinalScore,
  parseSalary,
  computeSkillsScore,
  calculateLocationScore,
  calculateTitleScore,
  calculateExperienceScore,
  calculateTrustScore,
  sortJobsByRanking,
  getFallbackMatches,
  WEIGHTS,
};
