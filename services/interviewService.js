/**
 * Interview Preparation Service
 * Handles interview preparation logic and data fetching
 */

const Job = require('../models/Job');
const Resume = require('../models/Resume');
const interviewGenerator = require('../utils/interviewGenerator');

async function getInterviewPrep(jobId, userId) {
  try {
    // Get job details
    const job = await Job.getById(jobId);
    if (!job) {
      console.log('[Interview Service] Job not found:', { jobId, userId });
      return { success: false, error: 'Job not found' };
    }

    console.log('[Interview Service] Fetched job:', {
      jobId,
      title: job.title,
      company: job.company
    });

    // Get user's latest resume if they have one
    let resume = null;
    try {
      resume = await Resume.getLatest();
    } catch (e) {
      // Resume fetch error, continue with null
    }

    // Generate interview prep
    const prep = interviewGenerator.generateInterviewPrep(job, resume);

    console.log('[Interview Service] Generated interview prep:', {
      jobId,
      technicalQuestions: prep.technicalQuestions.length,
      hrQuestions: prep.hrQuestions.length,
      companySpecificQuestions: prep.companySpecificQuestions.length,
      scenarioQuestions: prep.scenarioQuestions.length
    });

    return {
      success: true,
      data: {
        jobId,
        job: {
          title: job.title,
          company: job.company,
          location: job.location,
          salary: job.salary,
          experience: job.experience,
          description: job.job_description ? job.job_description.substring(0, 500) : 'N/A'
        },
        prep
      }
    };
  } catch (error) {
    console.error('[Interview Service] Error:', error.message);
    return { success: false, error: error.message };
  }
}

module.exports = {
  getInterviewPrep
};
