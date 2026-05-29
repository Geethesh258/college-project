/**
 * Interview Preparation Routes
 */

const express = require('express');
const interviewController = require('../controllers/interviewController');

const router = express.Router();

// Interview prep page
router.get('/:jobId/interview-prep', interviewController.showInterviewPrep);

// Start mock interview (returns questions)
router.post('/:jobId/mock-interview', interviewController.startMockInterview);

module.exports = router;
