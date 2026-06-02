const atsAnalyzer = require('./atsAnalyzer');
const Application = require('../models/Application');
const Job = require('../models/Job');
const Resume = require('../models/Resume');

class ApplicationInsightsEngine {
  async generateInsights() {
    const applications = await Application.getApplications();
    const jobs = await Job.getAllJobs().catch(() => []);
    const resume = await Resume.getLatest().catch(() => null);
    const jobMap = new Map(jobs.map(j => [j.id, j]));

    const insights = [];

    // Insight 1: ATS Score correlation with interviews
    const highAtsApps = applications.filter(app => {
      const job = jobMap.get(Number(app.job_id));
      if (!job || !resume) return false;
      const analysis = atsAnalyzer.scoreATS(resume, job);
      return analysis.atsScore >= 75;
    });
    if (highAtsApps.length > 0) {
      const interviewRate = highAtsApps.filter(a => ['Interview', 'Offer'].includes(a.status)).length;
      const rate = Math.round((interviewRate / highAtsApps.length) * 100);
      if (rate > 30) {
        insights.push({
          type: 'positive',
          icon: '📈',
          title: 'Strong ATS Performance',
          message: `Applications with ATS score ≥75 have ${rate}% interview conversion rate`
        });
      }
    }

    // Insight 2: Source effectiveness
    const sourceMap = {};
    applications.forEach(app => {
      const job = jobMap.get(Number(app.job_id));
      const source = job?.source || 'Direct';
      if (!sourceMap[source]) sourceMap[source] = { total: 0, success: 0 };
      sourceMap[source].total++;
      if (['Interview', 'Offer', 'Accepted'].includes(app.status)) {
        sourceMap[source].success++;
      }
    });

    const bestSource = Object.entries(sourceMap).sort((a, b) => 
      (b[1].success / b[1].total) - (a[1].success / a[1].total)
    )[0];

    if (bestSource) {
      const rate = Math.round((bestSource[1].success / bestSource[1].total) * 100);
      if (rate > 25) {
        insights.push({
          type: 'positive',
          icon: '🎯',
          title: 'Top Performing Source',
          message: `${bestSource[0]} jobs have ${rate}% success rate`
        });
      }
    }

    // Insight 3: Follow-up recommendation
    const followUpNeeded = applications.filter(app => {
      if (!['Applied', 'Interview'].includes(app.status)) return false;
      const daysSince = Math.floor((Date.now() - new Date(app.date_applied)) / (1000 * 60 * 60 * 24));
      return daysSince >= 7;
    }).length;

    if (followUpNeeded > 0) {
      insights.push({
        type: 'warning',
        icon: '⏰',
        title: 'Follow-ups Needed',
        message: `${followUpNeeded} application${followUpNeeded > 1 ? 's' : ''} pending response for 7+ days`
      });
    }

    // Insight 4: Recent success
    const recentApps = applications.slice(0, 10);
    const recentSuccess = recentApps.filter(a => ['Offer', 'Accepted'].includes(a.status)).length;
    if (recentSuccess > 0) {
      insights.push({
        type: 'positive',
        icon: '🎉',
        title: 'Recent Success',
        message: `${recentSuccess} offer${recentSuccess > 1 ? 's' : ''} in your last 10 applications`
      });
    }

    // Insight 5: Pending applications trend
    const pendingApps = applications.filter(a => ['Applied', 'Interview'].includes(a.status)).length;
    if (pendingApps > applications.length * 0.5) {
      insights.push({
        type: 'info',
        icon: '📋',
        title: 'Active Pipeline',
        message: `${pendingApps} applications are awaiting response`
      });
    }

    return insights;
  }

  async predictInterviewProbability(jobId) {
    const applications = await Application.getApplications();
    const jobs = await Job.getAllJobs().catch(() => []);
    const resume = await Resume.getLatest().catch(() => null);
    const jobMap = new Map(jobs.map(j => [j.id, j]));

    const job = jobMap.get(Number(jobId));
    if (!job || !resume) return 50;

    let score = 50;

    // ATS score factor (35%)
    const analysis = atsAnalyzer.scoreATS(resume, job);
    score += (analysis.atsScore * 0.35) / 100;

    // Skill overlap factor (30%)
    const skillOverlap = analysis.matchedSkills.length / Math.max(1, analysis.requiredSkills.length);
    score += skillOverlap * 30;

    // Application history factor (20%)
    const successRate = this.getHistoricalSuccessRate(applications);
    score += (successRate * 20) / 100;

    // Job relevance factor (15%)
    const jobRelevance = this.getJobRelevanceScore(job, resume);
    score += jobRelevance * 15;

    return Math.min(100, Math.max(0, Math.round(score)));
  }

  getHistoricalSuccessRate(applications) {
    if (applications.length === 0) return 50;
    const successful = applications.filter(a => ['Interview', 'Offer', 'Accepted'].includes(a.status)).length;
    return (successful / applications.length) * 100;
  }

  getJobRelevanceScore(job, resume) {
    if (!job || !resume) return 0.5;
    const jobTitle = (job.title || '').toLowerCase();
    const resumeTitle = (resume.title || '').toLowerCase();
    
    // Simple relevance check
    if (jobTitle.includes('senior') && resumeTitle.includes('junior')) return 0.3;
    if (jobTitle === resumeTitle) return 1.0;
    if (jobTitle.includes(resumeTitle.split(' ')[0])) return 0.7;
    return 0.5;
  }
}

module.exports = new ApplicationInsightsEngine();
