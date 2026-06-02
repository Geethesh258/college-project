const express = require('express');
const router = express.Router();
const controller = require('../controllers/notificationController');

router.get('/unread', controller.unread);
router.get('/', controller.list);
router.post('/mark-read', controller.markRead);
router.post('/mark-all-read', controller.markAllRead);
router.post('/dismiss', controller.dismiss);
router.post('/archive', controller.archive);

module.exports = router;
