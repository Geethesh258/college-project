const Notification = require('../models/Notification');

class NotificationService {
  async createNotification(payload) {
    return Notification.create(payload);
  }

  async createUniqueNotification(payload, minutes = 120) {
    const exists = await Notification.existsRecent({
      user_id: payload.user_id || 1,
      notification_type: payload.notification_type || payload.type,
      job_id: payload.job_id || payload.related_job_id || null,
      title: payload.title || '',
      minutes
    });
    if (exists) return null;
    return Notification.create(payload);
  }

  async listNotifications(user_id = 1, limit = 50) {
    return Notification.list(user_id, limit);
  }

  async markRead(id) {
    return Notification.markRead(id);
  }

  async markAllRead(user_id = 1) {
    return Notification.markAllRead(user_id);
  }

  async archive(id) {
    return Notification.archive(id);
  }

  async dismiss(id) {
    return Notification.dismiss(id);
  }

  async getUnreadCount(user_id = 1) {
    return Notification.unreadCount(user_id);
  }
}

module.exports = new NotificationService();
