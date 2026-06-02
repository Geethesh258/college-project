const recommendationController = require('./recommendationController');

// Get home page
exports.getHome = async (req, res) => {
  // If not logged in, redirect to register
  if (!req.session || !req.session.userId) {
    return res.redirect('/auth/register');
  }

  // Get scheduler status from app locals
  const scheduler = req.app.locals.scheduler;
  const schedulerStatus = scheduler ? scheduler.getStatus() : null;

  // Get top hiring companies
  const Job = require('../models/Job');
  let topCompanies = [];
  try {
    topCompanies = await Job.getTopHiringCompanies(10);
  } catch (error) {
    console.error('Error fetching top companies:', error.message);
  }

  const recommendationContext = await recommendationController.getRecommendationBlocks(req).catch(() => ({
    latestResume: null,
    recommendations: [],
    rolePredictions: [],
    usageMap: {},
    appliedCount: 0,
    jobsCount: 0
  }));

  res.render('dashboard', {
    title: 'Dashboard',
    activePage: 'dashboard',
    stats: [
      { label: 'Total Jobs', value: '128', trend: '+12 this week' },
      { label: 'Applied Jobs', value: '42', trend: '8 pending review' },
      { label: 'Pending', value: '19', trend: 'Needs attention' },
      { label: 'Interviews', value: '7', trend: '3 scheduled today' }
    ],
    schedulerStatus,
    topCompanies,
    recommendedJobs: recommendationContext.recommendations.slice(0, 4),
    recommendedRoles: recommendationContext.rolePredictions,
    recommendationMessage: recommendationContext.latestResume ? '' : 'Upload your resume to unlock AI recommendations.',
    usageMap: recommendationContext.usageMap
  });
};
