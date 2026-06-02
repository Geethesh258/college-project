const Job = require('../models/Job');
const Resume = require('../models/Resume');
const atsAnalyzer = require('../services/atsAnalyzer');
const RecommendationEvent = require('../models/RecommendationEvent');

exports.getResumeAnalysis = async (req, res, next) => {
  try {
    const jobId = req.params.id;
    console.log('[ATS Controller] Resume analysis route hit:', { jobId });

    const job = await Job.getById(jobId);
    if (!job) {
      return res.status(404).render('error', {
        title: 'Resume Analysis',
        message: 'Job not found',
        error: { status: 404, message: 'Job not found' }
      });
    }

    const latestResume = await Resume.getLatest().catch(() => null);
    const history = await Resume.getAll().catch(() => []);

    if (!latestResume) {
      return res.render('resume-analysis', {
        title: `ATS Analysis - ${job.title}`,
        activePage: 'jobs',
        job,
        analysis: null,
        latestResume: null,
        history: [],
        improvement: 0,
        message: 'Upload a resume to unlock ATS analysis.'
      });
    }

    const analysis = atsAnalyzer.scoreATS(latestResume, job);
    const historyComparison = atsAnalyzer.compareHistory(job, history.slice(0, 5));
    const improvement = historyComparison.length > 1 ? historyComparison[0].atsScore - historyComparison[1].atsScore : 0;

    console.log('[ATS Controller] Analysis ready:', {
      jobId,
      atsScore: analysis.atsScore,
      matchedSkills: analysis.matchedSkills.length,
      missingSkills: analysis.missingSkills.length
    });

    res.render('resume-analysis', {
      title: `ATS Analysis - ${job.title}`,
      activePage: 'jobs',
      job,
      analysis,
      latestResume,
      history: historyComparison,
      improvement,
      message: ''
    });

    await RecommendationEvent.logEvent('ats_analysis_viewed', Number(jobId), { atsScore: analysis.atsScore }).catch(() => {});

    console.log('[ATS Controller] Resume analysis rendered successfully:', { jobId });
  } catch (error) {
    console.error('[ATS Controller] Error:', error.message);
    next(error);
  }
};