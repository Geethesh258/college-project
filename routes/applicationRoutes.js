const express = require('express');
const router = express.Router();
const applicationController = require('../controllers/applicationController');

router.post('/add', applicationController.addApplication);
router.post('/track-apply', applicationController.trackAndApply);
router.get('/', applicationController.getApplications);
router.post('/update', applicationController.updateStatus);
router.post('/note', applicationController.addNote);
router.post('/reminder', applicationController.addReminder);
// Saved jobs
router.post('/saved/add', applicationController.saveJob);
router.post('/saved/remove', applicationController.unsaveJob);
router.get('/saved', applicationController.getSavedJobs);
router.get('/saved/page', applicationController.getSavedJobsPage);
// Application details
router.get('/details/:id', applicationController.getApplicationDetails);
// Recently viewed
router.post('/recent/view', applicationController.addRecentlyViewed);
router.get('/recent', applicationController.getRecentlyViewed);
// Analytics
router.get('/analytics', applicationController.getAnalytics);

module.exports = router;