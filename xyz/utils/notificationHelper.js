function normalizeType(value = '') {
  return String(value || '').toLowerCase().trim();
}

function getCategoryMeta(type = '') {
  const normalized = normalizeType(type);
  if (normalized.includes('ats')) return { icon: 'ATS', category: 'ATS Alert', badge: 'ATS BOOST', tone: 'blue' };
  if (normalized.includes('interview')) return { icon: 'INT', category: 'Interview Prep', badge: 'INTERVIEW READY', tone: 'green' };
  if (normalized.includes('remote')) return { icon: 'REM', category: 'Remote Match', badge: 'NEW MATCH', tone: 'blue' };
  if (normalized.includes('skill_gap') || normalized.includes('resume')) return { icon: 'SKL', category: 'Skill Gap', badge: 'ATS BOOST', tone: 'orange' };
  if (normalized.includes('follow') || normalized.includes('reminder')) return { icon: 'RMD', category: 'Application Reminder', badge: 'FOLLOW UP', tone: 'orange' };
  return { icon: 'JOB', category: 'Job Alert', badge: 'NEW MATCH', tone: 'blue' };
}

function clean(value = '', fallback = '') {
  const text = String(value || '').trim();
  if (!text || text.toLowerCase().includes('undefined')) return fallback;
  return text;
}

function buildNotificationPresentation(notification = {}) {
  const type = notification.notification_type || notification.type || 'job_alert';
  const meta = getCategoryMeta(type);
  const jobTitle = clean(notification.job_title, 'Unknown Job');
  const companyName = clean(notification.company_name, 'Unknown Company');
  const atsScore = Number.isFinite(Number(notification.ats_score)) ? Number(notification.ats_score) : null;

  let title = clean(notification.title, `${meta.category}`);
  let description = clean(notification.message, `Update for ${jobTitle} at ${companyName}.`);

  if (type === 'ats_alert' || normalizeType(type).includes('ats')) {
    title = `ATS Match • ${atsScore || 0}%`;
    description = `Strong ATS compatibility detected for ${jobTitle} at ${companyName}.`;
  } else if (normalizeType(type).includes('remote')) {
    title = 'Remote Opportunity';
    description = `New remote role available: ${jobTitle} at ${companyName}.`;
  } else if (normalizeType(type).includes('follow')) {
    title = 'Follow-up Suggested';
    description = `Follow-up recommended for ${companyName} application.`;
  } else if (normalizeType(type).includes('interview')) {
    title = 'Interview Reminder';
    description = `Interview prep is available for ${jobTitle} at ${companyName}.`;
  }

  const priority = String(notification.priority || 'informational').toLowerCase();
  const priorityLabel = priority === 'high' ? 'HIGH PRIORITY' : priority === 'medium' ? meta.badge : 'INFORMATIONAL';

  return {
    ...notification,
    notification_type: type,
    category: meta.category,
    icon: meta.icon,
    tone: meta.tone,
    priority: priority,
    priority_label: priorityLabel,
    action_badge: meta.badge,
    title,
    description,
    job_title: jobTitle,
    company_name: companyName,
    ats_score: atsScore,
    target_url: clean(notification.target_url, notification.job_id ? `/jobs/${notification.job_id}` : '/jobs')
  };
}

module.exports = {
  buildNotificationPresentation
};
