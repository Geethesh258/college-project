const Job = require('../models/Job');
const Resume = require('../models/Resume');
const Application = require('../models/Application');
const RecommendationEvent = require('../models/RecommendationEvent');
const jobMatcher = require('../services/jobMatcher');
const recommendationEngine = require('../services/recommendationEngine');

async function buildRecommendationContext(req = {}) {
  const latestResume = await Resume.getLatest().catch(() => null);
  const jobs = await Job.getAllJobs().catch(() => []);
  const applications = await Application.getApplications().catch(() => []);
  const usageEvents = await RecommendationEvent.getUsageSummary().catch(() => []);

  const remotePreferred = String(req.query && req.query.location || '').toLowerCase().includes('remote');
  const preferredRole = String(req.query && req.query.role || latestResume && latestResume.title || '').trim();
  const locationPreference = String(req.query && req.query.location || '').trim();
  const experienceYears = latestResume && Array.isArray(latestResume.experience) && latestResume.experience.length > 0
    ? Number(latestResume.experience[0]) || 0
    : 0;

  const viewedJobIds = new Set(
    usageEvents
      .filter((event) => ['ats_analysis_viewed', 'interview_prep_viewed', 'application_applied'].includes(String(event.event_type || '').toLowerCase()))
      .map((event) => Number(event.job_id))
      .filter((id) => Number.isFinite(id) && id > 0)
  );

  const appliedJobIds = new Set(
    (applications || []).map((app) => Number(app.job_id)).filter((id) => Number.isFinite(id) && id > 0)
  );

  const preferredTitles = [preferredRole, ...(latestResume && latestResume.skills ? latestResume.skills.slice(0, 3) : [])].filter(Boolean);
  const fresherPreferred = experienceYears <= 1;

  const intelligentRecommendations = latestResume
    ? recommendationEngine.generateRecommendations(jobs, {
        resume: latestResume,
        viewedJobIds,
        appliedJobIds,
        remotePreferred,
        fresherPreferred,
        preferredTitles,
        locationPreference
      })
    : [];

  const legacyRecommendations = latestResume
    ? jobMatcher.getRecommendedJobs(jobs, latestResume, applications, {
        preferredRole,
        locationPreference,
        remotePreferred,
        experienceYears,
        trendingScore: 75
      })
    : [];

  const recommendations = intelligentRecommendations.length > 0 ? intelligentRecommendations : legacyRecommendations;

  const rolePredictions = latestResume ? jobMatcher.predictRolesFromResume(latestResume) : [];
  const usageMap = usageEvents.reduce((map, event) => {
    const key = String(event.event_type || '').toLowerCase();
    map[key] = (map[key] || 0) + Number(event.event_count || 0);
    return map;
  }, {});

  return {
    latestResume,
    recommendations,
    rolePredictions,
    usageMap,
    appliedCount: applications.length,
    jobsCount: jobs.length
  };
}

async function getRecommendationBlocks(req, res, next) {
  try {
    const context = await buildRecommendationContext(req);
    return context;
  } catch (error) {
    console.error('[Recommendation Controller] Error:', error.message);
    if (next) next(error);
    return { latestResume: null, recommendations: [], rolePredictions: [], usageMap: {}, appliedCount: 0, jobsCount: 0 };
  }
}

module.exports = {
  buildRecommendationContext,
  getRecommendationBlocks
};