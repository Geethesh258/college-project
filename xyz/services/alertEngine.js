const notificationService = require('./notificationService');
const Resume = require('../models/Resume');
const Job = require('../models/Job');
const Application = require('../models/Application');
const atsAnalyzer = require('./atsAnalyzer');

class AlertEngine {
  getResumeSkills(resume = {}) {
    if (!resume) return [];
    if (resume.skill_breakdown && Array.isArray(resume.skill_breakdown.all)) return resume.skill_breakdown.all;
    if (Array.isArray(resume.skills)) return resume.skills;
    return String(resume.skills || '')
      .split(/[;,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  getJobMeta(job = {}) {
    const jobTitle = job.title || job.role || 'Unknown Job';
    const companyName = job.company || 'Unknown Company';
    const jobId = job.id || null;
    return { jobTitle, companyName, jobId };
  }

  async createAlert(payload, dedupeMinutes = 240) {
    console.log('[AlertEngine] generated notification:', payload);
    return notificationService.createUniqueNotification(payload, dedupeMinutes).catch(() => null);
  }

  // Scan jobs and create alerts for matches
  async scanForJobAlerts() {
    const resume = await Resume.getLatest().catch(() => null);
    if (!resume) return;
    const jobs = await Job.getAllJobs().catch(() => []);
    const topSkills = this.getTrendingSkills(jobs);

    for (const job of jobs) {
      try {
        const { jobTitle, companyName, jobId } = this.getJobMeta(job);
        const ats = atsAnalyzer.scoreATS(resume, job).atsScore || 0;
        const skillOverlap = this.computeSkillOverlap(resume, job);
        const matchesRole = resume.predicted_roles && resume.predicted_roles.includes(jobTitle);
        const isRemote = String(job.location || '').toLowerCase().includes('remote');

        if (isRemote) {
          await this.createAlert({
            type: 'recommendation_alert',
            notification_type: 'remote_match',
            title: 'Remote Opportunity Found',
            message: `New remote role available: ${jobTitle} at ${companyName}.`,
            priority: 'medium',
            related_job_id: jobId,
            job_id: jobId,
            job_title: jobTitle,
            company_name: companyName,
            ats_score: ats,
            target_url: jobId ? `/jobs/${jobId}` : '/jobs'
          }, 180);
        }

        // Trigger new job alert when skill overlap significant or role matches
        if (skillOverlap >= 40 || matchesRole) {
          const payload = {
            type: 'job_alert',
            notification_type: 'job_alert',
            title: `New ${jobTitle} role matches your resume`,
            message: `New SQL-heavy ${jobTitle} role matches your resume at ${companyName}.`,
            priority: skillOverlap >= 70 ? 'high' : (skillOverlap >= 50 ? 'medium' : 'informational'),
            related_job_id: jobId,
            job_id: jobId,
            job_title: jobTitle,
            company_name: companyName,
            ats_score: ats,
            target_url: jobId ? `/jobs/${jobId}` : '/jobs'
          };
          console.log('[AlertEngine] job metadata:', { jobId, jobTitle, companyName, skillOverlap, ats });
          await this.createAlert(payload, 180);
        }

        // ATS-based alert
        if (ats >= 75) {
          const payload = {
            type: 'ats_alert',
            notification_type: 'ats_alert',
            title: `ATS match ${ats}% for ${jobTitle} at ${companyName}`,
            message: `ATS match ${ats}% for ${jobTitle} at ${companyName}`,
            priority: ats >= 85 ? 'high' : 'medium',
            related_job_id: jobId,
            job_id: jobId,
            job_title: jobTitle,
            company_name: companyName,
            ats_score: ats,
            target_url: jobId ? `/jobs/${jobId}/resume-analysis` : '/jobs'
          };
          console.log('[AlertEngine] job metadata:', { jobId, jobTitle, companyName, ats });
          await this.createAlert(payload, 240);
        }

        if (ats < 60 && skillOverlap < 40) {
          await this.createAlert({
            type: 'recommendation_alert',
            notification_type: 'skill_gap',
            title: 'Resume Improvement Opportunity',
            message: `Improve your resume for ${jobTitle} at ${companyName} to boost ATS performance.`,
            priority: 'medium',
            related_job_id: jobId,
            job_id: jobId,
            job_title: jobTitle,
            company_name: companyName,
            ats_score: ats,
            target_url: jobId ? `/jobs/${jobId}/resume-analysis` : '/resume'
          }, 720);
        }
      } catch (e) {
        // continue
      }
    }

    if (topSkills.length > 0) {
      await this.createAlert({
        type: 'recommendation_alert',
        notification_type: 'trending_skills',
        title: 'Trending Skills Update',
        message: `Trending skills right now: ${topSkills.slice(0, 3).join(', ')}.`,
        priority: 'informational',
        related_job_id: null,
        job_id: null,
        job_title: 'Market Trends',
        company_name: 'Job Market',
        ats_score: null,
        target_url: '/jobs'
      }, 1440);
    }
  }

  computeSkillOverlap(resume, job) {
    try {
      const resumeSkills = this.getResumeSkills(resume).map((s) => String(s).toLowerCase());
      const jobSkills = (job.skills || '').toString().toLowerCase().split(/[,;\n]/).map(s => s.trim()).filter(Boolean);
      if (!resumeSkills.length || !jobSkills.length) return 0;
      const inter = resumeSkills.filter(s => jobSkills.includes(s));
      return Math.round((inter.length / jobSkills.length) * 100);
    } catch (e) { return 0; }
  }

  getTrendingSkills(jobs = []) {
    const counts = {};
    jobs.forEach((job) => {
      String(job.skills || '')
        .split(/[;,\n]/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
        .forEach((skill) => {
          counts[skill] = (counts[skill] || 0) + 1;
        });
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([skill]) => skill);
  }

  // Follow-up reminders based on applications
  async scanFollowUps() {
    const apps = await Application.getApplications();
    const now = Date.now();
    for (const app of apps) {
      if (!['Applied','Interview'].includes(app.status)) continue;
      const days = Math.floor((now - new Date(app.date_applied)) / (1000*60*60*24));
      if ([5,7,14].includes(days)) {
        const payload = {
          type: 'reminder_alert',
          notification_type: 'follow_up',
          title: `Follow-up recommended for ${app.company || 'Unknown Company'} application`,
          message: `Follow-up recommended for ${app.company || 'Unknown Company'} application (${app.role || 'Unknown Job'}).`,
          priority: days >= 14 ? 'high' : 'medium',
          related_job_id: app.job_id || null,
          job_id: app.job_id || null,
          job_title: app.role || 'Unknown Job',
          company_name: app.company || 'Unknown Company',
          ats_score: null,
          target_url: '/applications'
        };
        await this.createAlert(payload, 240);

        await this.createAlert({
          type: 'recommendation_alert',
          notification_type: 'interview_prep',
          title: 'Interview Prep Available',
          message: `Prepare for ${app.role || 'your target role'} before following up with ${app.company || 'the employer'}.`,
          priority: 'medium',
          related_job_id: app.job_id || null,
          job_id: app.job_id || null,
          job_title: app.role || 'Unknown Job',
          company_name: app.company || 'Unknown Company',
          ats_score: null,
          target_url: app.job_id ? `/jobs/${app.job_id}/interview-prep` : '/applications'
        }, 240);
      }
    }
  }

  // Interview reminders: create reminders for upcoming interviews
  async scanInterviewReminders() {
    const apps = await Application.getApplications();
    const now = Date.now();
    for (const app of apps) {
      if (!app.interview_date) continue;
      const interviewTs = new Date(app.interview_date).getTime();
      const diff = interviewTs - now;
      // 24 hours and 1 hour
      if (diff > 0 && Math.abs(diff - 24*60*60*1000) < 60*1000) {
        const payload = {
          type: 'reminder_alert',
          notification_type: 'interview_reminder',
          title: `Interview in ~24 hours: ${app.role || 'Unknown Job'}`,
          message: `Interview reminder for ${app.role || 'Unknown Job'} at ${app.company || 'Unknown Company'}.`,
          priority: 'high',
          related_job_id: app.job_id || null,
          job_id: app.job_id || null,
          job_title: app.role || 'Unknown Job',
          company_name: app.company || 'Unknown Company',
          ats_score: null,
          target_url: app.job_id ? `/jobs/${app.job_id}/interview-prep` : '/applications'
        };
        await this.createAlert(payload, 120);
      }
      if (diff > 0 && Math.abs(diff - 60*60*1000) < 60*1000) {
        const payload = {
          type: 'reminder_alert',
          notification_type: 'interview_reminder',
          title: `Interview in ~1 hour: ${app.role || 'Unknown Job'}`,
          message: `Interview reminder for ${app.role || 'Unknown Job'} at ${app.company || 'Unknown Company'}.`,
          priority: 'high',
          related_job_id: app.job_id || null,
          job_id: app.job_id || null,
          job_title: app.role || 'Unknown Job',
          company_name: app.company || 'Unknown Company',
          ats_score: null,
          target_url: app.job_id ? `/jobs/${app.job_id}/interview-prep` : '/applications'
        };
        await this.createAlert(payload, 120);
      }
    }
  }

  // Scan reminders table and deliver notifications for due reminders
  async scanDueReminders() {
    const pool = require('../config/database');
    const notificationService = require('./notificationService');
    try {
      const [rows] = await pool.query('SELECT id, application_id, user_id, title, message, remind_at FROM reminders WHERE delivered = 0 AND remind_at <= NOW()');
      for (const r of rows) {
        try {
          const payload = {
            type: 'reminder',
            notification_type: 'reminder',
            title: r.title || 'Reminder',
            message: r.message || '',
            priority: 'high',
            related_job_id: r.application_id,
            job_id: r.application_id,
            job_title: null,
            company_name: null,
            ats_score: null,
            target_url: r.application_id ? `/applications/details/${r.application_id}` : '/applications',
            user_id: r.user_id || 1
          };
          await notificationService.createNotification(payload).catch(() => null);
          await pool.query('UPDATE reminders SET delivered = 1 WHERE id = ?', [r.id]);
        } catch (e) {
          // continue
        }
      }
    } catch (e) {
      // ignore
    }
  }
}

module.exports = new AlertEngine();
