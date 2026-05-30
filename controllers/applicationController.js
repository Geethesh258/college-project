const Application = require('../models/Application');
const Job = require('../models/Job');
const RecommendationEvent = require('../models/RecommendationEvent');
const SavedJob = require('../models/SavedJob');
const ApplicationNote = require('../models/ApplicationNote');
const Reminder = require('../models/Reminder');
const RecentlyViewed = require('../models/RecentlyViewed');
const atsAnalyzer = require('../services/atsAnalyzer');
const pool = require('../config/database');

exports.addApplication = async (req, res, next) => {
  try {
    const jobId = req.body.job_id !== undefined && req.body.job_id !== '' ? Number(req.body.job_id) : null;
    const companyFromBody = (req.body.company || '').trim();
    const roleFromBody = (req.body.role || '').trim();
    const status = (req.body.status || 'Applied').trim();
    const returnTo = String(req.body.return_to || '').trim() || '/jobs';

    const job = jobId ? await Job.getById(jobId).catch(() => null) : null;

    // Allow company/role to be filled from job record when body fields are empty
    const company = companyFromBody || (job && job.company) || '';
    const role = roleFromBody || (job && job.title) || '';

    if (!company || !role) {
      return res.redirect(`${returnTo}?appError=Unable to add application. Missing job details.`);
    }

    const userId = (req.user && req.user.id) || null;
    const existingApplication = await Application.findByJobId(jobId);

    // Only block if the existing application belongs to the same user
    if (existingApplication && existingApplication.user_id && userId && Number(existingApplication.user_id) === Number(userId)) {
      return res.redirect('/jobs?appError=Application already exists for this job.');
    }

    const latestResume = await require('../models/Resume').getLatest().catch(() => null);
    const atsAnalysis = job && latestResume ? atsAnalyzer.scoreATS(latestResume, job) : null;

    await Application.addApplication({
      job_id: jobId,
      company: company || (job && job.company) || '',
      role: role || (job && job.title) || '',
      date_applied: new Date().toISOString().slice(0, 10),
      status,
      ats_score: atsAnalysis ? atsAnalysis.atsScore : null,
      company_logo: job && job.company_logo ? job.company_logo : null,
      salary: job && job.salary ? job.salary : null,
      recruiter_info: job && job.source ? { source: job.source } : null,
      user_id: userId
    });

    const eventName = status.toLowerCase() === 'saved' ? 'application_saved' : 'application_applied';
    await RecommendationEvent.logEvent(eventName, jobId, { company, role }).catch(() => {});

    const successMessage = status.toLowerCase() === 'saved' ? 'Job saved to applications successfully.' : 'Application added successfully.';
    return res.redirect(`${returnTo}?appSuccess=${encodeURIComponent(successMessage)}`);
  } catch (error) {
    return next(error);
  }
};

exports.getApplications = async (req, res, next) => {
  try {
    const statusFilter = req.query.status ? String(req.query.status).trim() : '';
    const userId = (req.user && req.user.id) || (req.query.user_id ? Number(req.query.user_id) : undefined);
    const applications = await Application.getApplications({ status: statusFilter || undefined, user_id: userId });

    // Helper to check follow-up
    function checkFollowUp(application) {
      const result = {
        follow_up_needed: false,
        days_since_applied: null
      };

      if (!application || !application.date_applied) return result;

      const appliedDate = new Date(application.date_applied);
      const now = new Date();
      const msPerDay = 24 * 60 * 60 * 1000;
      const diff = Math.floor((now - appliedDate) / msPerDay);
      result.days_since_applied = diff;

      if (diff >= 7 && String(application.status).toLowerCase() === 'applied') {
        result.follow_up_needed = true;
      }

      return result;
    }

    // Enrich applications with follow-up metadata
    const enriched = applications.map(app => {
      const follow = checkFollowUp(app);
      return {
        ...app,
        follow_up_needed: follow.follow_up_needed,
        days_since_applied: follow.days_since_applied
      };
    });

    return res.render('applications', {
      title: 'Applications',
      activePage: 'applications',
      applications: enriched,
      currentFilter: statusFilter || '',
      successMessage: req.query.success || '',
      errorMessage: req.query.error || ''
    });
  } catch (error) {
    return next(error);
  }
};

exports.updateStatus = async (req, res, next) => {
  try {
    const id = Number(req.body.id);
    const status = (req.body.status || '').trim();
    const validStatuses = [
      'Saved','Applied','Under Review','Shortlisted','Interview Scheduled','Interview Completed','Offer Received','Accepted','Rejected','Withdrawn'
    ];

    if (!id || !validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid application status update request.' });
    }

    const affectedRows = await Application.updateStatus(id, status);

    if (!affectedRows) {
      return res.status(404).json({ error: 'Application not found.' });
    }

    return res.json({ success: true, message: 'Application status updated.' });
  } catch (error) {
    return next(error);
  }
};

exports.addNote = async (req, res, next) => {
  try {
    const applicationId = Number(req.body.application_id);
    const note = String(req.body.note || '').trim();
    const userId = (req.user && req.user.id) || null;

    if (!applicationId || !note) return res.status(400).json({ error: 'Missing application or note.' });

    const noteId = await ApplicationNote.add(applicationId, userId, note, req.body.type || 'note');
    return res.json({ success: true, id: noteId });
  } catch (err) {
    return next(err);
  }
};

exports.addReminder = async (req, res, next) => {
  try {
    const userId = (req.user && req.user.id) || (req.body.user_id ? Number(req.body.user_id) : null);
    const applicationId = req.body.application_id ? Number(req.body.application_id) : null;
    const remindAt = req.body.remind_at;
    const title = req.body.title || 'Reminder';
    const message = req.body.message || '';

    if (!userId || !remindAt) return res.status(400).json({ error: 'Missing user or remind time.' });

    const reminderId = await Reminder.add({ application_id: applicationId, user_id: userId, title, message, remind_at: remindAt });
    return res.json({ success: true, id: reminderId });
  } catch (err) {
    return next(err);
  }
};

exports.saveJob = async (req, res, next) => {
  try {
    const userId = (req.user && req.user.id) || (req.body.user_id ? Number(req.body.user_id) : null);
    const jobId = Number(req.body.job_id);
    if (!userId || !jobId) return res.status(400).json({ error: 'Missing user or job id.' });

    await SavedJob.save(userId, jobId);
    return res.json({ success: true });
  } catch (err) {
    return next(err);
  }
};

exports.unsaveJob = async (req, res, next) => {
  try {
    const userId = (req.user && req.user.id) || (req.body.user_id ? Number(req.body.user_id) : null);
    const jobId = Number(req.body.job_id);
    if (!userId || !jobId) return res.status(400).json({ error: 'Missing user or job id.' });

    await SavedJob.unsave(userId, jobId);
    return res.json({ success: true });
  } catch (err) {
    return next(err);
  }
};

exports.getSavedJobs = async (req, res, next) => {
  try {
    const userId = (req.user && req.user.id) || (req.query.user_id ? Number(req.query.user_id) : null);
    if (!userId) return res.status(400).json({ error: 'Missing user id.' });

    const list = await SavedJob.listForUser(userId);
    // If HTML requested, render page
    if (req.headers.accept && req.headers.accept.indexOf('text/html') !== -1) {
      return res.render('saved_jobs', { title: 'Saved Jobs', activePage: 'saved', saved: list });
    }

    return res.json({ success: true, saved: list });
  } catch (err) {
    return next(err);
  }
};

exports.getSavedJobsPage = async (req, res, next) => {
  try {
    const userId = (req.user && req.user.id) || (req.query.user_id ? Number(req.query.user_id) : null);
    if (!userId) return res.redirect('/jobs');
    const list = await SavedJob.listForUser(userId);
    return res.render('saved_jobs', { title: 'Saved Jobs', activePage: 'saved', saved: list });
  } catch (err) { return next(err); }
};

exports.getApplicationDetails = async (req, res, next) => {
  try {
    const id = Number(req.params.id || req.query.id);
    if (!id) return res.status(400).json({ error: 'Missing application id' });

    const app = await Application.findById(id);
    if (!app) return res.status(404).json({ error: 'Application not found' });

    const notes = await ApplicationNote.list(id);
    const reminders = await pool.query('SELECT id, title, message, remind_at, delivered FROM reminders WHERE application_id = ? ORDER BY remind_at ASC', [id]).then(r => r[0]);

    return res.json({ success: true, application: app, notes, reminders });
  } catch (err) {
    return next(err);
  }
};

exports.addRecentlyViewed = async (req, res, next) => {
  try {
    const userId = (req.user && req.user.id) || (req.body.user_id ? Number(req.body.user_id) : null);
    const jobId = Number(req.body.job_id);
    if (!userId || !jobId) return res.status(400).json({ error: 'Missing user or job id' });
    await RecentlyViewed.add(userId, jobId);
    return res.json({ success: true });
  } catch (err) {
    return next(err);
  }
};

exports.getRecentlyViewed = async (req, res, next) => {
  try {
    const userId = (req.user && req.user.id) || (req.query.user_id ? Number(req.query.user_id) : null);
    if (!userId) return res.status(400).json({ error: 'Missing user id' });
    const list = await RecentlyViewed.listForUser(userId, 10);
    return res.json({ success: true, recently_viewed: list });
  } catch (err) {
    return next(err);
  }
};

exports.getAnalytics = async (req, res, next) => {
  try {
    const userId = (req.user && req.user.id) || (req.query.user_id ? Number(req.query.user_id) : null);
    const where = userId ? 'WHERE user_id = ' + userId : '';

    // Applications per week (last 8 weeks)
    const appsPerWeek = await pool.query(
      `SELECT YEARWEEK(date_applied, 1) as yw, COUNT(*) as count
       FROM applications ${where}
       GROUP BY yw ORDER BY yw DESC LIMIT 8`
    ).then(r => r[0]);

    // Conversion rates
    const totals = await pool.query(`SELECT
      SUM(status IN ('Applied','Saved')) as total_applied,
      SUM(status IN ('Interview Completed','Interview Scheduled','Shortlisted','Offer Received','Accepted')) as total_interview_stage,
      SUM(status = 'Rejected') as total_rejected,
      SUM(status = 'Accepted') as total_accepted,
      AVG(ats_score) as avg_ats
      FROM applications ${where}`).then(r => r[0][0]);

    // Top companies
    const topCompanies = await pool.query(`SELECT company, COUNT(*) as count FROM applications ${where} GROUP BY company ORDER BY count DESC LIMIT 5`).then(r => r[0]);

    // If HTML requested, render analytics page
    if (req.headers.accept && req.headers.accept.indexOf('text/html') !== -1) {
      // Build chart-friendly arrays
      const apps = (appsPerWeek || []).map(row => ({ week: String(row.yw), count: row.count })).reverse();

      const stats = {
        total: Number(totals.total_applied || 0) + Number(totals.total_interview_stage || 0) + Number(totals.total_rejected || 0) + Number(totals.total_accepted || 0),
        interview: Number(totals.total_interview_stage || 0),
        offer: Number(totals.total_accepted || 0),
        rejected: Number(totals.total_rejected || 0),
        pending: Number(totals.total_applied || 0),
        accepted: Number(totals.total_accepted || 0)
      };

      // status distribution
      const statusRows = await pool.query(`SELECT status, COUNT(*) as cnt FROM applications ${where} GROUP BY status`).then(r => r[0]);
      const statusDistribution = (statusRows || []).map(s => ({ label: s.status, value: s.cnt, color: '#'+Math.floor(Math.random()*16777215).toString(16) }));

      // source effectiveness (group by source)
      const sourceRows = await pool.query(`SELECT source, COUNT(*) as total, SUM(status IN ('Interview Completed','Interview Scheduled','Shortlisted','Offer Received','Accepted')) as interviews FROM applications ${where} JOIN jobs ON jobs.id = applications.job_id GROUP BY source ORDER BY total DESC LIMIT 6`).then(r => r[0]).catch(()=>[]);
      const sourceEffectiveness = (sourceRows || []).map(s => ({ source: s.source || 'unknown', total: s.total, interviewRate: s.total ? Math.round((s.interviews / s.total) * 100) : 0 }));

      // follow ups
      const followUpApps = await Application.getApplications().then(list => list.filter(a => {
        if (!a.date_applied) return false;
        const diff = Math.floor((Date.now() - new Date(a.date_applied)) / (1000*60*60*24));
        return diff >= 7 && String(a.status).toLowerCase() === 'applied';
      }));

      const followUpCount = followUpApps.length;

      return res.render('application-analytics', {
        title: 'Application Analytics',
        activePage: 'analytics',
        stats,
        appsPerWeek: JSON.stringify(apps),
        statusDistribution: JSON.stringify(statusDistribution),
        sourceEffectiveness: JSON.stringify(sourceEffectiveness),
        insights: [],
        followUpCount,
        followUpApps,
        timeline: followUpApps
      });
    }

    return res.json({
      success: true,
      appsPerWeek,
      totals,
      topCompanies
    });
  } catch (err) {
    return next(err);
  }
};

// POST /applications/track-apply
// Adds an application record (status=Applied) and redirects the user to the external apply URL
exports.trackAndApply = async (req, res, next) => {
  try {
    const jobId = req.body.job_id ? Number(req.body.job_id) : null;
    const applyUrl = String(req.body.apply_url || req.body.applyUrl || '').trim();
    const returnTo = String(req.body.return_to || '/jobs').trim();

    const job = jobId ? await Job.getById(jobId).catch(() => null) : null;
    const company = (req.body.company || '') || (job && job.company) || '';
    const role = (req.body.role || '') || (job && job.title) || '';

    // Create application record but do not block redirect
    try {
      await Application.addApplication({
        job_id: jobId,
        company: company,
        role: role,
        date_applied: new Date().toISOString().slice(0,10),
        status: 'Applied',
        company_logo: job && job.company_logo ? job.company_logo : null,
        salary: job && job.salary ? job.salary : null,
        recruiter_info: job && job.source ? { source: job.source } : null,
        user_id: (req.user && req.user.id) || null
      });
    } catch (e) {
      console.error('[Application] trackAndApply: failed to record application', e && e.message);
    }

    if (applyUrl) {
      return res.redirect(applyUrl);
    }

    return res.redirect(returnTo);
  } catch (err) {
    return next(err);
  }
};