/**
 * Interview Preparation Controller
 * Handles interview prep routes and rendering
 */

const interviewService = require('../services/interviewService');
const RecommendationEvent = require('../models/RecommendationEvent');

async function getInterviewPrep(req, res, next) {
  try {
    const jobId = req.params.id || req.params.jobId;
    const userId = req.user ? req.user.id : null;

    console.log('[Interview Controller] Interview prep route hit:', { jobId, userId });

    const result = await interviewService.getInterviewPrep(jobId, userId);

    if (!result.success) {
      console.log('[Interview Controller] Interview prep lookup failed:', { jobId, error: result.error });
      return res.status(404).render('error', {
        title: 'Interview Prep',
        message: 'Interview preparation is unavailable for this job right now.',
        error: { status: 404, message: result.error || 'Job not found' }
      });
    }

    const { job, prep } = result.data;

    console.log('[Interview Controller] Interview prep fetched:', {
      jobId,
      jobTitle: job.title,
      company: job.company
    });

    res.render('interview-prep', {
      title: `Interview Prep - ${job.title}`,
      activePage: 'jobs',
      job,
      prep,
      prepTitle: `${job.title} at ${job.company}`,
      userHasResume: false // Will be set by middleware if user has resume
    });

    await RecommendationEvent.logEvent('interview_prep_viewed', Number(jobId), { role: job.title, company: job.company }).catch(() => {});

    console.log('[Interview Controller] Interview prep rendered successfully:', { jobId });
  } catch (error) {
    console.error('[Interview Controller] Error:', error.message);
    next(error);
  }
}

exports.getInterviewPrep = getInterviewPrep;
exports.showInterviewPrep = getInterviewPrep;

exports.startMockInterview = async (req, res, next) => {
  try {
    const jobId = req.params.jobId;
    const result = await interviewService.getInterviewPrep(jobId, null);

    if (!result.success) {
      return res.status(404).json({ success: false, error: 'Job not found' });
    }

    const { prep } = result.data;
    const allQuestions = [
      ...prep.technicalQuestions,
      ...prep.hrQuestions,
      ...prep.companySpecificQuestions,
      ...prep.scenarioQuestions
    ];

    res.json({
      success: true,
      totalQuestions: allQuestions.length,
      questions: allQuestions,
      preparationTime: Math.ceil(allQuestions.length * 2) // 2 minutes per question
    });

    await RecommendationEvent.logEvent('interview_prep_started', Number(jobId), { totalQuestions: allQuestions.length }).catch(() => {});
  } catch (error) {
    console.error('[Interview Controller] Mock interview error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
};

module.exports = exports;
