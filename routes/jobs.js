const express = require('express');
const router = express.Router();
const jobController = require('../controllers/jobController');

router.get('/', jobController.getAllJobs);
router.get('/add', jobController.showAddJobForm);
router.post('/add', jobController.addJob);

module.exports = router;
