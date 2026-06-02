const utils = require('../utils/resumeParser');

function uniqueLower(arr) {
  return Array.from(new Set((arr || []).map(s => String(s).toLowerCase())));
}

function scoreResumeAgainstJob(resume, job) {
  // resume: object from Resume model (skills, skill_breakdown, text, parsing_confidence_score)
  // job: DB job row (title, skills, description)

  const resumeSkills = uniqueLower(resume.skills || (resume.skill_breakdown && resume.skill_breakdown.all) || []);
  const jobSkills = uniqueLower((job.skills && job.skills.split(',')) || []);
  const matched = jobSkills.filter(js => resumeSkills.some(rs => rs === js || rs.includes(js) || js.includes(rs)));
  const missing = jobSkills.filter(js => !matched.includes(js));

  // Keyword density: fraction of job keywords found in resume text
  const resumeText = String(resume.extracted_text || resume.text || '').toLowerCase();
  const jobKeywords = (job.title + ' ' + (job.description || '')).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const uniqueKeywords = Array.from(new Set(jobKeywords)).filter(k => k.length > 2);
  let foundKeywords = 0;
  uniqueKeywords.forEach(k => { if (resumeText.includes(k)) foundKeywords++; });
  const keywordDensity = uniqueKeywords.length > 0 ? (foundKeywords / uniqueKeywords.length) : 0;

  // Experience match (simple): prefer resumes that mention years or seniority similar to job level
  const expYears = Array.isArray(resume.experience) && resume.experience.length ? Number(resume.experience[0]) : 0;
  let expScore = 0;
  if (expYears >= 8) expScore = 20;
  else if (expYears >= 5) expScore = 15;
  else if (expYears >= 3) expScore = 10;
  else if (expYears >= 1) expScore = 5;

  // Certification match
  const jobCerts = (job.certifications || '').toString().toLowerCase().split(',').map(s=>s.trim()).filter(Boolean);
  const resumeCerts = (resume.certifications || []).map(c=>String(c).toLowerCase());
  const certMatch = jobCerts.filter(c => resumeCerts.includes(c)).length;
  const certScore = Math.min(10, certMatch * 5);

  // Skill overlap score (0-40)
  const skillOverlapRatio = jobSkills.length > 0 ? (matched.length / jobSkills.length) : 0;
  const skillScore = Math.round(skillOverlapRatio * 40);

  // Keyword density contribution (0-15)
  const keywordScore = Math.round(Math.min(1, keywordDensity) * 15);

  // Resume completeness heuristic (based on parsing confidence)
  const confidenceScore = Math.round(((resume.parsing_confidence_score || 40) / 100) * 15);

  // Project relevance: presence of job title or core tech words
  const title = (job.title || '').toLowerCase();
  const projectRelevance = resumeText.includes(title) ? 10 : 0;

  let total = skillScore + keywordScore + expScore + certScore + confidenceScore + projectRelevance;
  total = Math.min(100, total);

  let grade = 'Weak';
  if (total >= 90) grade = 'Excellent';
  else if (total >= 75) grade = 'Strong';
  else if (total >= 60) grade = 'Average';

  const explanation = [];
  explanation.push(`Matched ${matched.length} of ${jobSkills.length} job skills`);
  if (missing.length) explanation.push(`Missing: ${missing.slice(0,5).join(', ')}`);
  explanation.push(`Keyword coverage: ${Math.round(keywordDensity*100)}%`);
  explanation.push(`Parsing confidence: ${resume.parsing_confidence || 'Unknown'} (${resume.parsing_confidence_score || 0})`);

  return {
    score: total,
    grade,
    matchedSkills: matched,
    missingSkills: missing,
    details: {
      skillScore,
      keywordScore,
      expScore,
      certScore,
      confidenceScore,
      projectRelevance
    },
    explanation
  };
}

module.exports = {
  scoreResumeAgainstJob
};
