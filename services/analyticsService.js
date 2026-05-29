const Application = require('../models/Application');
const Job = require('../models/Job');
const Resume = require('../models/Resume');

class AnalyticsService {
  async getApplicationStats() {
    const applications = await Application.getApplications();
    
    const stats = {
      total: applications.length,
      applied: applications.filter(a => a.status === 'Applied').length,
      interview: applications.filter(a => a.status === 'Interview').length,
      rejected: applications.filter(a => a.status === 'Rejected').length,
      offer: applications.filter(a => a.status === 'Offer').length,
      accepted: applications.filter(a => a.status === 'Accepted').length,
      pending: applications.filter(a => ['Applied', 'Interview'].includes(a.status)).length
    };

    return stats;
  }

  async getApplicationsWithFollowUpNeeded() {
    const applications = await Application.getApplications();
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    return applications.filter(app => {
      if (!['Applied', 'Interview'].includes(app.status)) return false;
      const appliedDate = new Date(app.date_applied);
      return appliedDate <= sevenDaysAgo;
    });
  }

  async getApplicationsPerWeek() {
    const applications = await Application.getApplications();
    const weeks = {};

    applications.forEach(app => {
      const date = new Date(app.date_applied);
      const weekNum = this.getWeekNumber(date);
      const key = `Week ${weekNum}`;
      weeks[key] = (weeks[key] || 0) + 1;
    });

    return Object.entries(weeks).map(([week, count]) => ({ week, count })).slice(-8);
  }

  async getSourceEffectiveness() {
    const applications = await Application.getApplications();
    const jobs = await Job.getAllJobs();
    const jobMap = new Map(jobs.map(j => [j.id, j]));

    const sources = {};
    applications.forEach(app => {
      const job = jobMap.get(Number(app.job_id));
      const source = job?.source || 'Direct';
      if (!sources[source]) {
        sources[source] = { total: 0, interviews: 0, offers: 0 };
      }
      sources[source].total++;
      if (['Interview', 'Offer', 'Accepted'].includes(app.status)) {
        sources[source].interviews++;
      }
      if (['Offer', 'Accepted'].includes(app.status)) {
        sources[source].offers++;
      }
    });

    return Object.entries(sources).map(([source, data]) => ({
      source,
      total: data.total,
      interviewRate: Math.round((data.interviews / data.total) * 100),
      offerRate: Math.round((data.offers / data.total) * 100)
    }));
  }

  async getSuccessRate() {
    const stats = await this.getApplicationStats();
    const successfulApps = stats.offer + stats.accepted;
    if (stats.total === 0) return 0;
    return Math.round((successfulApps / stats.total) * 100);
  }

  async getInterviewConversionRate() {
    const stats = await this.getApplicationStats();
    if (stats.total === 0) return 0;
    const interviewApps = stats.interview + stats.offer + stats.accepted;
    return Math.round((interviewApps / stats.total) * 100);
  }

  getWeekNumber(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  }

  async getTimelineData(limit = 20) {
    const applications = await Application.getApplications();
    const jobs = await Job.getAllJobs().catch(() => []);
    const jobMap = new Map(jobs.map(j => [j.id, j]));

    return applications.slice(0, limit).map(app => ({
      id: app.id,
      role: app.role,
      company: app.company,
      appliedDate: new Date(app.date_applied).toLocaleDateString(),
      status: app.status,
      daysAgo: Math.floor((Date.now() - new Date(app.date_applied)) / (1000 * 60 * 60 * 24))
    }));
  }

  async getStatusDistribution() {
    const stats = await this.getApplicationStats();
    return [
      { label: 'Applied', value: stats.applied, color: '#3B82F6' },
      { label: 'Interview', value: stats.interview, color: '#8B5CF6' },
      { label: 'Offer', value: stats.offer, color: '#22C55E' },
      { label: 'Rejected', value: stats.rejected, color: '#EF4444' },
      { label: 'Accepted', value: stats.accepted, color: '#10B981' }
    ].filter(s => s.value > 0);
  }
}

module.exports = new AnalyticsService();
