const NotificationService = require('../services/notificationService');
const { formatRelativeTime } = require('../utils/timeHelper');
const { buildNotificationPresentation } = require('../utils/notificationHelper');

function presentNotifications(list = []) {
  return list.map((notification) => {
    const presented = buildNotificationPresentation(notification);
    return {
      ...presented,
      relative_time: formatRelativeTime(notification.created_at),
      preview: presented.description
    };
  });
}

exports.unread = async (req, res, next) => {
  try {
    const userId = (req.user && req.user.id) || 1;
    const count = await NotificationService.getUnreadCount(userId);
    const list = presentNotifications(await NotificationService.listNotifications(userId, 20)).filter(n => n.read_status === 0);
    return res.json({ unread: count, notifications: list });
  } catch (e) {
    return next(e);
  }
};

exports.list = async (req, res, next) => {
  try {
    const userId = (req.user && req.user.id) || 1;
    const list = presentNotifications(await NotificationService.listNotifications(userId, 100));
    const unreadCount = await NotificationService.getUnreadCount(userId);

    if (req.headers.accept && req.headers.accept.indexOf('text/html') !== -1) {
      return res.render('notifications', {
        title: 'Notifications',
        activePage: 'notifications',
        notifications: list,
        unreadCount
      });
    }

    return res.json({ notifications: list, unreadCount });
  } catch (e) {
    return next(e);
  }
};

exports.markRead = async (req, res, next) => {
  try {
    const id = req.body.id;
    await NotificationService.markRead(id);
    return res.json({ success: true });
  } catch (e) {
    return next(e);
  }
};

exports.markAllRead = async (req, res, next) => {
  try {
    const userId = (req.user && req.user.id) || 1;
    await NotificationService.markAllRead(userId);
    return res.json({ success: true });
  } catch (e) {
    return next(e);
  }
};

exports.dismiss = async (req, res, next) => {
  try {
    const id = req.body.id;
    await NotificationService.dismiss(id);
    return res.json({ success: true });
  } catch (e) {
    return next(e);
  }
};

exports.archive = async (req, res, next) => {
  try {
    const id = req.body.id;
    await NotificationService.archive(id);
    return res.json({ success: true });
  } catch (e) {
    return next(e);
  }
};

exports.getNotifications = exports.list;
exports.pollUnread = exports.unread;
