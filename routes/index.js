const express = require('express');
const router = express.Router();
const homeController = require('../controllers/homeController');
const analyticsController = require('../controllers/analyticsController');
const notificationController = require('../controllers/notificationController');
const profileController = require('../controllers/profileController');
const settingsController = require('../controllers/settingsController');

// Home route
router.get('/', homeController.getHome);
router.get('/dashboard', homeController.getHome);

// Analytics routes
router.get('/application-analytics', analyticsController.getAnalyticsDashboard);
router.post('/application-analytics/update-status', analyticsController.updateApplicationStatus);

// Notifications
router.get('/notifications', notificationController.getNotifications);
router.get('/notifications/unread', notificationController.pollUnread);
router.post('/notifications/mark-read', notificationController.markRead);
router.post('/notifications/mark-all-read', notificationController.markAllRead);
router.post('/notifications/dismiss', notificationController.dismiss);
router.post('/notifications/archive', notificationController.archive);

// Profile & Settings
router.get('/profile', profileController.viewProfile);
router.post('/profile', profileController.updateProfile);
router.post('/profile/upload-resume', profileController.uploadResume);

router.get('/settings', settingsController.viewSettings);
router.post('/settings', settingsController.updateSettings);
router.post('/settings/change-password', settingsController.changePassword);

module.exports = router;
