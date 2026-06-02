const Reminder = require('../models/Reminder');
const NotificationService = require('./notificationService');
const pool = require('../config/database');
const nodemailer = require('nodemailer');

async function createTransporter() {
  const host = process.env.SMTP_HOST;
  if (!host) return null;
  const port = process.env.SMTP_PORT || 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  return nodemailer.createTransport({ host, port, auth: user && pass ? { user, pass } : undefined, secure: port == 465 });
}

async function deliverDueReminders() {
  const due = await Reminder.listDue(100);
  if (!due || due.length === 0) return 0;
  const transporter = await createTransporter();
  for (const rem of due) {
    try {
      // Create an in-app notification
      await NotificationService.createNotification({
        user_id: rem.user_id || 1,
        type: 'reminder',
        notification_type: 'reminder',
        title: rem.title || 'Reminder',
        message: rem.message || '',
        priority: 'high',
        related_job_id: rem.application_id,
        target_url: '/applications'
      }).catch(() => null);

      // If we have an email transporter and user email exists, attempt to send mail
      if (transporter) {
        // Try to fetch user email from users table
        const conn = await pool.getConnection();
        try {
          const [rows] = await conn.query('SELECT email FROM users WHERE id = ? LIMIT 1', [rem.user_id || 1]);
          const email = rows && rows[0] && rows[0].email;
          if (email) {
            const mailOptions = {
              from: process.env.DEFAULT_FROM || `no-reply@${process.env.SMTP_HOST || 'localhost'}`,
              to: email,
              subject: rem.title || 'Reminder',
              text: rem.message || 'You have a reminder.'
            };
            await transporter.sendMail(mailOptions).catch(() => null);
          }
        } finally {
          conn.release();
        }
      }

      await Reminder.markDelivered(rem.id);
    } catch (e) {
      // log and continue
      console.error('[ReminderDelivery] Error delivering reminder', e.message || e);
    }
  }
  return due.length;
}

async function deliverUpcomingReminders(windowMinutes = 60) {
  const connection = await pool.getConnection();
  try {
    const [rows] = await connection.query(
      `SELECT id, application_id, user_id, title, message, remind_at
       FROM reminders
       WHERE delivered = 0
         AND remind_at > NOW()
         AND remind_at <= DATE_ADD(NOW(), INTERVAL ? MINUTE)
       ORDER BY remind_at ASC
       LIMIT 100`,
      [Number(windowMinutes)]
    );

    if (!rows || rows.length === 0) return 0;

    for (const rem of rows) {
      const minutesLeft = Math.max(1, Math.round((new Date(rem.remind_at) - new Date()) / 60000));
      await NotificationService.createUniqueNotification({
        user_id: rem.user_id || 1,
        type: 'reminder_upcoming',
        notification_type: 'reminder_upcoming',
        title: rem.title || 'Reminder coming up',
        message: rem.message || `Reminder is due in ${minutesLeft} minutes.`,
        priority: minutesLeft <= 15 ? 'high' : 'medium',
        related_job_id: rem.application_id,
        target_url: '/applications'
      }, 30).catch(() => null);
    }

    return rows.length;
  } finally {
    connection.release();
  }
}

module.exports = { deliverDueReminders, deliverUpcomingReminders };
