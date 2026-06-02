const recommendationEngine = require('./recommendationEngine');

const SEMANTIC_KEYWORDS = [
  'sql', 'mysql', 'postgresql', 'excel', 'power bi', 'tableau', 'python', 'pandas', 'numpy', 'react', 'javascript',
  'node.js', 'node', 'typescript', 'html', 'css', 'aws', 'azure', 'gcp', 'docker', 'kubernetes', 'etl', 'spark',
  'airflow', 'git', 'github', 'jira', 'figma', 'agile', 'scrum', 'api', 'rest', 'graphql', 'microservices',
  'machine learning', 'deep learning', 'data analysis', 'data visualization', 'statistics', 'testing', 'jest',
  'cypress', 'selenium', 'linux', 'linux administration', 'security', 'authentication', 'authorization', 'degree',
  'bachelor', 'master', 'mba', 'b.tech', 'be', 'm.tech', 'certification', 'certified', 'pmp', 'cissp', 'aws certified',
  'azure certified', 'google cloud', 'power query'
];

const EDUCATION_KEYWORDS = ['bachelor', 'master', 'mba', 'phd', 'b.tech', 'be', 'm.tech', 'degree', 'diploma', 'graduation'];
const CERTIFICATION_KEYWORDS = ['certified', 'certification', 'aws', 'azure', 'gcp', 'google cloud', 'pmp', 'cissp', 'scrum', 'six sigma', 'kubernetes'];

function unique(values = []) {
  return [...new Set(values.filter(Boolean).map(v => String(v).trim()).filter(Boolean))];
}

const ROLE_KEYWORDS = {
  'data analyst': ['sql', 'excel', 'power bi', 'tableau', 'dashboard', 'analytics', 'etl', 'kpi'],
  'frontend developer': ['react', 'javascript', 'api', 'performance', 'html', 'css', 'ui', 'ux'],
  'ai engineer': ['python', 'machine learning', 'ml pipelines', 'feature engineering', 'deployment']
};

function normalizeText(value = '') {
  return String(value).toLowerCase().trim();
}

function toList(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(item => String(item).trim()).filter(Boolean);
  return String(value)
    .split(/[,\n;]/)
    .map(item => item.trim())
    .filter(Boolean);
}

function extractMatchedKeywords(text = '', keywords = SEMANTIC_KEYWORDS) {
  const lower = String(text || '').toLowerCase();
  return unique(keywords.filter(keyword => lower.includes(keyword.toLowerCase())));
}

function extractEducationSignals(text = '') {
  const lower = String(text || '').toLowerCase();
  const matches = extractMatchedKeywords(lower, EDUCATION_KEYWORDS);
  const degreePatterns = [
    /b\.tech/i,
    /btech/i,
    /bachelor(?:'s)? degree/i,
    /master(?:'s)? degree/i,
    /mba/i,
    /m\.tech/i,
    /diploma/i,
    /phd/i
  ];
  degreePatterns.forEach(pattern => {
    const found = lower.match(pattern);
    if (found && found[0]) matches.push(found[0].replace(/\s+/g, ' ').trim());
  });
  return unique(matches);
}

function extractCertificationSignals(text = '') {
  const lower = String(text || '').toLowerCase();
  const matches = extractMatchedKeywords(lower, CERTIFICATION_KEYWORDS);
  const certPatterns = [
    /aws certified[^,;\n]*/i,
    /google cloud[^,;\n]*/i,
    /azure certified[^,;\n]*/i,
    /pmp[^,;\n]*/i,
    /cissp[^,;\n]*/i,
    /scrum master[^,;\n]*/i,
    /six sigma[^,;\n]*/i,
    /power bi[^,;\n]*/i
  ];
  certPatterns.forEach(pattern => {
    const found = lower.match(pattern);
    if (found && found[0]) matches.push(found[0].replace(/\s+/g, ' ').trim());
  });
  return unique(matches);
}

function extractGenericSignals(text = '') {
  return extractMatchedKeywords(text);
}

function cleanTextPreview(text = '', limit = 160) {
  return String(text || '').replace(/\s+/g, ' ').trim().slice(0, limit);
}

function detectRole(job = {}) {
  const title = normalizeText(job.title || '');
  if (title.includes('data analyst') || title.includes('analyst')) return 'Data Analyst';
  if (title.includes('frontend') || title.includes('ui')) return 'Frontend Developer';
  if (title.includes('ai engineer') || title.includes('machine learning')) return 'AI Engineer';
  return 'General';
}

function extractResumeSkills(resume = {}) {
  const breakdown = resume.skill_breakdown || {};
  if (Array.isArray(breakdown.all) && breakdown.all.length > 0) return breakdown.all;
  if (Array.isArray(resume.skills)) return resume.skills;
  return [];
}

function extractJobKeywords(job = {}) {
  const keywords = [...toList(job.skills), ...toList(job.job_description)];
  return [...new Set(keywords.map(normalizeText).filter(Boolean))];
}

function sectionScores(resume = {}, job = {}) {
  const resumeText = normalizeText(resume.extracted_text || '');
  const resumeSkills = extractResumeSkills(resume).map(normalizeText);
  const jobKeywords = extractJobKeywords(job);

  const sections = {
    summary: cleanTextPreview(resume.extracted_text || '', 350),
    skills: toList(resumeSkills),
    projects: cleanTextPreview(resume.extracted_text || '', 250),
    education: cleanTextPreview(resume.education || resume.extracted_text || '', 240),
    certifications: cleanTextPreview(resume.certifications || resume.extracted_text || '', 240)
  };

  const analysis = {};

  Object.entries(sections).forEach(([section, sectionValue]) => {
    const sourceText = Array.isArray(sectionValue) ? sectionValue.join(' ').toLowerCase() : normalizeText(sectionValue);
    const strengths = [];
    const weaknesses = [];
    const hasContent = Boolean(sourceText && sourceText.trim().length > 0);

    const sectionSignals = section === 'education'
      ? extractEducationSignals(sourceText)
      : section === 'certifications'
        ? extractCertificationSignals(sourceText)
        : extractGenericSignals(sourceText);

    jobKeywords.slice(0, 10).forEach(keyword => {
      if (!keyword) return;
      if (sourceText.includes(keyword)) strengths.push(keyword);
      else weaknesses.push(keyword);
    });

    if (strengths.length === 0 && sectionSignals.length > 0) {
      strengths.push(...sectionSignals.slice(0, 5));
    }

    if (strengths.length === 0 && hasContent) {
      strengths.push(`${section.charAt(0).toUpperCase() + section.slice(1)} content detected`);
    }

    analysis[section] = {
      strengths: [...new Set(strengths)],
      weaknesses: [...new Set(weaknesses)],
      suggestions: recommendationEngine.buildSectionRecommendations(section, weaknesses),
      hasContent,
      detectedSignals: sectionSignals
    };
  });

  return { analysis, resumeText, resumeSkills, jobKeywords };
}

function scoreATS(resume = {}, job = {}) {
  const role = detectRole(job);
  const { analysis, resumeText, resumeSkills, jobKeywords } = sectionScores(resume, job);
  const roleKeywords = ROLE_KEYWORDS[normalizeText(role)] || [];

  const sectionSignals = unique([
    ...(analysis.summary?.detectedSignals || []),
    ...(analysis.skills?.detectedSignals || []),
    ...(analysis.projects?.detectedSignals || []),
    ...(analysis.education?.detectedSignals || []),
    ...(analysis.certifications?.detectedSignals || [])
  ]);
  const resumeSignals = unique([...resumeSkills, ...sectionSignals, extractGenericSignals(resumeText)]);

  const matchedSkills = jobKeywords.filter(keyword => resumeSignals.some(skill => skill.includes(keyword) || keyword.includes(skill)));
  const missingSkills = jobKeywords.filter(keyword => !matchedSkills.includes(keyword));

  const skillOverlap = jobKeywords.length > 0 ? Math.round((matchedSkills.length / jobKeywords.length) * 35) : 0;
  const keywordDensity = Math.min(15, Math.round((matchedSkills.length / Math.max(jobKeywords.length, 1)) * 15));
  const roleRelevance = roleKeywords.filter(keyword => resumeText.includes(keyword)).length >= 2 ? 15 : 8;
  const measurableAchievements = /\d+%|\d+[kmb]?\+?|improved|increased|reduced|decreased|optimized/i.test(resumeText) ? 15 : 6;
  const resumeCompleteness = [resume.extracted_text, resume.education, resume.certifications, resume.skills].filter(Boolean).length >= 3 ? 10 : 4;
  const technicalDepth = resumeSignals.some(skill => /sql|python|react|etl|power bi|machine learning|aws|azure|kubernetes|docker/i.test(skill)) ? 10 : 5;

  const atsScore = Math.max(0, Math.min(100, skillOverlap + keywordDensity + roleRelevance + measurableAchievements + resumeCompleteness + technicalDepth));

  const strengths = matchedSkills.slice(0, 8);
  const weaknesses = missingSkills.slice(0, 8);
  const recommendations = recommendationEngine.buildRoleSpecificRecommendations(role, weaknesses, analysis, atsScore);

  return {
    atsScore,
    role,
    strengths,
    weaknesses,
    matchedSkills,
    missingSkills,
    jobKeywords,
    resumeSkills,
    sectionAnalysis: analysis,
    recommendations,
    detectedSignals: resumeSignals,
    metrics: {
      skillOverlap,
      keywordDensity,
      roleRelevance,
      measurableAchievements,
      resumeCompleteness,
      technicalDepth
    }
  };
}

function compareHistory(job = {}, resumes = []) {
  return (resumes || []).map(resume => {
    const analysis = scoreATS(resume, job);
    return {
      id: resume.id,
      filename: resume.filename,
      uploaded_at: resume.uploaded_at || resume.created_at,
      atsScore: analysis.atsScore,
      matchedSkills: analysis.matchedSkills.length,
      missingSkills: analysis.missingSkills.length
    };
  });
}

module.exports = {
  scoreATS,
  compareHistory,
  detectRole,
  extractJobKeywords,
  extractResumeSkills
};