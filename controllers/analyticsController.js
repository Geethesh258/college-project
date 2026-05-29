const analyticsService = require('../services/analyticsService');
const applicationInsightsEngine = require('../services/applicationInsightsEngine');
const Application = require('../models/Application');

exports.getAnalyticsDashboard = async (req, res, next) => {
  try {
    const stats = await analyticsService.getApplicationStats();
    const successRate = await analyticsService.getSuccessRate();
    const interviewConversionRate = await analyticsService.getInterviewConversionRate();
    const appsPerWeek = await analyticsService.getApplicationsPerWeek();
    const sourceEffectiveness = await analyticsService.getSourceEffectiveness();
    const followUpNeeded = await analyticsService.getApplicationsWithFollowUpNeeded();
    const timeline = await analyticsService.getTimelineData(50);
    const insights = await applicationInsightsEngine.generateInsights();
    const statusDistribution = await analyticsService.getStatusDistribution();

    res.render('application-analytics', {
      title: 'Application Analytics',
      activePage: 'analytics',
      stats: {
        total: stats.total || 0,
        interview: stats.interview || 0,
        rejected: stats.rejected || 0,
        offer: stats.offer || 0,
        accepted: stats.accepted || 0,
        pending: stats.pending || 0
      },
      successRate,
      interviewConversionRate,
      appsPerWeek: JSON.stringify(appsPerWeek),
      sourceEffectiveness: JSON.stringify(sourceEffectiveness),
      statusDistribution: JSON.stringify(statusDistribution),
      followUpCount: followUpNeeded.length,
      followUpApps: followUpNeeded,
      timeline,
      insights,
      message: ''
    });
  } catch (error) {
    console.error('[Analytics Controller] Error:', error.message);
    res.render('application-analytics', {
      title: 'Application Analytics',
      activePage: 'analytics',
      stats: { total: 0, interview: 0, rejected: 0, offer: 0, accepted: 0, pending: 0 },
      successRate: 0,
      interviewConversionRate: 0,
      appsPerWeek: '[]',
      sourceEffectiveness: '[]',
      statusDistribution: '[]',
      followUpCount: 0,
      followUpApps: [],
      timeline: [],
      insights: [],
      message: 'Error loading analytics'
    });
  }
};

exports.updateApplicationStatus = async (req, res, next) => {
  try {
    const { id, status } = req.body;
    const validStatuses = ['Applied', 'Interview', 'Rejected', 'Offer', 'Accepted'];

    if (!id || !validStatuses.includes(status)) {
      return res.json({ success: false, message: 'Invalid status' });
    }

    await Application.updateStatus(id, status);
    res.json({ success: true, message: 'Status updated successfully' });
  } catch (error) {
    console.error('[Analytics Controller] Status update error:', error.message);
    res.json({ success: false, message: error.message });
  }
};
